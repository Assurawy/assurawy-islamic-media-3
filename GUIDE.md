# Fix: Admin can now delete a lesson/module with student progress

**Files-only patch — 3 files.** Copy them into your project at the same
relative paths, overwriting the existing ones. No new migration, no new
npm packages.

```
app/api/lessons/[id]/route.ts        edited (DELETE handler only)
app/api/modules/[id]/route.ts        edited (DELETE handler only)
app/teacher/courses/[id]/page.tsx    edited (delete buttons + a new helper)
```

## Root cause

In `prisma/schema.prisma`, every lesson-related model that references
`Lesson` cascades on delete (`Attachment`, `Quiz`, `LessonContentBlock`,
`LessonView`) — except `LessonProgress`, which has no `onDelete` rule at
all. So the moment **any student had completed that lesson**, Postgres
rejected the delete with a foreign-key violation. Deleting a **module**
failed the same way, because the cascade from Module → Lesson still runs
into that same block the instant one of its lessons has progress on it.

On top of that, `deleteModule()` and `deleteLesson()` in the course-manage
page called `fetch(...)` but never checked the response — so the 500 from
the server just vanished and the button appeared to do nothing.

I didn't touch the schema. Cascading `LessonProgress` automatically would
mean *any* delete silently wipes student completion history with no
warning, which felt like the wrong default. Instead:

## What changed

**Both DELETE routes** now:
1. Count existing `LessonProgress` rows tied to the lesson (or, for a
   module, every lesson inside it) before deleting anything.
2. If none exist → deletes exactly as before, nothing new.
3. If some exist and the request has no `?force=1` → returns `409` with a
   clear message and the count, instead of throwing an unhandled 500.
4. If some exist **and** `?force=1` is present → only proceeds if
   `session.role === "ADMIN"` (checked server-side — a teacher sending
   `force=1` by hand still gets `403`). On success, it deletes the
   `LessonProgress` rows and the lesson/module in one transaction.

**The teacher/admin course-manage page** now:
- Actually checks the response instead of ignoring it.
- Fetches the current user's role from `/api/auth/me` on load.
- On a `409`: if the viewer is an admin, shows a second, explicit
  confirmation naming the exact number of records that will be lost, and
  only retries with `force=1` if they confirm. If the viewer is a teacher
  (not admin), it just shows the error — teachers were never meant to be
  able to discard student progress this way, only admins can opt into it.

### Testing checklist

- As a teacher, try deleting a lesson/module with student progress on it →
  should now show a clear error instead of silently doing nothing.
- As a teacher, try deleting an empty lesson/module (no progress) →
  should work exactly as before.
- As an admin, try deleting a lesson/module with student progress → should
  get the extra confirmation naming the record count; confirming should
  actually delete it.
- As an admin, cancel that second confirmation → nothing should be
  deleted.
- Try calling `DELETE /api/lessons/<id>?force=1` directly as a teacher
  (e.g. via curl/Postman) → should get `403`, not a silent success.
