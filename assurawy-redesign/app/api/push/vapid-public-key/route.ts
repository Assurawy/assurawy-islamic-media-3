import { NextResponse } from "next/server";
export const dynamic = "force-dynamic";

// The VAPID public key is, by design, safe to expose to any client — it's
// the private key that must stay server-side. Used by PushNotificationManager
// to call PushManager.subscribe({ applicationServerKey: <this key> }).
export async function GET() {
  const key = process.env.VAPID_PUBLIC_KEY;
  if (!key) {
    return NextResponse.json({ error: "Push not configured." }, { status: 503 });
  }
  return NextResponse.json({ publicKey: key });
}
