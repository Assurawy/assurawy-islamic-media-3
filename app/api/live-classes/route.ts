import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession, requireRole } from "@/lib/session";
import { notifyMany } from "@/lib/notifications";
export const dynamic = "force-dynamic";

// Public schedule listing. Meeting links are restricted to the class audience;
// attendance records are visible only to administrators and the owning teacher.
export async function GET(_req: NextRequest) {
  try {
    const session = await getSession();
    const classes = await prisma.liveClass.findMany({
      include: {
        teacher: { select: { id: true, name: true } },
        attendances: true,
        course: { select: { id: true, title: true } },
      },
      orderBy: { scheduledAt: "asc" },
    });

    const enrolledCourseIds = new Set<string>();
    if (session?.role === "STUDENT") {
      const enrollments = await prisma.enrollment.findMany({
        where: { studentId: session.sub },
        select: { courseId: true },
      });
      for (const enrollment of enrollments) enrolledCourseIds.add(enrollment.courseId);
    }

    const safeClasses = classes.map((liveClass) => {
      const isManager =
        session?.role === "ADMIN" ||
        (session?.role === "TEACHER" && liveClass.teacherId === session.sub);
      const isAudienceMember =
        session?.role === "STUDENT" &&
        (!liveClass.courseId || enrolledCourseIds.has(liveClass.courseId));

      return {
        ...liveClass,
        meetingUrl: isManager || isAudienceMember ? liveClass.meetingUrl : null,
        recordingUrl: isManager || isAudienceMember ? liveClass.recordingUrl : null,
        attendances: isManager ? liveClass.attendances : [],
      };
    });

    return NextResponse.json(safeClasses);
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { error: "Failed to fetch live classes" },
      { status: 500 }
    );
  }
}

// POST - Create live class & Notify Students Automatically
export async function POST(req: NextRequest) {
  const session = await requireRole(["TEACHER", "ADMIN"]);
  if (!session) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  try {
    const body = await req.json();

    // Teachers can only create classes under their own name — only admins
    // may assign an arbitrary teacherId.
    const teacherId = session.role === "ADMIN" ? body.teacherId || session.sub : session.sub;

    // 1. Kirqiri Live Class
    const live = await prisma.liveClass.create({
      data: {
        title: body.title,
        description: body.description || null,
        meetingUrl: body.meetingUrl,
        platform: body.platform || "ZOOM",
        teacherId,
        courseId: body.courseId || null,
        scheduledAt: new Date(body.scheduledAt || body.startTime),
        duration: Number(body.duration) || 60,
        status: body.status || "UPCOMING",
      },
    });

    // 2. Samo duk dalibai (STUDENT) domin tura musu notification
    // Course-scoped classes reach that course's enrolled students only;
    // classes with no course (courseId null) broadcast to every student,
    // matching this route's pre-existing behavior.
    const audience = live.courseId
      ? (await prisma.enrollment.findMany({ where: { courseId: live.courseId }, select: { studentId: true } })).map(
          (e) => e.studentId
        )
      : (await prisma.user.findMany({ where: { role: "STUDENT" }, select: { id: true } })).map((s) => s.id);

    // 3. Tura Sanarwa ta Automatik (Automatic Notification) ga kowane dalibi
    await notifyMany(
      audience,
      "LIVE_CLASS",
      "🎥 New live class scheduled",
      `"${live.title}" is scheduled for ${new Date(live.scheduledAt).toLocaleString()}.`,
      { link: "/live-classes" }
    ).catch(() => {});

    return NextResponse.json(live);
  } catch (error) {
    console.error("Kuskure wajen kirqirar aji ko tura notification:", error);
    return NextResponse.json(
      { error: "Unable to create class and send notification" },
      { status: 500 }
    );
  }
}
