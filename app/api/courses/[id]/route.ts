import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole, getSession } from "@/lib/session";
import { notifyMany } from "@/lib/notifications";
import { isLessonAvailableToStudent } from "@/lib/lesson-release";
export const dynamic = 'force-dynamic';
type Params = { params: Promise<{ id: string }> };

/**
 * Returns course structure. Access is tiered:
 *  - The owning teacher or an admin gets everything, published or not
 *    (this is what the teacher course-editor page relies on).
 *  - An enrolled student gets full lesson content (video/text/attachments).
 *  - Everyone else (anonymous visitors, non-enrolled students) only gets the
 *    published course's outline — titles and counts, no video/text/attachment
 *    URLs — same as what the public course landing page shows. Unpublished
 *    courses are a 404 for this group.
 *
 * Previously this had no auth check at all and always returned full lesson
 * content/videoUrl/attachments, for unpublished and paid courses alike — a
 * direct paywall and draft-content bypass for anyone who called the API
 * directly instead of going through the UI.
 */
export async function GET(_req: NextRequest, props: Params) {
  const params = await props.params;
  const course = await prisma.course.findUnique({
    where: { id: params.id },
    include: {
      teacher: { select: { name: true, bio: true } },
      modules: {
        orderBy: { order: "asc" },
        include: {
          lessons: {
            orderBy: { order: "asc" },
            include: { attachments: true, quiz: { select: { id: true, title: true } } },
          },
        },
      },
    },
  });

  if (!course) {
    return NextResponse.json({ error: "Course not found." }, { status: 404 });
  }

  const session = await getSession();
  const isOwnerOrAdmin =
    session?.role === "ADMIN" || (session?.role === "TEACHER" && session.sub === course.teacherId);

  if (!course.published && !isOwnerOrAdmin) {
    return NextResponse.json({ error: "Course not found." }, { status: 404 });
  }

  let isEnrolled = false;
  if (session?.role === "STUDENT") {
    const enrollment = await prisma.enrollment.findUnique({
      where: { studentId_courseId: { studentId: session.sub, courseId: course.id } },
    });
    isEnrolled = Boolean(enrollment);
  }

  const canSeeContent = isOwnerOrAdmin || isEnrolled;

  return NextResponse.json({
    course: {
      ...course,
      modules: await Promise.all(course.modules.map(async (m) => ({
        ...m,
        lessons: await Promise.all(m.lessons.map(async (l) => {
          const released = session?.role !== "STUDENT" || await isLessonAvailableToStudent(session.sub, l.id, l.releaseAt);
          return canSeeContent && released ? l : {
            id: l.id, title: l.title, order: l.order, moduleId: l.moduleId, releaseAt: l.releaseAt,
            videoUrl: null, audioUrl: null, content: null, attachments: [], quiz: released ? l.quiz : null,
          };
        })),
      }))),
    },
  });
}

export async function PATCH(req: NextRequest, props: Params) {
  const params = await props.params;
  const session = await requireRole(["ADMIN", "TEACHER"]);
  if (!session) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  const course = await prisma.course.findUnique({ where: { id: params.id } });
  if (!course) {
    return NextResponse.json({ error: "Course not found." }, { status: 404 });
  }
  if (session.role === "TEACHER" && course.teacherId !== session.sub) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  const body = await req.json().catch(() => ({}));
  const {
    title,
    description,
    level,
    thumbnailUrl,
    published,
    priceKobo,
    certificatesEnabled,
    plannedLessonCount,
    sequentialUnlockEnabled,
  } = body;

  const updated = await prisma.$transaction(async (tx) => {
    const nextCourse = await tx.course.update({
      where: { id: params.id },
      data: {
        title,
        description,
        level,
        thumbnailUrl,
        published,
        priceKobo,
        certificatesEnabled,
        plannedLessonCount,
        sequentialUnlockEnabled,
      },
    });
    // Starting the course's public availability also starts the seven-day
    // lesson deadline for legacy lessons and blocks published beforehand.
    if (published === true && !course.published) {
      await tx.lesson.updateMany({
        where: { module: { courseId: params.id }, publishedAt: null },
        data: { publishedAt: new Date() },
      });
    }
    return nextCourse;
  });

  // Announce only on the false -> true transition, so re-saving an already
  // published course (editing its description, price, etc.) never spams
  // students with a duplicate "new course" notification.
  if (published === true && !course.published) {
    prisma.user
      .findMany({ where: { role: "STUDENT" }, select: { id: true } })
      .then((students) =>
        notifyMany(
          students.map((s) => s.id),
          "COURSE",
          "🌟 New course available",
          `Assurawy Islamic Media Academy just added "${updated.title}". Join now and start learning.`,
          { link: `/courses/${updated.id}` }
        )
      )
      .catch(() => {});
  }

  return NextResponse.json({ course: updated });
}

export async function DELETE(req: NextRequest, props: Params) {
  const params = await props.params;
  const session = await requireRole(["ADMIN"]);
  if (!session) return NextResponse.json({ error: "Forbidden." }, { status: 403 });

  const body = await req.json().catch(() => null);
  if (body?.confirmPermanent !== true || body?.typedConfirmation !== "DELETE") {
    return NextResponse.json({ error: "Type DELETE to confirm permanent course removal." }, { status: 400 });
  }

  try {
    const deleted = await prisma.$transaction(async (tx) => {
      const course = await tx.course.findUnique({
        where: { id: params.id },
        select: { id: true, modules: { select: { lessons: { select: { id: true, quiz: { select: { id: true } } } } } } },
      });
      if (!course) return false;

      const lessonIds = course.modules.flatMap((module) => module.lessons.map((lesson) => lesson.id));
      const quizIds = course.modules.flatMap((module) => module.lessons.flatMap((lesson) => lesson.quiz ? [lesson.quiz.id] : []));

      // Required relations are explicitly removed before the course. Financial
      // transactions and learner progress for this course are included in the
      // permanent deletion, so the confirmation is intentionally strict.
      if (quizIds.length) await tx.quizAttempt.deleteMany({ where: { quizId: { in: quizIds } } });
      if (lessonIds.length) await tx.lessonProgress.deleteMany({ where: { lessonId: { in: lessonIds } } });
      await tx.payment.deleteMany({ where: { courseId: params.id } });
      await tx.enrollment.deleteMany({ where: { courseId: params.id } });
      await tx.courseReview.deleteMany({ where: { courseId: params.id } });
      await tx.certificate.updateMany({ where: { courseId: params.id }, data: { courseId: null } });
      await tx.liveClass.updateMany({ where: { courseId: params.id }, data: { courseId: null } });
      await tx.schedule.updateMany({ where: { courseId: params.id }, data: { courseId: null } });
      await tx.course.delete({ where: { id: params.id } });
      return true;
    });

    if (!deleted) return NextResponse.json({ error: "Course not found." }, { status: 404 });
    return NextResponse.json({ ok: true, permanent: true });
  } catch (error) {
    console.error("FORCE DELETE COURSE ERROR:", error);
    return NextResponse.json({ error: "Could not safely remove this course. No partial changes were saved." }, { status: 500 });
  }
}
