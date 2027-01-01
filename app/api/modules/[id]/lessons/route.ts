import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/session";
import { getOwnedCourseByModule } from "@/lib/course-access";
import { notifyMany } from "@/lib/notifications";
import { notifyNewLesson } from "@/lib/whatsapp";
import { reopenStaleCompletionsForCourse } from "@/lib/academic";
export const dynamic = 'force-dynamic';
export async function POST(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const session = await requireRole(["TEACHER", "ADMIN"]);
  if (!session) return NextResponse.json({ error: "Forbidden." }, { status: 403 });

  const owned = await getOwnedCourseByModule(params.id, session);
  if (!owned) return NextResponse.json({ error: "Module not found or not yours." }, { status: 404 });

  const { title, videoUrl, audioUrl, content, order } = await req.json().catch(() => ({}));
  if (!title) {
    return NextResponse.json({ error: "title is required." }, { status: 400 });
  }

  const lessonCount = await prisma.lesson.count({ where: { moduleId: params.id } });

  const lesson = await prisma.lesson.create({
    data: {
      title,
      videoUrl: videoUrl || null,
      audioUrl: audioUrl || null,
      content: content || null,
      order: order ?? lessonCount + 1,
      moduleId: params.id,
    },
  });

  // A student who already fully completed this course (and, through it,
  // an Academic Program level/program) before this lesson existed is no
  // longer actually done — this new lesson is now outstanding for them
  // too. Without this, a level/program that already hit COMPLETED stayed
  // stuck at 100% forever (see lib/academic.ts). The course-level
  // completion % itself was always dynamic and needed no fix.
  await reopenStaleCompletionsForCourse(owned.course.id).catch((err) => {
    console.error("reopenStaleCompletionsForCourse failed:", err);
  });

  // Notify every enrolled student with WhatsApp opted in — fire-and-forget.
  prisma.enrollment
    .findMany({
      where: { courseId: owned.course.id },
      select: { student: { select: { name: true, phone: true, whatsappOptIn: true } } },
    })
    .then((enrollments) => {
      for (const { student } of enrollments) {
        if (student.phone && student.whatsappOptIn) {
          notifyNewLesson(student.phone, student.name, owned.course.title, title).catch(() => {});
        }
      }
    })
    .catch(() => {});

  // In-app + push, same audience.
  prisma.enrollment
    .findMany({ where: { courseId: owned.course.id }, select: { studentId: true } })
    .then((enrollments) =>
      notifyMany(
        enrollments.map((e) => e.studentId),
        "LESSON",
        "📚 New lesson available",
        `A new lesson "${title}" was just added to ${owned.course.title}.`,
        { link: `/courses/${owned.course.id}/lessons/${lesson.id}` }
      )
    )
    .catch(() => {});

  return NextResponse.json({ lesson }, { status: 201 });
}
