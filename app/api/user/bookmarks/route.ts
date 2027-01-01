import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/session";

export const dynamic = "force-dynamic";
const MAX_BOOKMARKS = 100;
const MAX_NOTE_LENGTH = 1000;

type SavedLesson = {
  lessonId: string;
  courseId: string;
  title: string;
  savedAt: string;
  note: string;
};

function settingsObject(value: Prisma.JsonValue | null): Record<string, Prisma.JsonValue> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, Prisma.JsonValue>
    : {};
}

function readBookmarks(value: Prisma.JsonValue | undefined): SavedLesson[] {
  if (!Array.isArray(value)) return [];
  return (value as unknown[]).flatMap((entry) => {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) return [];
    const item = entry as Record<string, unknown>;
    if (typeof item.lessonId !== "string" || typeof item.courseId !== "string" || typeof item.title !== "string") return [];
    return [{
      lessonId: item.lessonId,
      courseId: item.courseId,
      title: item.title.slice(0, 200),
      savedAt: typeof item.savedAt === "string" ? item.savedAt : new Date(0).toISOString(),
      note: typeof item.note === "string" ? item.note.slice(0, MAX_NOTE_LENGTH) : "",
    }];
  }).slice(0, MAX_BOOKMARKS);
}

export async function GET() {
  const session = await requireRole(["STUDENT"]);
  if (!session) return NextResponse.json({ error: "Student account required." }, { status: 403 });

  try {
    const user = await prisma.user.findUnique({ where: { id: session.sub }, select: { settings: true } });
    if (!user) return NextResponse.json({ error: "Account not found." }, { status: 404 });
    const settings = settingsObject(user.settings);
    return NextResponse.json({ bookmarks: readBookmarks(settings.bookmarks) });
  } catch (error) {
    console.error("Bookmark read failed:", error);
    return NextResponse.json({ error: "Unable to load saved lessons." }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  const session = await requireRole(["STUDENT"]);
  if (!session) return NextResponse.json({ error: "Student account required." }, { status: 403 });

  const body = await request.json().catch(() => ({}));
  const action = body?.action;
  const lessonId = typeof body?.lessonId === "string" ? body.lessonId : "";

  if (!lessonId || !["add", "remove", "note"].includes(action)) {
    return NextResponse.json({ error: "A valid bookmark action and lesson are required." }, { status: 400 });
  }

  let lessonDetails: { courseId: string; title: string } | null = null;
  if (action === "add") {
    const courseId = typeof body?.courseId === "string" ? body.courseId : "";
    if (!courseId) return NextResponse.json({ error: "Course is required." }, { status: 400 });

    const lesson = await prisma.lesson.findUnique({
      where: { id: lessonId },
      select: { title: true, module: { select: { courseId: true } } },
    });
    if (!lesson || lesson.module.courseId !== courseId) {
      return NextResponse.json({ error: "Lesson not found in this course." }, { status: 404 });
    }
    const enrollment = await prisma.enrollment.findUnique({
      where: { studentId_courseId: { studentId: session.sub, courseId } },
      select: { id: true },
    });
    if (!enrollment) return NextResponse.json({ error: "Enroll in this course before saving its lessons." }, { status: 403 });
    lessonDetails = { courseId, title: lesson.title };
  }

  if (action === "note" && (typeof body?.note !== "string" || body.note.length > MAX_NOTE_LENGTH)) {
    return NextResponse.json({ error: "Notes must be 1,000 characters or fewer." }, { status: 400 });
  }

  try {
    const bookmarks = await prisma.$transaction(async (tx) => {
      const user = await tx.user.findUnique({ where: { id: session.sub }, select: { settings: true } });
      if (!user) throw new Error("ACCOUNT_NOT_FOUND");
      const settings = settingsObject(user.settings);
      const current = readBookmarks(settings.bookmarks);
      let next = current;

      if (action === "add" && lessonDetails) {
        if (current.some((item) => item.lessonId === lessonId)) return current;
        if (current.length >= MAX_BOOKMARKS) throw new Error("BOOKMARK_LIMIT");
        next = [...current, {
          lessonId,
          courseId: lessonDetails.courseId,
          title: lessonDetails.title.slice(0, 200),
          savedAt: new Date().toISOString(),
          note: "",
        }];
      } else if (action === "remove") {
        next = current.filter((item) => item.lessonId !== lessonId);
      } else if (action === "note") {
        const index = current.findIndex((item) => item.lessonId === lessonId);
        if (index < 0) throw new Error("BOOKMARK_NOT_FOUND");
        next = current.map((item, itemIndex) => itemIndex === index
          ? { ...item, note: body.note.trim() }
          : item);
      }

      await tx.user.update({
        where: { id: session.sub },
        data: { settings: { ...settings, bookmarks: next } as Prisma.InputJsonValue },
      });
      return next;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

    return NextResponse.json({ bookmarks });
  } catch (error) {
    if (error instanceof Error && error.message === "BOOKMARK_LIMIT") {
      return NextResponse.json({ error: "You can save up to 100 lessons. Remove an old bookmark first." }, { status: 409 });
    }
    if (error instanceof Error && error.message === "BOOKMARK_NOT_FOUND") {
      return NextResponse.json({ error: "Save this lesson before adding a note." }, { status: 404 });
    }
    console.error("Bookmark update failed:", error);
    return NextResponse.json({ error: "Unable to update saved lessons. Please try again." }, { status: 500 });
  }
}
