import { NextRequest } from "next/server";

/**
 * Cron routes aren't behind student/admin login — they're hit by an
 * external scheduler (crontab, a cron container, GitHub Actions schedule,
 * etc.), so they're protected by a shared secret instead of a session
 * cookie. Set CRON_SECRET in the environment and pass it as either the
 * `x-cron-secret` header or `?secret=` query param.
 */
export function isAuthorizedCronRequest(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false; // fail closed — an unset secret means the route stays locked
  const header = req.headers.get("x-cron-secret");
  const query = req.nextUrl.searchParams.get("secret");
  const authHeader = req.headers.get("authorization");
  if (authHeader === `Bearer ${secret}`) return true;
  return header === secret || query === secret;
}
