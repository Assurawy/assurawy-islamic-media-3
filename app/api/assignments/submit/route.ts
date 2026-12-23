import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/session";

export const dynamic = "force-dynamic";

// A student may submit only for their own account and an enrolled course.
export async function POST(req: NextRequest) {
  const session = await requireRole(["STUDENT"]);
  if (!session) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  try {
    const body = await req.json();
    const assignmentId = typeof body.assignmentId === "string" ? body.assignmentId : "";
    const answer = typeof body.answer === "string" ? body.answer.trim() : "";
    const fileUrl = typeof body.fileUrl === "string" ? body.fileUrl.trim() : "";

    if (!assignmentId) {
      return NextResponse.json(
        { error: "Assignment ID yana da buƙata" },
        { status: 400 }
      );
    }

    if (!answer && !fileUrl) {
      return NextResponse.json(
        { error: "Provide an answer or upload a file." },
        { status: 400 }
      );
    }

    const assignment = await prisma.assignment.findUnique({
      where: { id: assignmentId },
      select: { id: true, courseId: true },
    });

    if (!assignment) {
      return NextResponse.json({ error: "Assignment not found." }, { status: 404 });
    }

    const enrollment = await prisma.enrollment.findUnique({
      where: {
        studentId_courseId: {
          studentId: session.sub,
          courseId: assignment.courseId,
        },
      },
      select: { id: true },
    });

    if (!enrollment) {
      return NextResponse.json({ error: "You are not enrolled in this course." }, { status: 403 });
    }

    // Ignore any studentId supplied by the browser; the verified session is authoritative.
    // Late submissions remain allowed as before.
    const submission = await prisma.assignmentSubmission.upsert({
      where: {
        assignmentId_studentId: {
          assignmentId,
          studentId: session.sub,
        },
      },
      update: {
        answer: answer || null,
        fileUrl: fileUrl || null,
        submittedAt: new Date(),
        score: null,
        feedback: null,
      },
      create: {
        assignmentId,
        studentId: session.sub,
        answer: answer || null,
        fileUrl: fileUrl || null,
      },
      select: {
        id: true,
        assignmentId: true,
        answer: true,
        fileUrl: true,
        submittedAt: true,
      },
    });

    return NextResponse.json(submission);
  } catch (error) {
    console.error("Kuskure wajen miƙa amsar assignment:", error);
    return NextResponse.json(
      { error: "Failed to submit assignment" },
      { status: 500 }
    );
  }
}
