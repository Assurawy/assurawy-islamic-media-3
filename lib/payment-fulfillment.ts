import { prisma } from "@/lib/prisma";
import { notifyPaymentSuccess, notifyEnrollment } from "@/lib/whatsapp";
import { emailPaymentSuccess, emailEnrollmentConfirmation } from "@/lib/notify-email";

/**
 * Marks a payment as successful and enrolls the student, idempotently.
 * Safe to call twice for the same reference (e.g. callback and webhook).
 */
export async function fulfillSuccessfulPayment(reference: string) {
  const payment = await prisma.payment.findUnique({
    where: { reference },
    include: { student: true, course: true },
  });
  if (!payment) return { ok: false as const, reason: "Payment record not found." };

  if (payment.status !== "SUCCESS") {
    await prisma.payment.updateMany({
      where: { reference, status: "PENDING" },
      data: { status: "SUCCESS", paidAt: new Date() },
    });
  }

  const existingEnrollment = await prisma.enrollment.findUnique({
    where: { studentId_courseId: { studentId: payment.studentId, courseId: payment.courseId } },
  });
  if (!existingEnrollment) {
    await prisma.enrollment.upsert({
      where: { studentId_courseId: { studentId: payment.studentId, courseId: payment.courseId } },
      update: {},
      create: { studentId: payment.studentId, courseId: payment.courseId },
    });

    if (payment.student.phone) {
      await notifyPaymentSuccess(payment.student.phone, payment.student.name, payment.course.title);
      await notifyEnrollment(payment.student.phone, payment.student.name, payment.course.title);
    }
    await emailPaymentSuccess(payment.student.email, payment.student.name, payment.course.title);
    await emailEnrollmentConfirmation(payment.student.email, payment.student.name, payment.course.title);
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