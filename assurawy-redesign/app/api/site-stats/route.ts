import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

// Public, unauthenticated stats for marketing pages. Deliberately excludes
// anything sensitive — just counts and a rough completion rate.
export async function GET() {
  const [students, teachers, enrollments, certificates] = await Promise.all([
    prisma.user.count({ where: { role: "STUDENT" } }),
    prisma.user.count({ where: { role: "TEACHER" } }),
    prisma.enrollment.count(),
    prisma.certificate.count(),
  ]);

  // Certificates issued as a proportion of enrollments is a reasonable
  // real proxy for "completion rate" without needing to walk every
  // student's lesson progress across every course.
  const completionRate = enrollments > 0 ? Math.round((certificates / enrollments) * 100) : 0;

  return NextResponse.json({ students, teachers, completionRate });
}
