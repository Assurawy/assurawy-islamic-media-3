import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/session";
import { generateCertificatePdf, CERTIFICATE_TEMPLATE_IDS } from "@/lib/certificate-pdf";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const session = await requireRole(["ADMIN"]);
  if (!session) return NextResponse.json({ error: "Not authorized." }, { status: 401 });
  const requested = request.nextUrl.searchParams.get("template") || "classic-emerald";
  const templateId = CERTIFICATE_TEMPLATE_IDS.includes(requested as (typeof CERTIFICATE_TEMPLATE_IDS)[number]) ? requested : "classic-emerald";
  try {
    const pdf = await generateCertificatePdf({
      studentName: "SAUDAT BASHIR SULAIMAN",
      courseTitle: "Fiqhu",
      programTitle: "Certificate in Islamic Education 1",
      certificateNo: "AIM-DEMO-2026-001",
      issuedAt: new Date(),
      type: "COURSE",
      templateId,
      verifyUrl: "https://assurawy.org/verify/AIM-DEMO-2026-001",
      congratulatoryMessage: "May Allah accept this effort and make it beneficial.",
      organizationName: "ASSURAWY ISLAMIC MEDIA",
      tagline: "Knowledge. Faith. Transformation.",
      signatoryTitle: "Director of Academic Affairs",
      signatoryOrg: "Assurawy Islamic Media",
      totalScore: 46,
      maxScore: 50,
      overallPercentage: 92,
      scoreRank: 2,
      scoreCohortSize: 38,
      scoreRemarks: "Outstanding performance — excellent understanding and consistency.",
      duaText: "رَبِّ زِدْنِي عِلْمًا",
    });
    return new NextResponse(Buffer.from(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="assurawy-certificate-${templateId}.pdf"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("CERTIFICATE PREVIEW ERROR:", error);
    return NextResponse.json({ error: "Could not generate certificate preview." }, { status: 500 });
  }
}
