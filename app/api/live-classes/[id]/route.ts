import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession, requireRole } from "@/lib/session";
import { notifyLiveClassRecordingAvailable } from "@/lib/reminders";
export const dynamic = "force-dynamic";

// Public class details omit the private meeting link and attendance data.
export async function GET(_req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  try {
    const session = await getSession();
    const liveClass = await prisma.liveClass.findUnique({
      where: { id: params.id },
      include: {
        teacher: { select: { id: true, name: true } },
        attendances: true,
        course: { select: { id: true, title: true } },
      },
    });

    if (!liveClass) {
      return NextResponse.json({ error: "Aji ba sa samu ba" }, { status: 404 });
    }

    const isManager =
      session?.role === "ADMIN" ||
      (session?.role === "TEACHER" && liveClass.teacherId === session.sub);

    let isAudienceMember = false;
    if (session?.role === "STUDENT") {
      if (!liveClass.courseId) {
        isAudienceMember = true;
      } else {
        const enrollment = await prisma.enrollment.findUnique({
          where: {
            studentId_courseId: {
              studentId: session.sub,
              courseId: liveClass.courseId,
            },
          },
          select: { id: true },
        });
        isAudienceMember = Boolean(enrollment);
      }
    }

    return NextResponse.json({
      ...liveClass,
      meetingUrl: isManager || isAudienceMember ? liveClass.meetingUrl : null,
      recordingUrl: isManager || isAudienceMember ? liveClass.recordingUrl : null,
      attendances: isManager ? liveClass.attendances : [],
    });
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { error: "Kuskure wajen zakulo ajin" },
      { status: 500 }
    );
  }
}

async function assertOwnership(id: string, session: { sub: string; role: string }) {
  const liveClass = await prisma.liveClass.findUnique({ where: { id }, select: { teacherId: true } });
  if (!liveClass) return { ok: false as const, status: 404, error: "Aji ba sa samu ba" };
  if (session.role !== "ADMIN" && liveClass.teacherId !== session.sub) {
    return { ok: false as const, status: 403, error: "Wannan ba ajinka ba ne." };
  }
  return { ok: true as const };
}

// PUT / PATCH - Gyara Aji (Edit Live Class)
export async function PUT(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const session = await requireRole(["TEACHER", "ADMIN"]);
  if (!session) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  const ownership = await assertOwnership(params.id, session);
  if (!ownership.ok) {
    return NextResponse.json({ error: ownership.error }, { status: ownership.status });
  }

  try {
    const body = await req.json();
    const existing = await prisma.liveClass.findUnique({ where: { id: params.id }, select: { recordingUrl: true } });

    const updatedClass = await prisma.liveClass.update({
      where: { id: params.id },
      data: {
        title: body.title,
        description: body.description,
        meetingUrl: body.meetingUrl,
        platform: body.platform,
        // Only an admin may reassign a class to a different teacher.
        teacherId: session.role === "ADMIN" ? body.teacherId : undefined,
        courseId: body.courseId || null,
        scheduledAt: body.scheduledAt ? new Date(body.scheduledAt) : undefined,
        duration: body.duration ? Number(body.duration) : undefined,
        status: body.status,
        recordingUrl: body.recordingUrl,
      },
    });

    if (body.recordingUrl && !existing?.recordingUrl) {
      notifyLiveClassRecordingAvailable(params.id).catch(() => {});
    }

    return NextResponse.json(updatedClass);
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { error: "Kuskure wajen gyara ajin" },
      { status: 500 }
    );
  }
}

// DELETE - Goge Aji
export async function DELETE(_req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const session = await requireRole(["TEACHER", "ADMIN"]);
  if (!session) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  const ownership = await assertOwnership(params.id, session);
  if (!ownership.ok) {
    return NextResponse.json({ error: ownership.error }, { status: ownership.status });
  }

  try {
    await prisma.liveClass.delete({ where: { id: params.id } });
    return NextResponse.json({ message: "An goge ajin cikin nasara" });
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { error: "Kuskure wajen goge ajin" },
      { status: 500 }
    );
  }
}
