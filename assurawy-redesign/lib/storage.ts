/**
 * S3-compatible lesson storage. Direct uploads are short-lived and the app
 * verifies actual object size, declared type, and file signature before
 * accepting a URL.
 */
import {
  S3Client, PutObjectCommand, DeleteObjectCommand, HeadObjectCommand, GetObjectCommand, CopyObjectCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { createHmac, randomUUID, timingSafeEqual } from "crypto";

const MAX_UPLOAD_BYTES = 50 * 1024 * 1024;

export function isCloudStorageConfigured() {
  return Boolean(process.env.S3_BUCKET && process.env.S3_ACCESS_KEY_ID &&
    process.env.S3_SECRET_ACCESS_KEY && process.env.S3_PUBLIC_URL_BASE);
}

function getClient() {
  return new S3Client({
    region: process.env.S3_REGION || "auto",
    endpoint: process.env.S3_ENDPOINT,
    forcePathStyle: Boolean(process.env.S3_ENDPOINT),
    requestChecksumCalculation: "WHEN_REQUIRED",
    credentials: {
      accessKeyId: process.env.S3_ACCESS_KEY_ID!,
      secretAccessKey: process.env.S3_SECRET_ACCESS_KEY!,
    },
  });
}

function signTicket(payload: string) {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error("JWT_SECRET is required to sign upload tickets.");
  return createHmac("sha256", secret).update(payload).digest("base64url");
}

function hasExpectedSignature(bytes: Uint8Array, contentType: string) {
  const b = Buffer.from(bytes);
  const ascii = (offset: number, value: string) => b.subarray(offset, offset + value.length).toString("ascii") === value;
  switch (contentType.toLowerCase()) {
    case "application/pdf": return ascii(0, "%PDF-");
    case "image/png": return b.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
    case "image/jpeg":
    case "image/jpg": return b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
    case "image/webp": return ascii(0, "RIFF") && ascii(8, "WEBP");
    case "video/mp4":
    case "audio/mp4":
    case "audio/x-m4a": return ascii(4, "ftyp");
    case "video/webm":
    case "audio/webm": return b.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]));
    case "audio/wav":
    case "audio/x-wav": return ascii(0, "RIFF") && ascii(8, "WAVE");
    case "audio/ogg": return ascii(0, "OggS");
    case "audio/mpeg":
    case "audio/mp3": return ascii(0, "ID3") || (b.length >= 2 && b[0] === 0xff && (b[1] & 0xe0) === 0xe0);
    case "audio/aac": return b.length >= 2 && b[0] === 0xff && (b[1] & 0xf6) === 0xf0;
    default: return false;
  }
}

export async function createPresignedUpload(originalName: string, contentType: string, userId: string, fileSize: number) {
  if (!Number.isSafeInteger(fileSize) || fileSize < 1 || fileSize > MAX_UPLOAD_BYTES) {
    throw new Error("File size is outside the allowed range.");
  }
  const client = getClient();
  const safeName = originalName.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 180);
  const key = `pending/${randomUUID()}-${safeName}`;
  const uploadUrl = await getSignedUrl(client, new PutObjectCommand({
    Bucket: process.env.S3_BUCKET!, Key: key, ContentType: contentType, ContentLength: fileSize,
  }), { expiresIn: 5 * 60 });

  const payload = Buffer.from(JSON.stringify({
    key, contentType, userId, maxBytes: MAX_UPLOAD_BYTES, expectedBytes: fileSize,
    expiresAt: Date.now() + 10 * 60_000,
  })).toString("base64url");
  const uploadToken = `${payload}.${signTicket(payload)}`;
  const publicUrl = `${process.env.S3_PUBLIC_URL_BASE!.replace(/\/$/, "")}/${key}`;
  return { uploadUrl, publicUrl, key, uploadToken };
}

export function verifyUploadTicket(token: string, userId: string) {
  const [payload, signature, extra] = token.split(".");
  if (!payload || !signature || extra) return null;
  const expected = Buffer.from(signTicket(payload));
  const supplied = Buffer.from(signature);
  if (expected.length !== supplied.length || !timingSafeEqual(expected, supplied)) return null;
  try {
    const value = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (value.userId !== userId || value.expiresAt < Date.now() ||
        typeof value.key !== "string" || !value.key.startsWith("pending/") || value.key.includes("..") ||
        typeof value.contentType !== "string" || value.maxBytes !== MAX_UPLOAD_BYTES ||
        !Number.isSafeInteger(value.expectedBytes) || value.expectedBytes < 1 || value.expectedBytes > MAX_UPLOAD_BYTES) return null;
    return value as { key: string; contentType: string; userId: string; maxBytes: number; expectedBytes: number; expiresAt: number };
  } catch { return null; }
}

export async function verifyUploadedObject(key: string, contentType: string, maxBytes: number, expectedBytes: number) {
  const client = getClient();
  const head = await client.send(new HeadObjectCommand({ Bucket: process.env.S3_BUCKET!, Key: key }));
  const size = head.ContentLength ?? 0;
  const actualType = head.ContentType?.split(";")[0].trim().toLowerCase();
  if (size < 1 || size > maxBytes || size !== expectedBytes || actualType !== contentType.toLowerCase()) {
    await client.send(new DeleteObjectCommand({ Bucket: process.env.S3_BUCKET!, Key: key })).catch(() => {});
    throw new Error("Uploaded object failed size or content-type verification and was rejected.");
  }

  const object = await client.send(new GetObjectCommand({
    Bucket: process.env.S3_BUCKET!, Key: key, Range: "bytes=0-31",
  }));
  const prefix = object.Body ? await object.Body.transformToByteArray() : new Uint8Array();
  if (!hasExpectedSignature(prefix, contentType)) {
    await client.send(new DeleteObjectCommand({ Bucket: process.env.S3_BUCKET!, Key: key })).catch(() => {});
    throw new Error("The file contents do not match the selected file type. Upload rejected.");
  }
  const fileName = key.split("/").pop()!;
  const verifiedKey = `lessons/${randomUUID()}-${fileName}`;
  await client.send(new CopyObjectCommand({
    Bucket: process.env.S3_BUCKET!,
    Key: verifiedKey,
    CopySource: `${process.env.S3_BUCKET}/${key.split("/").map(encodeURIComponent).join("/")}`,
    MetadataDirective: "COPY",
  }));
  await client.send(new DeleteObjectCommand({ Bucket: process.env.S3_BUCKET!, Key: key }));
  return { size, contentType: actualType, key: verifiedKey };
}

export async function uploadBuffer(buffer: Buffer, originalName: string, contentType: string) {
  if (buffer.length < 1 || buffer.length > MAX_UPLOAD_BYTES) throw new Error("File size is outside the allowed range.");
  if (!hasExpectedSignature(buffer.subarray(0, 32), contentType)) throw new Error("File contents do not match the selected file type.");
  const client = getClient();
  const safeName = originalName.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 180);
  const key = `lessons/${randomUUID()}-${safeName}`;
  await client.send(new PutObjectCommand({
    Bucket: process.env.S3_BUCKET!, Key: key, Body: buffer, ContentType: contentType,
  }));
  const publicUrl = `${process.env.S3_PUBLIC_URL_BASE!.replace(/\/$/, "")}/${key}`;
  return { publicUrl, key };
}

export async function deleteObject(key: string) {
  const client = getClient();
  await client.send(new DeleteObjectCommand({ Bucket: process.env.S3_BUCKET!, Key: key }));
}
