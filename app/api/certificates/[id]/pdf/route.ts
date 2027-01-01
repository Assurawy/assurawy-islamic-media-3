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
      const attempts = await prisma.quizAttempt.findMany({
        where: { studentId: certificate.studentId, quizId: { in: quizIds } },
        orderBy: { submittedAt: "desc" },
        select: { quizId: true, score: true, maxScore: true },
      });

      // Best/most recent attempt per quiz, to avoid double-counting retakes.
      const bestPerQuiz = new Map<string, { score: number; maxScore: number }>();
      for (const a of attempts) {
        if (!bestPerQuiz.has(a.quizId)) {
          bestPerQuiz.set(a.quizId, { score: a.score, maxScore: a.maxScore });
        }
      }

      if (bestPerQuiz.size > 0) {
        totalScore = 0;
        maxScore = 0;
        for (const { score, maxScore: m } of bestPerQuiz.values()) {
          totalScore += score;
          maxScore += m;
        }
        overallPercentage = maxScore > 0 ? Math.round((totalScore / maxScore) * 100) : undefined;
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
    !siteSettings?.siteTagline ||
    siteSettings.siteTagline.trim().toLowerCase().includes("designing da'wah")
      ? "Knowledge. Faith. Transformation."
      : siteSettings.siteTagline;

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
      organizationName: siteSettings?.siteName || "ASSURAWY ISLAMIC MEDIA",
      tagline: normalizedTagline,
      signatoryTitle: "Director of Academic Affairs",
      signatoryOrg: siteSettings?.siteName || "Assurawy Islamic Media",
      verifyUrl: `${new URL(_req.url).origin}/verify/${encodeURIComponent(certificate.certificateNo)}`,
      totalScore,
      maxScore,
      overallPercentage,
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
