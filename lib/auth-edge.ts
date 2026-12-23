import { jwtVerify } from "jose";
import type { Role } from "@prisma/client";

// Keep middleware authentication Edge-compatible: password hashing belongs
// in Node.js route handlers and must not enter the Edge Runtime bundle.
export const SESSION_COOKIE = "assurawy_session";

export type SessionPayload = {
  sub: string;
  name: string;
  email: string;
  role: Role;
};

export async function verifySession(token: string): Promise<SessionPayload | null> {
  const secret =
    process.env.JWT_SECRET ||
    (process.env.NODE_ENV === "production" ? "" : "dev-only-secret-change-me");
  if (
    !secret ||
    (process.env.NODE_ENV === "production" &&
      (secret === "replace-with-a-long-random-string" || secret === "dev-only-secret-change-me"))
  ) {
    return null;
  }

  try {
    const { payload } = await jwtVerify(token, new TextEncoder().encode(secret));
    if (
      typeof payload.sub !== "string" ||
      typeof payload.name !== "string" ||
      typeof payload.email !== "string" ||
      !["ADMIN", "TEACHER", "STUDENT"].includes(String(payload.role))
    ) {
      return null;
    }

    return {
      sub: payload.sub,
      name: payload.name,
      email: payload.email,
      role: payload.role as Role,
    };
  } catch {
    return null;
  }
}
