import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function GET() {
  const admin = await requireRole(["ADMIN"]);
  if (!admin) return NextResponse.json({ error: "Not authorized." }, { status: 403 });
  const halaqahs = await prisma.halaqah.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      teacher: { select: { id: true, name: true, email: true } },
      members: { include: { student: { select: { id: true, name: true, email: true } } }, orderBy: { placedAt: "desc" } },
      _count: { select: { members: true } },
    },
  });
  const [teachers, students] = await Promise.all([
    prisma.user.findMany({ where: { role: "TEACHER", isActive: true }, select: { id: true, name: true, email: true }, orderBy: { name: "asc" } }),
    prisma.user.findMany({ where: { role: "STUDENT", isActive: true }, select: { id: true, name: true, email: true }, orderBy: { name: "asc" } }),
  ]);
  return NextResponse.json({ halaqahs, teachers, students });
}

export async function POST(req: NextRequest) {
  const admin = await requireRole(["ADMIN"]);
  if (!admin) return NextResponse.json({ error: "Not authorized." }, { status: 403 });
  const body = await req.json().catch(() => ({}));
  const name = typeof body.name === "string" ? body.name.trim().slice(0, 100) : "";
  const teacherId = typeof body.teacherId === "string" ? body.teacherId : "";
  if (!name || !teacherId) return NextResponse.json({ error: "Halaqah name and teacher are required." }, { status: 400 });
  const teacher = await prisma.user.findFirst({ where: { id: teacherId, role: "TEACHER", isActive: true }, select: { id: true } });
  if (!teacher) return NextResponse.json({ error: "Select an active teacher account." }, { status: 400 });
  const halaqah = await prisma.halaqah.create({ data: { name, teacherId }, include: { teacher: { select: { id: true, name: true, email: true } }, _count: { select: { members: true } } } });
  return NextResponse.json({ halaqah }, { status: 201 });
}
