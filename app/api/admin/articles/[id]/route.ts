import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function PATCH(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const session = await requireRole(["ADMIN"]).catch(() => null);
  if (!session) return NextResponse.json({ error: "Forbidden." }, { status: 403 });

  const body = await req.json().catch(() => ({}));
  const { title, category, excerpt, content, readTimeMinutes, published } = body ?? {};

  const article = await prisma.article.update({
    where: { id: params.id },
    data: {
      ...(title !== undefined && { title }),
      ...(category !== undefined && { category }),
      ...(excerpt !== undefined && { excerpt }),
      ...(content !== undefined && { content }),
      ...(readTimeMinutes !== undefined && { readTimeMinutes: Number(readTimeMinutes) }),
      ...(published !== undefined && { published }),
    },
  });

  return NextResponse.json({ article });
}

export async function DELETE(_req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const session = await requireRole(["ADMIN"]).catch(() => null);
  if (!session) return NextResponse.json({ error: "Forbidden." }, { status: 403 });

  await prisma.article.delete({ where: { id: params.id } });
  return NextResponse.json({ success: true });
}
