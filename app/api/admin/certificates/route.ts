import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { generateCertificateNo } from "@/lib/certificate-number";
import { requireRole } from "@/lib/session";
import { notifyCertificateIssued } from "@/lib/whatsapp";
import { emailCertificateIssued } from "@/lib/notify-email";

export const dynamic = "force-dynamic";

export async function GET(_req: NextRequest) {
  const session = await requireRole(["ADMIN"]);
  if (!session) {
    return NextResponse.json({ error: "Not authorized." }, { status: 401 });
  }

  try {
    const certificates = await prisma.certificate.findMany({
      orderBy: { issuedAt: "desc" },
      include: {
        student: {
          select: { id: true, name: true, email: true, phone: true },
        },
      },
    });
    return NextResponse.json({ certificates });
  } catch (error) {
    console.error("CERTIFICATE FETCH ERROR:", error);
    return NextResponse.json({ error: "Failed to fetch certificates" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const session = await requireRole(["ADMIN"]);
  if (!session) {
    return NextResponse.json({ error: "Not authorized." }, { status: 401 });
  }

  try {
    const body = await req.json();
    // Certificate identifiers are generated server-side; never trust a client-supplied number.
    const certificateNo = generateCertificateNo("AIM-CERT");
    const studentId = typeof body.studentId === "string" ? body.studentId : "";
    const courseTitle = typeof body.courseTitle === "string" ? body.courseTitle.trim() : "";

    if (!studentId || !courseTitle) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    const student = await prisma.user.findUnique({
      where: { id: studentId },
      select: { id: true, name: true, phone: true, email: true, role: true },
    });
    if (!student || student.role !== "STUDENT") {
      return NextResponse.json({ error: "Student not found." }, { status: 404 });
    }

    const certificate = await prisma.certificate.create({
      data: { certificateNo, studentId, courseTitle },
    });

    if (student.phone) {
      notifyCertificateIssued(student.phone, student.name, courseTitle, certificateNo).catch(() => {});
    }
    if (student.email) {
      emailCertificateIssued(student.email, student.name, courseTitle, certificateNo).catch(() => {});
    }

    return NextResponse.json({ certificate });
  } catch (error) {
    console.error("CREATE CERTIFICATE ERROR:", error);
    return NextResponse.json({ error: "Failed to create certificate" }, { status: 500 });
  }
}