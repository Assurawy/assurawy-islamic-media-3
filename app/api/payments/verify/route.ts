import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { verifyTransaction } from "@/lib/paystack";
import { fulfillSuccessfulPayment, markPaymentFailed } from "@/lib/payment-fulfillment";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Not authenticated." }, { status: 401 });
  }
  if (session.role !== "STUDENT") {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  const reference = req.nextUrl.searchParams.get("reference");
  if (!reference) {
    return NextResponse.json({ error: "reference is required." }, { status: 400 });
  }

  try {
    const payment = await prisma.payment.findUnique({
      where: { reference },
      include: { student: { select: { email: true } } },
    });
    if (!payment || payment.studentId !== session.sub) {
      return NextResponse.json({ error: "Payment not found." }, { status: 404 });
    }

    const tx = await verifyTransaction(reference);
    if (tx.reference !== reference) {
      return NextResponse.json({ error: "Payment reference mismatch." }, { status: 400 });
    }

    if (tx.status !== "success") {
      await markPaymentFailed(reference);
      return NextResponse.json({ success: false, status: tx.status });
    }

    if (
      tx.amount !== payment.amountKobo ||
      tx.customer?.email?.toLowerCase() !== payment.student.email.toLowerCase()
    ) {
      console.error("Paystack verification mismatch for reference:", reference);
      return NextResponse.json({ error: "Payment details do not match the recorded transaction." }, { status: 400 });
    }

    const result = await fulfillSuccessfulPayment(reference);
    if (!result.ok) {
      return NextResponse.json({ success: false, error: result.reason }, { status: 404 });
    }

    return NextResponse.json({ success: true, courseId: result.courseId });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || "Verification failed." }, { status: 502 });
  }
}