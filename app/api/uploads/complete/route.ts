import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/session";
import { isCloudStorageConfigured, verifyUploadTicket, verifyUploadedObject } from "@/lib/storage";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const session = await requireRole(["TEACHER", "ADMIN"]);
  if (!session) return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  if (!isCloudStorageConfigured()) return NextResponse.json({ error: "Cloud storage is unavailable." }, { status: 503 });

  const body = await req.json().catch(() => null);
  const token = typeof body?.uploadToken === "string" ? body.uploadToken : "";
  const ticket = verifyUploadTicket(token, session.sub);
  if (!ticket) return NextResponse.json({ error: "Upload ticket is invalid or expired." }, { status: 400 });

  try {
    const verified = await verifyUploadedObject(ticket.key, ticket.contentType, ticket.maxBytes, ticket.expectedBytes);
    const publicUrl = `${process.env.S3_PUBLIC_URL_BASE!.replace(/\/$/, "")}/${verified.key}`;
    return NextResponse.json({ fileUrl: publicUrl, size: verified.size, contentType: verified.contentType });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Uploaded file could not be verified." }, { status: 422 });
  }
}
