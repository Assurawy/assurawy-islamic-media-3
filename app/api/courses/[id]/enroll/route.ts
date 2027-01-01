import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { notifyEnrollment } from "@/lib/whatsapp";
import { emailEnrollmentConfirmation } from "@/lib/notify-email";
export const dynamic = "force-dynamic";

export async function POST(_req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Please log in to enroll." }, { status: 401 });
  }
  if (session.role !== "STUDENT") {
    return NextResponse.json({ error: "Only students can enroll in courses." }, { status: 403 });
  }

  const course = await prisma.course.findUnique({ where: { id: params.id } });
  if (!course || !course.published) {
    return NextResponse.json({ error: "Course not found or not published." }, { status: 404 });
  }
  if (course.priceKobo > 0) {
    return NextResponse.json(
      { error: "This is a paid course. Use /api/payments/initialize instead." },
      { status: 400 }
    );
  }

  const existing = await prisma.enrollment.findUnique({
    where: { studentId_courseId: { studentId: session.sub, courseId: params.id } },
  });
  if (existing) {
    return NextResponse.json({ error: "Already enrolled in this course." }, { status: 409 });
  }

  const enrollment = await prisma.enrollment.create({
    data: { studentId: session.sub, courseId: params.id },
  });

  const student = await prisma.user.findUnique({
    where: { id: session.sub },
    select: { id: true, name: true, email: true, phone: true },
  });
  if (student) {
    if (student.phone) await notifyEnrollment(student.phone, student.name, course.title).catch(() => {});
    await emailEnrollmentConfirmation(student.email, student.name, course.title).catch(() => {});
  }

  return NextResponse.json({ enrollment }, { status: 201 });
}