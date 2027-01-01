import { prisma } from "@/lib/prisma";
import { notifyPaymentSuccess, notifyEnrollment } from "@/lib/whatsapp";
import { emailPaymentSuccess, emailEnrollmentConfirmation } from "@/lib/notify-email";

/**
 * Called only after Paystack has independently confirmed a successful charge.
 *
 * The payment status transition and enrollment creation are committed in one
 * database transaction. Only the request that wins the conditional status
 * transition may send first-enrollment notifications, preventing a callback
 * and webhook racing each other from sending duplicate messages.
 */
export async function fulfillSuccessfulPayment(reference: string) {
  const result = await prisma.$transaction(async (tx) => {
    const payment = await tx.payment.findUnique({
      where: { reference },
      include: { student: true, course: true },
    });

    if (!payment) {
      return { ok: false as const, reason: "Payment record not found." };
    }

    // Claim this successful payment exactly once. A verified success may
    // legitimately supersede a delayed FAILED status, but never re-claims an
    // already successful payment.
    const claim = await tx.payment.updateMany({
      where: { id: payment.id, status: { in: ["PENDING", "FAILED"] } },
      data: { status: "SUCCESS", paidAt: new Date() },
    });

    const existingEnrollment = await tx.enrollment.findUnique({
      where: {
        studentId_courseId: {
          studentId: payment.studentId,
          courseId: payment.courseId,
        },
      },
      select: { id: true },
    });

    await tx.enrollment.upsert({
      where: {
        studentId_courseId: {
          studentId: payment.studentId,
          courseId: payment.courseId,
        },
      },
      update: {},
      create: {
        studentId: payment.studentId,
        courseId: payment.courseId,
      },
    });

    return {
      ok: true as const,
      courseId: payment.courseId,
      shouldNotify: claim.count === 1 && !existingEnrollment,
      student: payment.student,
      course: payment.course,
    };
  });

  if (!result.ok) return result;

  // Notifications run after the database transaction so slow external
  // providers cannot hold database locks. The conditional claim above makes
  // these first-enrollment notifications single-winner under callback/webhook
  // concurrency and ordinary retries.
  if (result.shouldNotify) {
    const { student, course } = result;
    if (student.phone) {
      await notifyPaymentSuccess(student.phone, student.name, course.title).catch(() => {});
      await notifyEnrollment(student.phone, student.name, course.title).catch(() => {});
    }
    await emailPaymentSuccess(student.email, student.name, course.title).catch(() => {});
    await emailEnrollmentConfirmation(student.email, student.name, course.title).catch(() => {});
  }

  return { ok: true as const, courseId: result.courseId };
}

export async function markPaymentFailed(reference: string) {
  // A delayed failure webhook must never downgrade an already successful payment.
  await prisma.payment.updateMany({
    where: { reference, status: "PENDING" },
    data: { status: "FAILED" },
  }).catch(() => null);
}
