import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/session";
import { notifyLiveClassRecordingAvailable } from "@/lib/reminders";
export const dynamic = 'force-dynamic';

// GET - Samo aji guda daya tak (Single Live Class) — public, matches the
// public listing. Teacher email intentionally excluded (see /route.ts).
export async function GET(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  try {
    const liveClass = await prisma.liveClass.findUnique({
      where: { id: params.id },
      include: {
        teacher: {
          select: { id: true, name: true },
        },
        attendances: true,
      },
    });

    if (!liveClass) {
      return NextResponse.json(
        { error: "Aji ba sa samu ba" },
        { status: 404 }
      );
    }

    return NextResponse.json(liveClass);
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
// Previously had NO auth check at all — anyone could rewrite any class's
// meetingUrl (e.g. to a phishing link students would trust), reassign the
// teacher, or change its status.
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
        status: body.status, // "UPCOMING", "LIVE", "ENDED", "CANCELLED"
        recordingUrl: body.recordingUrl,
      },
    });

    // Fire only on the null -> set transition, so re-saving the class for
    // an unrelated edit never re-sends the recording notification.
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

// DELETE - Goge Aji (Delete Live Class)
// Previously had NO auth check at all — anyone could delete any live class.
export async function DELETE(req: NextRequest, props: { params: Promise<{ id: string }> }) {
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
    await prisma.liveClass.delete({
      where: { id: params.id },
    });

    return NextResponse.json({ message: "An goge ajin cikin nasara" });
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { error: "Kuskure wajen goge ajin" },
      { status: 500 }
    );
  }
}
