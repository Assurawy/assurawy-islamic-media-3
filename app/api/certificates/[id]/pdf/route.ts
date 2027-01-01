import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { generateCertificatePdf } from "@/lib/certificate-pdf";
export const dynamic = 'force-dynamic';

// Public: the PDF only contains the same non-sensitive info as /api/certificates/:id
// (student name, course, date, certificate number, quiz results), so no
// auth is required — consistent with certificates being shareable,
// verifiable documents.
export async function GET(_req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const certificate = await prisma.certificate.findUnique({
    where: { certificateNo: params.id, revokedAt: null },
    include: { student: { select: { name: true } } },
  });

  if (!certificate) {
    return NextResponse.json({ error: "Certificate not found." }, { status: 404 });
  }

  // Certificate rows only store a courseTitle snapshot, not a courseId, so
  // score data is looked up by matching the title back to a real course.
  // If the course was renamed/deleted since, or has no quizzes yet, the
  // certificate still generates fine — just without the results table.
  let linkedProgramNames: string[] = [];
  let totalScore: number | undefined;
  let maxScore: number | undefined;
  let overallPercentage: number | undefined;
  let scoreRank: number | undefined;
  let scoreCohortSize: number | undefined;
  let scoreRemarks: string | undefined;

  try {
    const matches = await prisma.course.findMany({
      take: 2,
      where: { title: certificate.courseTitle },
      select: {
        modules: {
          select: {
            lessons: {
              select: { quiz: { select: { id: true } } },
            },
          },
        },
        programCourses: { select: { level: { select: { program: { select: { name: true } } } } } },
        enrollments: { select: { studentId: true } },
      },
    });

    // Two courses can share a title; show no results rather than the wrong ones.

    const course = matches.length === 1 ? matches[0] : null;
    linkedProgramNames = Array.from(new Set((course?.programCourses ?? []).map((item) => item.level.program.name)));


    const quizIds = (course?.modules ?? [])
      .flatMap((m) => m.lessons)
      .map((l) => l.quiz?.id)
      .filter((id): id is string => Boolean(id));

    if (quizIds.length > 0) {
      // Rank students enrolled in this course by their combined best quiz result.
      // Latest attempt per student/quiz is counted once, so retakes do not inflate totals.
      const cohortIds = Array.from(new Set([
        ...(course?.enrollments ?? []).map((enrollment) => enrollment.studentId),
        certificate.studentId,
      ]));
      const attempts = await prisma.quizAttempt.findMany({
        where: { studentId: { in: cohortIds }, quizId: { in: quizIds } },
        orderBy: { submittedAt: "desc" },
        select: { studentId: true, quizId: true, score: true, maxScore: true },
      });
      const bestByStudent = new Map<string, Map<string, { score: number; maxScore: number }>>();
      for (const attempt of attempts) {
        let studentBest = bestByStudent.get(attempt.studentId);
        if (!studentBest) {
          studentBest = new Map();
          bestByStudent.set(attempt.studentId, studentBest);
        }
        if (!studentBest.has(attempt.quizId)) {
          studentBest.set(attempt.quizId, { score: attempt.score, maxScore: attempt.maxScore });
        }
      }
      const cohortResults = Array.from(bestByStudent.entries()).map(([studentId, scores]) => {
        let score = 0;
        let maximum = 0;
        for (const result of scores.values()) {
          score += result.score;
          maximum += result.maxScore;
        }
        return { studentId, score, maximum, percentage: maximum > 0 ? (score / maximum) * 100 : 0 };
      }).filter((result) => result.maximum > 0)
        .sort((a, b) => b.percentage - a.percentage || b.score - a.score);
      const current = cohortResults.find((result) => result.studentId === certificate.studentId);
      if (current) {
        totalScore = current.score;
        maxScore = current.maximum;
        overallPercentage = Math.round(current.percentage);
        scoreCohortSize = cohortResults.length;
        scoreRank = cohortResults.findIndex((result) => result.percentage === current.percentage && result.score === current.score) + 1;
        scoreRemarks = overallPercentage >= 90 ? "Outstanding — an excellent achievement." : overallPercentage >= 80 ? "Excellent work — maintain this standard." : overallPercentage >= 70 ? "Very good progress — continue striving for excellence." : overallPercentage >= 60 ? "Good effort — strengthen your consistency." : "Completion achieved — keep learning and improving.";
      }
    }
  } catch (err) {
    console.error("Could not compute certificate score data:", err);
    // Fall through — certificate still generates without the score table.
  }

  let siteSettings: {
    activeCertificateTemplate: string;
    certificateProgramTitle: string | null;
    logoUrl: string;
    siteName: string;
    siteTagline: string;
  } | null = null;
  try {
    siteSettings = await prisma.siteSettings.findUnique({
      where: { id: "default" },
      select: { activeCertificateTemplate: true, certificateProgramTitle: true, logoUrl: true, siteName: true, siteTagline: true },
    });
  } catch (settingsError) {
    // Preview deployments may target a database that has not received the
    // production-only additive migration yet. Keep legacy downloads usable.
    console.warn("Certificate template settings unavailable; using defaults.", settingsError);
  }

  const resolvedProgramTitle = siteSettings?.certificateProgramTitle || (linkedProgramNames.length === 1 ? linkedProgramNames[0] : undefined);
  const normalizedTagline =
    !siteSettings?.siteTagline?.trim() ||
    /designing da['’]wah/i.test(siteSettings.siteTagline)
      ? "Knowledge. Faith. Transformation."
      : siteSettings.siteTagline.trim();

  let pdfBytes: Uint8Array;
  try {
    pdfBytes = await generateCertificatePdf({
      studentName: certificate.student.name,
      courseTitle: certificate.courseTitle,
      certificateNo: certificate.certificateNo,
      issuedAt: certificate.issuedAt,
      type: certificate.type as "COURSE" | "LEVEL" | "PROGRAM",
      templateId: siteSettings?.activeCertificateTemplate || "classic-emerald",
      programTitle: resolvedProgramTitle,
      logoUrl: siteSettings?.logoUrl,
      templateBackgroundUrl: "/images/certificate/course-completion-bg.png",
      directorSignatureUrl: "/images/certificate/signature.png",
      organizationName: siteSettings?.siteName || "ASSURAWY ISLAMIC MEDIA",
      tagline: normalizedTagline,
      signatoryTitle: "Director of Academic Affairs",
      signatoryOrg: siteSettings?.siteName || "Assurawy Islamic Media",
      verifyUrl: `${new URL(_req.url).origin}/verify/${encodeURIComponent(certificate.certificateNo)}`,
      totalScore,
      maxScore,
      overallPercentage,
      scoreRank,
      scoreCohortSize,
      scoreRemarks,
      duaText: "رَبِّ زِدْنِي عِلْمًا",
    });
  } catch (err) {
    // Keep PDF generation failures visible in server logs; embedded fonts cover
    // Latin, Hausa and the Arabic presentation forms used by the renderer.
    console.error("CERTIFICATE PDF ERROR:", JSON.stringify(err, null, 2));
    return NextResponse.json(
      {
        error: String(err)
      }
    );
  }

  return new NextResponse(Buffer.from(pdfBytes), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${certificate.certificateNo}.pdf"`,
      "Cache-Control": "no-store",
    },
  });
}
