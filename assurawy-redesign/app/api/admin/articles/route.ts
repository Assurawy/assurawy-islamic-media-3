import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await requireRole(["ADMIN"]).catch(() => null);
  if (!session) return NextResponse.json({ error: "Forbidden." }, { status: 403 });

  const articles = await prisma.article.findMany({ orderBy: { createdAt: "desc" } });
  return NextResponse.json({ articles });
}

export async function POST(req: NextRequest) {
  const session = await requireRole(["ADMIN"]).catch(() => null);
  if (!session) return NextResponse.json({ error: "Forbidden." }, { status: 403 });

  const body = await req.json().catch(() => null);
  const { title, category, excerpt, content, readTimeMinutes, published } = body ?? {};

  if (!title || !category || !excerpt || !content) {
    return NextResponse.json(
      { error: "Title, category, excerpt and content are required." },
      { status: 400 }
    );
  }

  const slug = title
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");

  const existing = await prisma.article.findUnique({ where: { slug } });
  const finalSlug = existing ? `${slug}-${Date.now().toString(36)}` : slug;

  const article = await prisma.article.create({
    data: {
      title,
      slug: finalSlug,
      category,
      excerpt,
      content,
      readTimeMinutes: readTimeMinutes ? Number(readTimeMinutes) : 5,
      published: published ?? true,
      authorId: session.sub,
    },
  });

  return NextResponse.json({ article }, { status: 201 });
}
