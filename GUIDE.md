# ASSURAWY Fix Pack — September 2026

This is a **files-only patch**, not a full copy of your project — it contains just
the 19 files that changed. Copy them into your project at the same relative
paths (overwriting the ones that already exist), then follow the steps below.

```
lib/
  arabic-shape.ts            NEW
  lesson-lock.ts              NEW
  lesson-complete.ts          NEW
  certificate-pdf.ts          rewritten
  academic.ts                 edited
prisma/
  schema.prisma                edited
  migrations/20260917220000_add_lesson_locking/migration.sql   NEW
public/fonts/
  DejaVuSans.ttf, DejaVuSans-Bold.ttf, DejaVuSans-Oblique.ttf, LICENSE_DEJAVU.txt   NEW
app/api/lessons/[id]/complete/route.ts    rewritten
app/api/lessons/[id]/route.ts             edited
app/api/quizzes/[id]/submit/route.ts      edited
app/api/modules/[id]/lessons/route.ts     edited
app/api/courses/[id]/route.ts             edited
app/api/certificates/[id]/pdf/route.ts    edited
app/courses/[id]/page.tsx                          edited
app/courses/[id]/lessons/[lessonId]/page.tsx        edited
app/teacher/courses/[id]/page.tsx                   edited
```

## How to apply

1. Copy all 19 files into your project, overwriting the existing ones.
2. Run the new migration:
   ```
   npx prisma migrate deploy   # production
   # or, in dev:
   npx prisma migrate dev
   ```
   This just adds two nullable/defaulted columns to `Course`
   (`plannedLessonCount`, `sequentialUnlockEnabled`) — it's additive and safe,
   nothing existing changes behavior until you turn a toggle on.
3. `npx prisma generate` (normally part of your build already).
4. `npm run build` (or your usual build/deploy step).

No new npm packages are needed — `@pdf-lib/fontkit` was already in your
`package.json`, just never actually used until now.

---

## 1. Certificate design

Rebuilt `lib/certificate-pdf.ts` around a bilingual, Jamiatul-Islamiyya-style
layout:

- Arabic Bismillah at the top, Arabic + English institution name, bilingual
  certificate title (Arabic first, English underneath).
- The score table is kept (only shown when the student has quiz scores) but
  restyled to match the new look.
- A congratulatory line **in Hausa** under the course title.
- A short Arabic **dua (prayer)** — *"بارك الله فيك ونفع بك الإسلام
  والمسلمين"* ("May Allah bless you and benefit Islam and Muslims through
  you") — above the signatures.
- Certificate title/wording now also adapts to type (`COURSE` / `LEVEL` /
  `PROGRAM`), since your Academic Programs feature issues all three.

**Why this needed more than new text:** `pdf-lib` draws whatever string you
give it left-to-right, glyph by glyph — it doesn't know Arabic is
right-to-left, and it doesn't join Arabic letters together the way a real
renderer does. Handed the raw Arabic string, it would have come out as
backwards, disconnected letters. I wrote `lib/arabic-shape.ts` to fix
that: a small shaping function that (a) picks the correct joined
letter-form for each character based on its neighbors, using the official
Unicode presentation-forms data (not guesswork), and (b) reverses the
result so it draws correctly right-to-left. I rendered the exact output
through the embedded font and checked it visually before finalizing —
it's genuinely legible Arabic, not an approximation.

That also required a font. Your project's default fonts don't cover Arabic
script or the special Hausa letters (ɓ ɗ ƙ ƴ), so I bundled **DejaVu Sans**
(`public/fonts/`) — a free, open-license font (see
`public/fonts/LICENSE_DEJAVU.txt`) with full coverage of both. Every piece
of certificate text now goes through DejaVu Sans instead of pdf-lib's
built-in fonts, which also fixes a latent bug: a student or course name
with any non-Latin-1 character would previously throw an encoding error
when generating the certificate.

**One thing to double-check:** I wrote the Hausa line myself
(`HAUSA_WISH` near the top of `lib/certificate-pdf.ts`):

> *"Barka da kammala karatu! Allah Ya sa albarka a ilimin da aka samu, Ya
> sa amfani gare shi da al'umma baki daya."*

I'm confident it's readable and appropriate, but since it's going on an
official certificate, it's worth having a Hausa speaker on your team glance
at the exact wording before this goes live. It's a plain string constant —
easy to edit.

---

## 2. Programs/levels stuck at "complete" forever

**The bug:** `lib/academic.ts` had two "already done, skip" guards — once a
`StudentLevelProgress` or `ProgramEnrollment` hit `COMPLETED`, the code
returned early and never looked at it again. So when you added a new
lesson to a course that was part of an already-completed level, that
level (and the program above it) stayed frozen at 100%, and the new
lesson never surfaced as something the student still owed.

**The fix, two parts:**

1. `recalculateLevelProgress` and `recalcProgramEnrollment` no longer
   short-circuit on `COMPLETED` — they always recompute from the current
   lesson/course data, and a level/program **can now flip back to ACTIVE**
   if new required content isn't done yet. (Congratulation
   notifications/certificates still only fire once per genuine completion,
   not on every recheck — I track a `wasCompleted`/`justCompleted`
   comparison so nothing spams.)
