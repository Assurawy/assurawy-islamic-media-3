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
      courseTitle: "Diploma in Islamic Education",
      programTitle: "Diploma in Islamic Education",
      certificateNo: "AIM-DEMO-2026-001",
      issuedAt: new Date(),
      type: "PROGRAM",
      templateId,
      verifyUrl: "https://assurawy.org/verify/AIM-DEMO-2026-001",
      congratulatoryMessage: "Congratulations on completing your studies. May Allah place barakah in your knowledge and make it beneficial to the community.",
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
