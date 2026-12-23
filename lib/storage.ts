/**
 * S3-compatible lesson storage. Direct uploads are short-lived and the app
 * verifies actual object size/type with HeadObject before accepting a URL.
 */
import {
  S3Client, PutObjectCommand, DeleteObjectCommand, HeadObjectCommand,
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

export async function createPresignedUpload(originalName: string, contentType: string, userId: string) {
  const client = getClient();
  const safeName = originalName.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 180);
  const key = `lessons/${randomUUID()}-${safeName}`;
  const uploadUrl = await getSignedUrl(client, new PutObjectCommand({
    Bucket: process.env.S3_BUCKET!, Key: key, ContentType: contentType,
  }), { expiresIn: 5 * 60 });

  const payload = Buffer.from(JSON.stringify({
    key, contentType, userId, maxBytes: MAX_UPLOAD_BYTES,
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
        typeof value.key !== "string" || !value.key.startsWith("lessons/") ||
        typeof value.contentType !== "string" || value.maxBytes !== MAX_UPLOAD_BYTES) return null;
    return value as { key: string; contentType: string; userId: string; maxBytes: number; expiresAt: number };
  } catch { return null; }
}

export async function verifyUploadedObject(key: string, contentType: string, maxBytes: number) {
  const client = getClient();
  const head = await client.send(new HeadObjectCommand({ Bucket: process.env.S3_BUCKET!, Key: key }));
  const size = head.ContentLength ?? 0;
  const actualType = head.ContentType?.split(";")[0].trim().toLowerCase();
  if (size < 1 || size > maxBytes || actualType !== contentType.toLowerCase()) {
    await client.send(new DeleteObjectCommand({ Bucket: process.env.S3_BUCKET!, Key: key })).catch(() => {});
    throw new Error("Uploaded object failed size or content-type verification and was rejected.");
  }
  return { size, contentType: actualType };
}

export async function uploadBuffer(buffer: Buffer, originalName: string, contentType: string) {
  if (buffer.length < 1 || buffer.length > MAX_UPLOAD_BYTES) throw new Error("File size is outside the allowed range.");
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
