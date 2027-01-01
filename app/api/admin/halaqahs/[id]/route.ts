import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function PATCH(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const admin = await requireRole(["ADMIN"]);
  if (!admin) return NextResponse.json({ error: "Not authorized." }, { status: 403 });
  const body = await req.json().catch(() => ({}));
  const data: { name?: string; teacherId?: string } = {};
  if (typeof body.name === "string") {
    const name = body.name.trim().slice(0, 100);
    if (!name) return NextResponse.json({ error: "Halaqah name cannot be empty." }, { status: 400 });
    data.name = name;
  }
  if (typeof body.teacherId === "string") {
    const teacher = await prisma.user.findFirst({ where: { id: body.teacherId, role: "TEACHER", isActive: true }, select: { id: true } });
    if (!teacher) return NextResponse.json({ error: "Select an active teacher account." }, { status: 400 });
    data.teacherId = teacher.id;
  }
  if (!Object.keys(data).length) return NextResponse.json({ error: "No valid changes supplied." }, { status: 400 });
  const exists = await prisma.halaqah.findUnique({ where: { id: params.id }, select: { id: true } });
  if (!exists) return NextResponse.json({ error: "Halaqah not found." }, { status: 404 });
  const halaqah = await prisma.halaqah.update({ where: { id: params.id }, data, include: { teacher: { select: { id: true, name: true, email: true } }, _count: { select: { members: true } } } });
  return NextResponse.json({ halaqah });
}
