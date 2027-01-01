import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession, requireRole } from "@/lib/session";
import { getOwnedCourse } from "@/lib/course-access";
import { notifyNewAssignment } from "@/lib/whatsapp";

export const dynamic = "force-dynamic";

// GET assignments for an enrolled student, or for the owning teacher/admin.
export async function GET(req: NextRequest) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Not authenticated." }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(req.url);
    const courseId = searchParams.get("courseId");

    if (!courseId) {
      return NextResponse.json(
        { error: "Course ID yana da buƙata" },
        { status: 400 }
      );
    }

    if (session.role === "STUDENT") {
      const enrollment = await prisma.enrollment.findUnique({
        where: {
          studentId_courseId: {
            studentId: session.sub,
            courseId,
          },
        },
        select: { id: true },
      });

      if (!enrollment) {
        return NextResponse.json({ error: "Course not found or not enrolled." }, { status: 403 });
      }
    } else if (session.role === "TEACHER" || session.role === "ADMIN") {
      const owned = await getOwnedCourse(courseId, session);
      if (!owned) {
        return NextResponse.json({ error: "Course not found or not yours." }, { status: 404 });
      }
    } else {
      return NextResponse.json({ error: "Forbidden." }, { status: 403 });
    }

    const assignments = await prisma.assignment.findMany({
      where: { courseId },
      include: {
        submissions: {
          where: session.role === "STUDENT" ? { studentId: session.sub } : undefined,
          select: {
            id: true,
            studentId: true,
            score: true,
            feedback: true,
            answer: true,
            fileUrl: true,
            submittedAt: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json(assignments);
  } catch (error) {
    console.error("Kuskure wajen samo assignments:", error);
    return NextResponse.json(
      { error: "Failed to fetch assignments" },
      { status: 500 }
    );
  }
}

// Only the teacher who owns the course or an admin may create an assignment.
export async function POST(req: NextRequest) {
  const session = await requireRole(["TEACHER", "ADMIN"]);
  if (!session) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  try {
    const body = await req.json();
    const title = typeof body.title === "string" ? body.title.trim() : "";
    const description = typeof body.description === "string" ? body.description.trim() : "";
    const courseId = typeof body.courseId === "string" ? body.courseId : "";
    const dueDateValue = body.dueDate;

    if (!title || !courseId) {
      return NextResponse.json(
        { error: "Title da Course ID suna da buƙata" },
        { status: 400 }
      );
    }

    const dueDate = dueDateValue ? new Date(dueDateValue) : null;
    if (dueDate && Number.isNaN(dueDate.getTime())) {
      return NextResponse.json({ error: "Invalid due date." }, { status: 400 });
    }

    const owned = await getOwnedCourse(courseId, session);
    if (!owned) {
      return NextResponse.json({ error: "Course not found or not yours." }, { status: 404 });
    }

    const newAssignment = await prisma.assignment.create({
      data: {
        title,
        description: description || null,
        dueDate,
        courseId,
      },
    });

    // Notify enrolled students who opted in; notification failures do not undo creation.
    prisma.enrollment
      .findMany({
        where: { courseId },
        select: { student: { select: { name: true, phone: true, whatsappOptIn: true } } },
      })
      .then((enrollments) => {
        for (const { student } of enrollments) {
          if (student.phone && student.whatsappOptIn) {
            notifyNewAssignment(
              student.phone,
              student.name,
              owned.title,
              title,
              newAssignment.dueDate ? newAssignment.dueDate.toDateString() : null
            ).catch(() => {});
          }
        }
      })
      .catch(() => {});

    return NextResponse.json(newAssignment);
  } catch (error) {
    console.error("Kuskure wajen ƙirƙirar assignment:", error);
    return NextResponse.json(
      { error: "Failed to create assignment" },
      { status: 500 }
    );
  }
}
