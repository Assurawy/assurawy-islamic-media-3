import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Not authenticated." }, { status: 401 });
  }

  let endpoint: string | undefined;
  try {
    ({ endpoint } = await req.json());
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  if (!endpoint) {
    return NextResponse.json({ error: "Missing endpoint." }, { status: 400 });
  }

  // Scoped to the caller's own userId as well as the endpoint — a user can
  // only ever delete their own subscription rows, never guess someone
  // else's endpoint and unsubscribe them.
  await prisma.pushSubscription
    .deleteMany({ where: { endpoint, userId: session.sub } })
    .catch(() => {});

  return NextResponse.json({ ok: true });
}
