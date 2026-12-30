import { cookies } from "next/headers";
import { SESSION_COOKIE, verifySession, type SessionPayload } from "./auth";
import { prisma } from "./prisma";

/**
 * Verifies the signed cookie and refreshes authorization attributes from the
 * database. JWT claims can outlive an admin's role change; never trust the
 * token's role as the current source of authorization.
 */
export async function getSession(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const tokenSession = await verifySession(token);
  if (!tokenSession) return null;

  try {
    const currentUser = await prisma.user.findUnique({
      where: { id: tokenSession.sub },
      select: { id: true, name: true, email: true, role: true, isActive: true, sessionVersion: true },
    });
    if (!currentUser || !currentUser.isActive) return null;
    if ((tokenSession.sessionVersion ?? 0) !== currentUser.sessionVersion) return null;

    return {
      sub: currentUser.id,
      name: currentUser.name,
      email: currentUser.email,
      role: currentUser.role,
      sessionVersion: currentUser.sessionVersion,
    };
  } catch (error) {
    // Fail closed if the database cannot confirm the account's current role.
    console.error("Unable to validate current session permissions:", error);
    return null;
  }
}

/** Throws-free guard: returns the current database-backed session or null. */
export async function requireRole(roles: SessionPayload["role"][]) {
  const session = await getSession();
  if (!session || !roles.includes(session.role)) return null;
  return session;
}
