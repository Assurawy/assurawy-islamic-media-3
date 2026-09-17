# Rich Lesson Content — Analysis & Fix

## A. Current system analysis (Step 1 of your process)

Your codebase already contains a **complete, well-built backend** for
exactly the system you're asking for — it just isn't connected to any
page, which is why nothing changed for admins or students. Specifically,
this already exists:

- `prisma/schema.prisma` — `LessonContentBlock` model (id, lessonId, type,
  content as JSON, order, `published` draft flag, timestamps)
- `prisma/migrations/20260910050000_add_lesson_content_blocks/` — the migration
- `lib/lesson-blocks.ts` — `validateBlockContent()`: validates + sanitizes
  (via `isomorphic-dompurify`, already in `package.json`) each of the 6
  block types your spec asks for: `RICH_TEXT`, `BILINGUAL`, `IMAGE`,
  `QUOTE`, `NOTE`, `QUESTION`
- `app/api/lessons/[id]/blocks/route.ts` (GET list / POST create),
  `[blockId]/route.ts` (PATCH edit / DELETE), `reorder/route.ts` (bulk
  reorder), `publish/route.ts` — full CRUD + draft/publish workflow
- `components/lessons/BlockRenderer.tsx` — renders a block array as the
  student-facing "digital textbook" (bilingual RTL/LTR Arabic+Hausa layout,
  styled quote/note/question cards, rich text with the toolbar's tags)
- `components/lessons/ImageLightbox.tsx` — click-to-fullscreen image
  viewer with zoom, matching "similar to WhatsApp image viewing"
- `components/lessons/AttachmentViewer.tsx` — classifies an attachment by
  extension and renders it appropriately: images inline via the lightbox,
  PDFs as an inline preview card (`<iframe>`) with a download fallback,
  everything else as a plain link (unchanged from before)
- `components/lessons/RichTextEditor.tsx` — a WhatsApp/Telegram-style
  formatting toolbar (bold/italic/underline/headings/lists/quote/align)
  over a `contentEditable` region, sanitized server-side on save

**What was actually broken**: none of this was imported anywhere under
`app/` — not the student lesson page, not the teacher/admin editor. A
teacher had no way to create a block, and a student had no way to see one
even if a block existed. Attachments were still bare `<a>` download links
on both sides. That's the literal cause of "the interface isn't working" —
the plumbing existed, nothing was connected to it.

**One real bug I also found and fixed**: `GET /api/lessons/[id]/blocks`
had no authentication check at all on the published-only path — any
anonymous visitor could read a lesson's published block content regardless
of enrollment, unlike the main lesson route which correctly gates on
enrollment. Fixed to match.

## B–D. Architecture / DB / file changes

No new architecture or DB changes needed — reusing what's there is the
right call per your "don't rebuild" instruction. Changes made:

**New**
- `components/lesson-editor/LessonBlockEditor.tsx` — the missing piece:
  the actual admin/teacher UI for adding, editing, reordering, and
  deleting blocks, with an Edit/Preview toggle and a Publish button. Uses
  `RichTextEditor` for `RICH_TEXT` blocks and small forms for the rest
  (two RTL/LTR textareas for `BILINGUAL`, an image upload for `IMAGE`
  reusing your existing `uploadFileToStorage`, plain textareas for
  `QUOTE`/`NOTE`/`QUESTION`).

**Modified**
- `app/api/lessons/[id]/blocks/route.ts` — the enrollment-check fix above.
- `app/courses/[id]/lessons/[lessonId]/page.tsx` — fetches and renders
  published blocks via `<BlockRenderer />` (added, doesn't replace the
  legacy plain-text `lesson.content`, which still renders exactly as
  before for lessons that don't use blocks); attachments now render via
  `<AttachmentViewer />` instead of bare download links.
- `app/teacher/courses/[id]/page.tsx` — attachments in the lesson editor
  now render via `<AttachmentViewer />` too (was a 32px thumbnail for
  images, a plain link for everything else); `<LessonBlockEditor />` added
  to each lesson's expanded panel. This page is shared by both roles —
  `app/admin/courses/page.tsx` links here too (admin bypasses the
  ownership check in `lib/course-access.ts`), so this one change covers
  both "admin" and "teacher" as asked.

Everything else — video/audio upload, the plain `content` field, quizzes,
existing attachments — is untouched.

## Testing checklist

- [ ] As teacher/admin, expand a lesson, add one block of each type,
      confirm each saves as a Draft
- [ ] Reorder blocks with ↑/↓, confirm order persists after a page reload
- [ ] Switch to Preview — confirm it renders exactly like the student view
      (same `BlockRenderer`, so it should be pixel-identical)
- [ ] Press Publish, confirm the Draft badges clear
- [ ] As a student enrolled in the course, open the lesson — confirm
      published blocks appear in order, unpublished ones don't
- [ ] As a student NOT enrolled, try `GET /api/lessons/[id]/blocks`
      directly — confirm 403, not the block content (this is the security
      fix — worth double-checking it actually landed)
- [ ] Upload an image as a lesson attachment (not a block) — confirm it
      shows inline with click-to-zoom on both the student and teacher side,
      not as a bare filename link
- [ ] Upload a PDF attachment — confirm the inline preview card renders
      with a working "Open" fallback link
- [ ] Add a `BILINGUAL` block with Arabic text — confirm it renders
      right-aligned in the Amiri font with correct RTL direction, Hausa
      text below in normal LTR
- [ ] Edit an already-published block — confirm it flips back to Draft
      until re-published (by design, per the existing code's comments)
- [ ] Confirm a lesson with no blocks at all still renders its legacy
      `content` field exactly as before (regression check)
