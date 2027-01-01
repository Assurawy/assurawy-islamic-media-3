import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/session";
import { isCloudStorageConfigured, createPresignedUpload } from "@/lib/storage";
export const dynamic = 'force-dynamic';
export async function POST(req: NextRequest) {
  const session = await requireRole(["TEACHER", "ADMIN"]);
  if (!session) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  if (!isCloudStorageConfigured()) {
    return NextResponse.json(
      { error: "Cloud storage isn't configured. Set the S3_* environment variables (see .env.example)." },
      { status: 501 }
    );
  }

  const { fileName, contentType, fileSize } = await req.json().catch(() => ({}));
  if (typeof fileName !== "string" || !fileName.trim() || fileName.length > 255 ||
      typeof contentType !== "string" || !contentType ||
      !Number.isSafeInteger(fileSize) || fileSize < 1) {
    return NextResponse.json({ error: "A valid fileName, contentType and fileSize are required." }, { status: 400 });
  }
  const maxBytes = 50 * 1024 * 1024;
  if (fileSize > maxBytes) {
    return NextResponse.json({ error: "Files must be 50MB or smaller." }, { status: 413 });
  }

  const allowed = [
    "application/pdf",
    "video/mp4",
    "video/webm",
    "audio/mpeg",
    "audio/mp3",
    "audio/wav",
    "audio/x-wav",
    "audio/ogg",
    "audio/webm",
    "audio/mp4",
    "audio/x-m4a",
    "audio/aac",
    "image/png",
    "image/jpeg",
    "image/jpg",
    "image/webp",
  ];
  if (!allowed.includes(contentType)) {
    return NextResponse.json({ error: "Only PDF, PNG/JPEG/WebP images, MP4/WebM video, or audio files are allowed." }, { status: 415 });
  }

  const { uploadUrl, publicUrl, uploadToken } = await createPresignedUpload(fileName, contentType, session.sub, fileSize);

  return NextResponse.json({
    uploadUrl, // PUT the raw file bytes here directly from the browser
    publicUrl, // display URL; save only after upload completion verifies the object size
    uploadToken,
  });
}
