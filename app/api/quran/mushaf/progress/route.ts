import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/session";

export const dynamic = "force-dynamic";
const MAX_BOOKMARKED_PAGES = 100;

type Progress = { lastPage: number; bookmarkedPages: number[] };

function readProgress(settings: Prisma.JsonValue | null): Progress {
  if (!settings || typeof settings !== "object" || Array.isArray(settings)) return { lastPage: 1, bookmarkedPages: [] };
  const raw = (settings as Record<string, Prisma.JsonValue>).mushafProgress;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { lastPage: 1, bookmarkedPages: [] };
  const value = raw as Record<string, Prisma.JsonValue>;
  const lastPage = typeof value.lastPage === "number" && Number.isInteger(value.lastPage) && value.lastPage >= 1 && value.lastPage <= 604 ? value.lastPage : 1;
  const bookmarkedPages = Array.isArray(value.bookmarkedPages)
    ? [...new Set(value.bookmarkedPages.filter((page): page is number => typeof page === "number" && Number.isInteger(page) && page >= 1 && page <= 604))].slice(0, MAX_BOOKMARKED_PAGES)
    : [];
  return { lastPage, bookmarkedPages };
}

export async function GET() {
  const session = await requireRole(["STUDENT"]).catch(() => null);
  if (!session) return NextResponse.json({ error: "Student account required." }, { status: 403 });
  const user = await prisma.user.findUnique({ where: { id: session.sub }, select: { settings: true } });
  if (!user) return NextResponse.json({ error: "Account not found." }, { status: 404 });
  return NextResponse.json(readProgress(user.settings), { headers: { "Cache-Control": "private, no-store" } });
}

export async function PATCH(request: NextRequest) {
  const session = await requireRole(["STUDENT"]).catch(() => null);
  if (!session) return NextResponse.json({ error: "Student account required." }, { status: 403 });
  const body = await request.json().catch(() => ({}));
  const page = Number(body?.page);
  const action = body?.action;
  if (!Number.isInteger(page) || page < 1 || page > 604 || !["last-read", "bookmark"].includes(action)) {
    return NextResponse.json({ error: "Choose a valid Mushaf page and action." }, { status: 400 });
  }
  try {
    const progress = await prisma.$transaction(async (tx) => {
      const user = await tx.user.findUnique({ where: { id: session.sub }, select: { settings: true } });
      if (!user) throw new Error("ACCOUNT_NOT_FOUND");
      const settings = user.settings && typeof user.settings === "object" && !Array.isArray(user.settings)
        ? user.settings as Record<string, Prisma.JsonValue> : {};
      const current = readProgress(user.settings);
      const bookmarkedPages = action === "bookmark"
        ? current.bookmarkedPages.includes(page)
          ? current.bookmarkedPages.filter((item) => item !== page)
          : current.bookmarkedPages.length >= MAX_BOOKMARKED_PAGES
            ? (() => { throw new Error("BOOKMARK_LIMIT"); })()
            : [...current.bookmarkedPages, page].sort((a, b) => a - b)
        : current.bookmarkedPages;
      const next = { lastPage: action === "last-read" ? page : current.lastPage, bookmarkedPages };
      await tx.user.update({
        where: { id: session.sub },
        data: { settings: { ...settings, mushafProgress: next } as Prisma.InputJsonValue },
      });
      return next;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    return NextResponse.json(progress);
  } catch (error) {
    if (error instanceof Error && error.message === "BOOKMARK_LIMIT") return NextResponse.json({ error: "You can save up to 100 Mushaf pages." }, { status: 409 });
    console.error("Mushaf progress update failed:", error);
    return NextResponse.json({ error: "Unable to save Mushaf progress." }, { status: 500 });
  }
}
