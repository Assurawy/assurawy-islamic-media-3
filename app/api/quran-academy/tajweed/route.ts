import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { TAJWEED_CATEGORIES, calculateTajweedResult } from "@/lib/tajweed-assessment";

export const dynamic = "force-dynamic";

async function teacherStudentIds(teacherId: string) {
  const memberships = await prisma.halaqahMembership.findMany({
    where: { halaqah: { is: { teacherId } } },
    select: { studentId: true },
  });
  return [...new Set(memberships.map((item) => item.studentId))];
}

export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Not authenticated." }, { status: 401 });

  if (session.role === "STUDENT") {
    const assessments = await prisma.tajweedAssessment.findMany({
      where: { studentId: session.sub },
      orderBy: { assessedAt: "desc" },
      include: { scores: true, assessor: { select: { name: true } }, recitation: { select: { surah: true, ayahRange: true } } },
    });
    return NextResponse.json({ assessments: assessments.map((item) => ({ ...item, percentage: item.maxScore ? Math.round((item.totalScore / item.maxScore) * 100) : 0 })) });
  }
  if (session.role !== "TEACHER" && session.role !== "ADMIN") {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  const studentIds = session.role === "ADMIN" ? undefined : await teacherStudentIds(session.sub);
  const [assessments, students, recitations] = await Promise.all([
    prisma.tajweedAssessment.findMany({
      where: studentIds ? { studentId: { in: studentIds } } : undefined,
      orderBy: { assessedAt: "desc" },
      take: 200,
      include: { scores: true, student: { select: { id: true, name: true, email: true } }, assessor: { select: { name: true } }, recitation: { select: { surah: true, ayahRange: true } } },
    }),
    prisma.user.findMany({
      where: { role: "STUDENT", ...(studentIds ? { id: { in: studentIds } } : {}) },
      select: { id: true, name: true, email: true },
      orderBy: { name: "asc" },
    }),
    prisma.recitation.findMany({
      where: { reviewStatus: "REVIEWED", ...(studentIds ? { studentId: { in: studentIds } } : {}) },
      select: { id: true, studentId: true, surah: true, ayahRange: true },
      orderBy: { submittedAt: "desc" },
      take: 100,
    }),
  ]);
  return NextResponse.json({ assessments: assessments.map((item) => ({ ...item, percentage: item.maxScore ? Math.round((item.totalScore / item.maxScore) * 100) : 0 })), students, recitations, categories: TAJWEED_CATEGORIES });
}

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session || (session.role !== "TEACHER" && session.role !== "ADMIN")) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }
  const body = await req.json().catch(() => ({}));
  const studentId = typeof body.studentId === "string" ? body.studentId : "";
  const comments = typeof body.comments === "string" ? body.comments.trim().slice(0, 3000) : "";
  const recitationId = typeof body.recitationId === "string" && body.recitationId ? body.recitationId : null;
  if (!studentId || !Array.isArray(body.scores) || body.scores.length !== TAJWEED_CATEGORIES.length) {
    return NextResponse.json({ error: "Select a student and provide all six assessment categories." }, { status: 400 });
  }
  const normalized = body.scores.map((item: any) => ({
    category: typeof item?.category === "string" ? item.category : "",
    score: Number(item?.score),
    maxScore: Number(item?.maxScore),
    comments: typeof item?.comments === "string" ? item.comments.trim().slice(0, 1000) : null,
  }));
  if (new Set(normalized.map((item: any) => item.category)).size !== TAJWEED_CATEGORIES.length ||
      !TAJWEED_CATEGORIES.every((category) => normalized.some((item: any) => item.category === category))) {
    return NextResponse.json({ error: "Assessment categories are invalid or duplicated." }, { status: 400 });
  }
  let result;
  try {
    result = calculateTajweedResult(normalized);
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Invalid scores." }, { status: 400 });
  }
  const student = await prisma.user.findFirst({ where: { id: studentId, role: "STUDENT" }, select: { id: true } });
  if (!student) return NextResponse.json({ error: "Student not found." }, { status: 404 });

  if (session.role === "TEACHER") {
    const assignedIds = await teacherStudentIds(session.sub);
    if (!assignedIds.includes(studentId)) return NextResponse.json({ error: "You can only assess students assigned to your Halaqah." }, { status: 403 });
  }
  if (recitationId) {
    const recitation = await prisma.recitation.findFirst({
      where: { id: recitationId, studentId, reviewStatus: "REVIEWED" },
      select: { id: true },
    });
    if (!recitation) return NextResponse.json({ error: "Linked recitation must be an approved submission belonging to this student." }, { status: 400 });
  }

  const assessment = await prisma.tajweedAssessment.create({
    data: {
      studentId,
      assessorId: session.sub,
      recitationId,
      totalScore: result.totalScore,
      maxScore: result.maxScore,
      grade: result.grade,
      comments: comments || null,
      scores: { create: normalized },
    },
    include: { scores: true },
  });
  return NextResponse.json({ assessment: { ...assessment, percentage: result.percentage } }, { status: 201 });
}
