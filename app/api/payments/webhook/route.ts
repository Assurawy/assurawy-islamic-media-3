import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyWebhookSignature } from "@/lib/paystack";
import { fulfillSuccessfulPayment, markPaymentFailed } from "@/lib/payment-fulfillment";
export const dynamic = "force-dynamic";

/**
 * Configure this URL in the Paystack dashboard under Settings → API Keys & Webhooks.
 * The signed webhook is the reliable payment confirmation path.
 */
export async function POST(req: NextRequest) {
  const rawBody = await req.text();
  const signature = req.headers.get("x-paystack-signature");

  if (!verifyWebhookSignature(rawBody, signature)) {
    return NextResponse.json({ error: "Invalid signature." }, { status: 401 });
  }

  let event: any;
  try {
    event = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Invalid event payload." }, { status: 400 });
  }

  const reference = event.data?.reference;
  if (typeof reference !== "string" || !reference) {
    return NextResponse.json({ received: true });
  }

  if (event.event === "charge.success") {
    const payment = await prisma.payment.findUnique({
      where: { reference },
      include: { student: { select: { email: true } } },
    });

    if (!payment) {
      console.error("Paystack webhook references an unknown payment:", reference);
      return NextResponse.json({ received: true });
    }

    const amountMatches = event.data.amount === payment.amountKobo;
    const currencyMatches = event.data.currency === "NGN";
    const emailMatches =
      typeof event.data.customer?.email === "string" &&
      event.data.customer.email.toLowerCase() === payment.student.email.toLowerCase();

    if (!amountMatches || !currencyMatches || !emailMatches) {
      console.error("Paystack webhook payment details mismatch:", reference);
      return NextResponse.json({ error: "Payment details mismatch." }, { status: 400 });
    }

    const result = await fulfillSuccessfulPayment(reference);
    if (!result.ok) {
      console.error("Paystack webhook could not fulfill payment:", reference, result.reason);
      return NextResponse.json({ error: "Payment fulfillment failed." }, { status: 500 });
    }
  } else if (event.event === "charge.failed") {
    await markPaymentFailed(reference);
  }

  return NextResponse.json({ received: true });
}