import { timingSafeEqual } from "node:crypto";
import { NextRequest } from "next/server";

/**
 * Cron endpoints are authenticated with a shared secret, not a user session.
 * Accept Vercel's Authorization bearer token and the documented x-cron-secret
 * header. Never accept secrets in URLs, where they can leak into logs/history.
 */
export function isAuthorizedCronRequest(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;

  const supplied = req.headers.get("authorization")?.startsWith("Bearer ")
    ? req.headers.get("authorization")!.slice(7)
    : req.headers.get("x-cron-secret");

  if (!supplied) return false;

  const expectedBytes = Buffer.from(secret, "utf8");
  const suppliedBytes = Buffer.from(supplied, "utf8");
  return expectedBytes.length === suppliedBytes.length &&
    timingSafeEqual(expectedBytes, suppliedBytes);
}