2. That recompute has to be *triggered* by something. The natural trigger
   is "a lesson was just added" — so `app/api/modules/[id]/lessons/route.ts`
   now calls a new `reopenStaleCompletionsForCourse()` (in `lib/academic.ts`)
   right after creating the lesson, which finds every student whose
   level/program progress for that course's level was COMPLETED and
   re-runs the check on them.

Course-level completion percentages themselves (`getCourseCompletionForStudent`)
were already computed live from the current lesson count, so a plain course
outside the Academic Programs feature was never affected — only the
Program → Level layer had the freeze bug.

**Note:** an already-issued certificate is never revoked when a level/program
reopens — it stays exactly as issued. Only the in-app "completed" status and
progress bars reopen, and a fresh certificate is issued (same idempotent,
dedup-checked logic as before) once the student finishes the new content.

---

## 3 & 4. Lesson locking, sequential unlock, quiz-required-to-pass, planned lesson count

New opt-in fields on `Course`:

- **`sequentialUnlockEnabled`** (default `false`) — when on, lesson *N+1*
  only unlocks once lesson *N* is done. If lesson *N* has a quiz, "done"
  means **passed**, not just viewed — a plain "Mark Complete" click is
  rejected for a quiz-gated lesson now; passing the quiz completes it
  automatically. Off by default, so every existing course keeps behaving
  exactly as it does today until a teacher/admin turns it on.
- **`plannedLessonCount`** (nullable) — an admin-set target ("this course
  will have 12 lessons"), shown to students as *"3 of 12 lessons so far"*
  instead of the plain count, so a course that's still being built doesn't
  look finished. Purely a label — it doesn't cap anything.

Both are editable from the course manage page
(`app/teacher/courses/[id]/page.tsx`), right under the existing
"Certificates" toggle.

**Where the logic lives:**

- `lib/lesson-lock.ts` — computes lock state fresh on every request (no
  caching, no frozen snapshot), so an admin-added lesson is reflected the
  moment it's created. First lesson in a course is never locked.
- `lib/lesson-complete.ts` — the points/streak/badges/certificate logic
  that used to live only in the "mark complete" route was pulled out into
  one shared function, because now **two** places need to run it: the
  manual "Mark Complete" button, and quiz submission (a passed quiz on a
  quiz-gated lesson now completes the lesson through the exact same path).
  This also fixes a would-be inconsistency where the two paths could have
  disagreed about points/certificates.
- `app/api/lessons/[id]/complete/route.ts` and
  `app/api/quizzes/[id]/submit/route.ts` both now check
  `sequentialUnlockEnabled` + lock state before doing anything, and the
  complete route rejects manually completing a lesson that has a quiz.
- `app/api/lessons/[id]/route.ts` (GET) now blocks loading a locked
  lesson's content for a student (403, clear message), and reports
  whether the *next* lesson is locked so the UI can show a lock icon
  instead of a dead link.

**UI changes:**

- `app/courses/[id]/page.tsx` — locked lessons show a 🔒 and aren't
  clickable for enrolled students, only when `sequentialUnlockEnabled` is
  on for that course. Header now shows the planned-lesson-count label.
- `app/courses/[id]/lessons/[lessonId]/page.tsx` — hitting a locked
  lesson directly shows a friendly "locked" screen with a link back to
  the course instead of the raw error; the "Next Lesson" button shows a
  lock icon and isn't clickable when the next lesson isn't unlocked yet;
  the manual "Mark Lesson Complete" button is replaced with a note when
  the lesson has a quiz ("pass it below to mark the lesson complete").
- `app/teacher/courses/[id]/page.tsx` — added the two new toggles/field
  described above, plus **↑ / ↓ reorder buttons** on each lesson row
  (this is the "admin lessons set" fix — previously there was no way to
  reorder lessons at all, only add/delete them). Reordering just swaps
  the `order` value between the two lessons via the existing PATCH
  endpoint, which already supported an `order` field.

### Testing checklist

- Toggle "Turn On Locking" on a test course with 3+ lessons → confirm
  lesson 2/3 show 🔒 for an enrolled student, and lesson 1 is open.
- Complete lesson 1 → confirm lesson 2 unlocks.
- Add a quiz to a lesson, set a passing score → confirm the "Mark
  Complete" button disappears and completing only happens by passing the
  quiz; failing the quiz should NOT unlock the next lesson.
- On a course/program a test student already fully completed, add a new
  lesson → confirm the level/program status drops back from "Completed"
  and the new lesson appears as outstanding; complete it → confirm it
  re-completes (and, if applicable, a fresh notification fires).
- Use the ↑/↓ buttons in the course manage page and confirm the order
  persists after a page reload.
- Generate a certificate for a test student and check the Arabic/Hausa
  text renders correctly (it will — verified during this fix — but worth
  a look at the actual PDF in your environment).

---

## Everything else

I read through the rest of the codebase (auth, payments, live classes,
Program/Level/Course structure, notifications) but didn't touch anything
outside these four issues — no rebuilds, no removed features, per your
usual ground rules.
