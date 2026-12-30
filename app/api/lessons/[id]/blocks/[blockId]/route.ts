import { NextRequest, NextResponse } from "next/server";
import type { SessionPayload } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import { requireRole } from "@/lib/session";
import { getOwnedCourseByLesson } from "@/lib/course-access";
import { validateBlockContent } from "@/lib/lesson-blocks";
export const dynamic = "force-dynamic";

async function assertOwnedBlock(lessonId: string, blockId: string, session: SessionPayload) {
  const owned = await getOwnedCourseByLesson(lessonId, session);
  if (!owned) return null;
  const block = await prisma.lessonContentBlock.findUnique({ where: { id: blockId } });
  if (!block || block.lessonId !== lessonId) return null;
  return block;
}

// PATCH - edit a block's content (type is immutable — delete and re-add to
// change type, since each type's content shape is different). Editing a
// block resets it to draft so a change to already-published content goes
// through the same preview-then-publish flow as new content, rather than
// silently changing what students see mid-lesson.
export async function PATCH(
  req: NextRequest,
  props: { params: Promise<{ id: string; blockId: string }> }
) {
  const params = await props.params;
  const session = await requireRole(["TEACHER", "ADMIN"]);
  if (!session) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  const block = await assertOwnedBlock(params.id, params.blockId, session);
  if (!block) {
    return NextResponse.json({ error: "Block not found." }, { status: 404 });
  }

  const body = await req.json().catch(() => ({}));
  const validated = validateBlockContent(block.type, body.content);
  if (!validated.ok) {
    return NextResponse.json({ error: validated.error }, { status: 400 });
  }

  const updated = await prisma.lessonContentBlock.update({
    where: { id: params.blockId },
    data: { content: validated.content as Prisma.InputJsonValue, published: false },
  });

  return NextResponse.json({ block: updated });
}

// DELETE - remove a block entirely.
export async function DELETE(
  _req: NextRequest,
  props: { params: Promise<{ id: string; blockId: string }> }
) {
  const params = await props.params;
  const session = await requireRole(["TEACHER", "ADMIN"]);
  if (!session) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  const block = await assertOwnedBlock(params.id, params.blockId, session);
  if (!block) {
    return NextResponse.json({ error: "Block not found." }, { status: 404 });
  }

  await prisma.lessonContentBlock.delete({ where: { id: params.blockId } });
  return NextResponse.json({ ok: true });
}
