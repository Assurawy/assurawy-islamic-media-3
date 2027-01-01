import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/session";
import { writeFile } from "fs/promises";
import path from "path";
import crypto from "crypto";
import { isCloudStorageConfigured, uploadBuffer } from "@/lib/storage";
export const dynamic = 'force-dynamic';
export async function POST(req: NextRequest) {
  const session = await requireRole(["TEACHER", "ADMIN"]);
  if (!session) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  const form = await req.formData();
  const file = form.get("file") as File | null;
  if (!file) {
    return NextResponse.json({ error: "No file provided." }, { status: 400 });
  }

  // ✅ AN QARA HOTUNA (PNG, JPG, JPEG, WEBP, SVG)
  const allowed = [
    "application/pdf", 
    "video/mp4", 
    "video/webm",
    "image/png",
    "image/jpeg",
    "image/jpg",
    "image/webp",
    // Audio — for Islamic lesson recordings (Qur'an recitation, lectures, etc.)
    "audio/mpeg",
    "audio/mp3",
    "audio/wav",
    "audio/x-wav",
    "audio/ogg",
    "audio/webm",
    "audio/mp4",
    "audio/x-m4a",
    "audio/aac",
  ];

  if (!allowed.includes(file.type)) {
    return NextResponse.json(
      { error: "Kawai Hotuna (PNG/JPG/WEBP), PDF, Bidiyo, ko Sauti (Audio) ake yarda da su. Ba a yarda da SVG ba." },
      { status: 415 }
    );
  }

  const maxBytes = 50 * 1024 * 1024; // 50MB
  if (file.size > maxBytes) {
    return NextResponse.json(
      { error: "Fayil din ya wuce girman 50MB." },
      { status: 413 }
    );
  }

  const bytes = Buffer.from(await file.arrayBuffer());

  if (isCloudStorageConfigured()) {
    const { publicUrl } = await uploadBuffer(bytes, file.name, file.type);
    return NextResponse.json({ fileName: file.name, fileUrl: publicUrl });
  }

  // Vercel/serverless filesystems are ephemeral. Never report a local
  // upload as successful in production because it can disappear after the
  // function instance is recycled. Keep the local fallback for development
  // and persistent self-hosted deployments only.
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json(
      { error: "Cloud storage is not configured. Uploads are temporarily unavailable; contact the administrator." },
      { status: 503 }
    );
  }

  // Adana a public/uploads (development or persistent self-hosted fallback).
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const fileName = `${crypto.randomUUID()}-${safeName}`;
  const filePath = path.join(process.cwd(), "public", "uploads", fileName);
  await writeFile(filePath, bytes);

  return NextResponse.json({
    fileName: file.name,
    fileUrl: `/uploads/${fileName}`,
  });
}