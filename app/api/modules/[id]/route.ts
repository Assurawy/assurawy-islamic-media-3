import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/session";
import { getOwnedCourseByModule } from "@/lib/course-access";
export const dynamic = 'force-dynamic';
type Params = { params: Promise<{ id: string }> };

export async function PATCH(req: NextRequest, props: Params) {
  const params = await props.params;
  const session = await requireRole(["TEACHER", "ADMIN"]);
  if (!session) return NextResponse.json({ error: "Forbidden." }, { status: 403 });

  const owned = await getOwnedCourseByModule(params.id, session);
  if (!owned) return NextResponse.json({ error: "Module not found or not yours." }, { status: 404 });

  const { title, order } = await req.json().catch(() => ({}));
  const updated = await prisma.module.update({
    where: { id: params.id },
    data: { title, order },
  });

  return NextResponse.json({ module: updated });
}

/**
 * Same underlying issue as the lesson DELETE route: Module -> Lesson is
 * `onDelete: Cascade`, but Lesson -> LessonProgress is not, so cascading
 * into a lesson that any student has completed makes the whole delete
 * fail at the database level — and the teacher UI never surfaced that.
 * See the comment on DELETE in app/api/lessons/[id]/route.ts for the full
 * explanation; this applies the same count-first / admin-only-force
 * pattern across every lesson in the module.
 */
export async function DELETE(req: NextRequest, props: Params) {
  const params = await props.params;
  const session = await requireRole(["TEACHER", "ADMIN"]);
  if (!session) return NextResponse.json({ error: "Forbidden." }, { status: 403 });

  const owned = await getOwnedCourseByModule(params.id, session);
  if (!owned) return NextResponse.json({ error: "Module not found or not yours." }, { status: 404 });

  const force = req.nextUrl.searchParams.get("force") === "1";
  const lessons = await prisma.lesson.findMany({ where: { moduleId: params.id }, select: { id: true } });
  const lessonIds = lessons.map((l) => l.id);

  const progressCount = lessonIds.length
    ? await prisma.lessonProgress.count({ where: { lessonId: { in: lessonIds } } })
    : 0;

  if (progressCount > 0 && !force) {
    return NextResponse.json(
      {
        error: `${progressCount} completion record${progressCount === 1 ? "" : "s"} exist across this module's lessons. Deleting it will erase that student progress.`,
        progressCount,
        requiresForce: true,
      },
      { status: 409 }
    );
  }

  if (progressCount > 0 && force) {
    if (session.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Only an admin can force-delete a module with recorded student progress." },
        { status: 403 }
      );
    }
    await prisma.$transaction([
      prisma.lessonProgress.deleteMany({ where: { lessonId: { in: lessonIds } } }),
      prisma.module.delete({ where: { id: params.id } }),
    ]);
    return NextResponse.json({ ok: true, forced: true, progressCleared: progressCount });
  }

  await prisma.module.delete({ where: { id: params.id } });
  return NextResponse.json({ ok: true });
}
