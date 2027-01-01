import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/session";
import { getOwnedCourseByLesson } from "@/lib/course-access";
export const dynamic = "force-dynamic";

// POST - the editor's "Publish" button. Flips every block on this lesson
// to published in one go, so students never see a partially-published set
// (some blocks visible, others not) mid-edit.
export async function POST(_req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const session = await requireRole(["TEACHER", "ADMIN"]);
  if (!session) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  const owned = await getOwnedCourseByLesson(params.id, session);
  if (!owned) {
    return NextResponse.json({ error: "Lesson not found or not yours." }, { status: 404 });
  }

  const result = await prisma.$transaction(async (tx) => {
    const published = await tx.lessonContentBlock.updateMany({
      where: { lessonId: params.id, published: false },
      data: { published: true },
    });
    // Keep the original publication deadline on republish; editing and
    // republishing must not give students a fresh seven-day grace period.
    await tx.lesson.updateMany({
      where: { id: params.id, publishedAt: null, module: { course: { published: true } } },
      data: { publishedAt: new Date() },
    });
    return published;
  });

  return NextResponse.json({ publishedCount: result.count });
}
