import { prisma } from "@/lib/prisma";
import { notifyPaymentSuccess, notifyEnrollment } from "@/lib/whatsapp";
import { emailPaymentSuccess, emailEnrollmentConfirmation } from "@/lib/notify-email";

/**
 * Called only after Paystack has independently confirmed a successful charge.
 * Enrollment upsert keeps callback/webhook retries safe.
 */
export async function fulfillSuccessfulPayment(reference: string) {
  const payment = await prisma.payment.findUnique({
    where: { reference },
    include: { student: true, course: true },
  });
  if (!payment) return { ok: false as const, reason: "Payment record not found." };

  // A verified success is authoritative even if a delayed failure event arrived first.
  if (payment.status !== "SUCCESS") {
    await prisma.payment.update({
      where: { reference },
      data: { status: "SUCCESS", paidAt: new Date() },
    });
  }

  const existingEnrollment = await prisma.enrollment.findUnique({
    where: { studentId_courseId: { studentId: payment.studentId, courseId: payment.courseId } },
    select: { id: true },
  });

  await prisma.enrollment.upsert({
    where: { studentId_courseId: { studentId: payment.studentId, courseId: payment.courseId } },
    update: {},
    create: { studentId: payment.studentId, courseId: payment.courseId },
  });

  // Preserve the existing once-on-first-enrollment notification behavior.
  if (!existingEnrollment) {
    if (payment.student.phone) {
      await notifyPaymentSuccess(payment.student.phone, payment.student.name, payment.course.title).catch(() => {});
      await notifyEnrollment(payment.student.phone, payment.student.name, payment.course.title).catch(() => {});
    }
    await emailPaymentSuccess(payment.student.email, payment.student.name, payment.course.title).catch(() => {});
    await emailEnrollmentConfirmation(payment.student.email, payment.student.name, payment.course.title).catch(() => {});
  }

  return { ok: true as const, courseId: payment.courseId };
}

export async function markPaymentFailed(reference: string) {
  // A delayed failure webhook must never downgrade an already successful payment.
  await prisma.payment.updateMany({
    where: { reference, status: "PENDING" },
    data: { status: "FAILED" },
  }).catch(() => null);
}