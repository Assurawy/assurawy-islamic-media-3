import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/session";
import { getOwnedCourseByLesson } from "@/lib/course-access";
export const dynamic = "force-dynamic";

// PATCH - bulk-set block order. Body: { blockIds: string[] } in the desired
// display order (index becomes the new `order` value). Simpler and less
// error-prone for the client than sending individual order numbers.
export async function PATCH(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const session = await requireRole(["TEACHER", "ADMIN"]);
  if (!session) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  const owned = await getOwnedCourseByLesson(params.id, session);
  if (!owned) {
    return NextResponse.json({ error: "Lesson not found or not yours." }, { status: 404 });
  }

  const { blockIds } = await req.json().catch(() => ({ blockIds: [] }));
  if (!Array.isArray(blockIds) || blockIds.length === 0) {
    return NextResponse.json({ error: "blockIds must be a non-empty array." }, { status: 400 });
  }

  // Verify every id actually belongs to this lesson before touching
  // anything — otherwise a crafted request could reorder another lesson's
  // block into this one's sequence.
  const existing = await prisma.lessonContentBlock.findMany({
    where: { lessonId: params.id },
    select: { id: true },
  });
  const validIds = new Set(existing.map((b) => b.id));
  if (!blockIds.every((id: string) => validIds.has(id))) {
    return NextResponse.json({ error: "One or more blockIds don't belong to this lesson." }, { status: 400 });
  }

  await prisma.$transaction(
    blockIds.map((id: string, index: number) =>
      prisma.lessonContentBlock.update({ where: { id }, data: { order: index } })
    )
  );

  return NextResponse.json({ ok: true });
}
