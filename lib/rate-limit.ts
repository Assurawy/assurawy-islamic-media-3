/**
 * Minimal in-memory rate limiter for auth endpoints (login/register).
 *
 * This is a process-local best-effort limiter. On serverless platforms such
 * as Vercel, different instances do not share counters. Login therefore uses
 * both IP and normalized-account keys, but a shared external store is still
 * required for a globally consistent limit. Do not add one without approval.
 */

type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();
let callsSinceCleanup = 0;

export function checkRateLimit(
  key: string,
  { limit, windowMs }: { limit: number; windowMs: number }
): { allowed: boolean; remaining: number; resetAt: number } {
  const now = Date.now();
  callsSinceCleanup += 1;
  if (callsSinceCleanup >= 256) {
    callsSinceCleanup = 0;
    for (const [bucketKey, bucket] of buckets) {
      if (bucket.resetAt <= now) buckets.delete(bucketKey);
    }
  }
  const existing = buckets.get(key);

  if (!existing || existing.resetAt < now) {
    const resetAt = now + windowMs;
    buckets.set(key, { count: 1, resetAt });
    return { allowed: true, remaining: limit - 1, resetAt };
  }

  if (existing.count >= limit) {
    return { allowed: false, remaining: 0, resetAt: existing.resetAt };
  }

  existing.count += 1;
  return { allowed: true, remaining: limit - existing.count, resetAt: existing.resetAt };
}

/** Best-effort client identifier for rate limiting behind a proxy/CDN. */
export function clientIp(req: Request): string {
  // Prefer the proxy-provided single client IP. If unavailable, use the
  // rightmost forwarded address so a caller-supplied leftmost value is ignored.
  const realIp = req.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",").at(-1)?.trim() || "unknown";
  return "unknown";
}

/** Clear a bucket after a successful account authentication. */
export function resetRateLimit(key: string): void {
  buckets.delete(key);
}

/** Check an account bucket without consuming an attempt. */
export function isRateLimited(key: string, limit: number): boolean {
  const bucket = buckets.get(key);
  return Boolean(bucket && bucket.resetAt > Date.now() && bucket.count >= limit);
}
