import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const admin = await requireRole(["ADMIN"]);
  if (!admin) return NextResponse.json({ error: "Not authorized." }, { status: 403 });
  const body = await req.json().catch(() => ({}));
  const studentIds = Array.isArray(body.studentIds) ? [...new Set(body.studentIds.filter((id: unknown) => typeof id === "string" && id.length > 0))] as string[] : [];
  if (!studentIds.length) return NextResponse.json({ error: "Choose at least one student." }, { status: 400 });
  const halaqah = await prisma.halaqah.findUnique({ where: { id: params.id }, select: { id: true } });
  if (!halaqah) return NextResponse.json({ error: "Halaqah not found." }, { status: 404 });
  const students = await prisma.user.findMany({ where: { id: { in: studentIds }, role: "STUDENT", isActive: true }, select: { id: true } });
  if (students.length !== studentIds.length) return NextResponse.json({ error: "One or more selected accounts are not active students." }, { status: 400 });
  const result = await prisma.halaqahMembership.createMany({ data: studentIds.map((studentId) => ({ halaqahId: params.id, studentId })), skipDuplicates: true });
  return NextResponse.json({ added: result.count });
}

export async function DELETE(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const admin = await requireRole(["ADMIN"]);
  if (!admin) return NextResponse.json({ error: "Not authorized." }, { status: 403 });
  const body = await req.json().catch(() => ({}));
  const studentId = typeof body.studentId === "string" ? body.studentId : "";
  if (!studentId) return NextResponse.json({ error: "Student ID is required." }, { status: 400 });
  const result = await prisma.halaqahMembership.deleteMany({ where: { halaqahId: params.id, studentId } });
  return NextResponse.json({ removed: result.count });
}
