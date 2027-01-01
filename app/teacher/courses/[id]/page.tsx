"use client";

import Link from "next/link";
import T, { translateT } from "@/components/dashboard/T";
import { useLanguage } from "@/contexts/LanguageContext";
import type { Lang } from "@/lib/i18n";
import { useEffect, useState, useCallback } from "react";
import { useParams } from "next/navigation";
import { Badge } from "@/components/dashboard/UI";
export const dynamic = 'force-dynamic';
type Attachment = { id: string; fileName: string; fileUrl: string };
type Lesson = {
  id: string;
  title: string;
  order: number;
  videoUrl: string | null;
  audioUrl: string | null;
  content: string | null;
  attachments: Attachment[];
  quiz: { id: string; title: string } | null;
};
type Module = { id: string; title: string; order: number; lessons: Lesson[] };
type Course = {
  id: string;
  title: string;
  description: string;
  level: string;
  published: boolean;
  certificatesEnabled: boolean;
  plannedLessonCount: number | null;
  sequentialUnlockEnabled: boolean;
  teacher: { name: string };
  modules: Module[];
};

import { uploadFileToStorage } from "@/lib/upload-client";
import { AttachmentViewer } from "@/components/lessons/AttachmentViewer";
import LessonBlockEditor from "@/components/lesson-editor/LessonBlockEditor";
import LessonReleaseScheduler from "@/components/admin/LessonReleaseScheduler";

/**
 * Deletes a lesson or module, handling the "students already have progress
 * on this" case instead of silently doing nothing:
 *  - Success -> onChange() runs and we're done.
 *  - 409 (progress exists) + caller is admin -> ask a second, explicit
 *    confirmation naming the exact number of records that will be lost,
 *    then retry the same URL with ?force=1.
 *  - 409 + caller is a teacher (not admin) -> explain why it's blocked;
 *    forcing it is an admin-only action.
 *  - Any other failure -> show whatever the server said.
 * Returns nothing; calls onChange() itself on any successful delete.
 */
async function deleteWithProgressGuard(url: string, isAdmin: boolean, onChange: () => void, lang: Lang) {
  const res = await fetch(url, { method: "DELETE" });
  if (res.ok) {
    onChange();
    return;
  }

  const data = await res.json().catch(() => ({} as { error?: string; progressCount?: number }));

  if (res.status === 409 && data.progressCount) {
    if (!isAdmin) {
      alert(translateT(data.error || "This has student progress recorded and cannot be deleted.", lang));
      return;
    }
    const proceed = confirm(translateT(data.error || "This has student progress recorded and cannot be deleted.", lang) + "\n\n" + translateT("This action permanently erases student progress. Continue?", lang));
    if (!proceed) return;
    const forceRes = await fetch(`${url}${url.includes("?") ? "&" : "?"}force=1`, { method: "DELETE" });
    if (forceRes.ok) {
      onChange();
    } else {
      const forceData = await forceRes.json().catch(() => ({}));
      alert(translateT(forceData.error || "Force delete failed.", lang));
    }
    return;
  }

  alert(translateT(data.error || "Delete failed.", lang));
}

export default function CourseManagePage() {
  const { id } = useParams<{ id: string }>();
  const [course, setCourse] = useState<Course | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);

  const load = useCallback(async () => {
    try {
      setError(null);
      const res = await fetch(`/api/courses/${id}`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Course not found.");
      setCourse(data.course);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not load course.");
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => setIsAdmin(data?.user?.role === "ADMIN"))
      .catch(() => setIsAdmin(false));
  }, []);

  async function patchCourse(payload: Partial<Pick<Course, "published" | "certificatesEnabled" | "sequentialUnlockEnabled" | "plannedLessonCount">>) {
    if (!course) return;
    try {
      setError(null);
      const res = await fetch(`/api/courses/${course.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Could not update course.");
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not update course.");
    }
  }

  async function togglePublish() {
    if (!course) return;
    await patchCourse({ published: !course.published });
  }

  async function toggleCertificates() {
    if (!course) return;
    await patchCourse({ certificatesEnabled: !course.certificatesEnabled });
  }

  async function toggleSequentialUnlock() {
    if (!course) return;
    await patchCourse({ sequentialUnlockEnabled: !course.sequentialUnlockEnabled });
  }

  async function savePlannedLessonCount(value: string) {
    if (!course) return;
    const n = value.trim() === "" ? null : Number(value);
    if (n !== null && (!Number.isFinite(n) || n < 0)) {
      setError("Enter a valid lesson count.");
      return;
    }
    await patchCourse({ plannedLessonCount: n });
  }

  if (error) return <p role="alert" className="text-sm text-red-600"><T k={error} /></p>;
  if (!course) return <p className="text-sm text-ink/50"><T k="Loading..." /></p>;

  return (
    <div className="lux-page">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-gold">
            Manage Course
          </p>
          <h1 className="mt-1 font-display text-3xl font-semibold text-deep">{course.title}</h1>
          <p className="mt-1 text-sm text-ink/60">
            {course.level} · <T k="Instructor" /> {course.teacher.name}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Badge tone={course.published ? "emerald" : "neutral"}>
            <T k={course.published ? "Published" : "Draft"} />
          </Badge>
          <button
            onClick={togglePublish}
            className="focus-ring rounded-full border border-gold px-4 py-2 text-xs font-semibold text-deep hover:bg-gold"
          >
            {course.published ? <T k="Unpublish" /> : <T k="Publish" />}
          </button>
          <Link
            href={`/teacher/courses/${course.id}/analytics`}
            className="focus-ring rounded-full bg-deep px-4 py-2 text-xs font-semibold text-cream hover:bg-emerald"
          >
            View Analytics
          </Link>
        </div>
      </div>

      <div
        className={`mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl2 border p-4 ${
          course.certificatesEnabled
            ? "border-deep/10 bg-white"
            : "border-gold/40 bg-gold/5"
        }`}
      >
        <div>
          <p className="text-sm font-semibold text-deep">
            {course.certificatesEnabled
              ? "✅ Certificates: Enabled"
              : "⏸️ Certificates: Paused (course still being built)"}
          </p>
          <p className="mt-0.5 text-xs text-ink/60">
            {course.certificatesEnabled
              ? "Students who finish every current lesson get a certificate automatically. If you plan to add more modules later, pause this first so nobody gets certified before the course is fully built."
              : "Students can keep learning and completing lessons, but no certificate will be issued yet — even if they finish everything currently in this course. Turn this back on once you've added all the modules you're planning."}
          </p>
        </div>
        <button
          onClick={toggleCertificates}
          className={`focus-ring shrink-0 rounded-full border px-4 py-2 text-xs font-semibold ${
            course.certificatesEnabled
              ? "border-deep/15 text-deep hover:bg-deep/5"
              : "border-gold bg-gold text-deep hover:bg-goldLight"
          }`}
        >
          {course.certificatesEnabled ? <T k="Pause Certificates" /> : <T k="Resume Certificates" />}
        </button>
      </div>

      <div
        className={`mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl2 border p-4 ${
          course.sequentialUnlockEnabled ? "border-emerald/30 bg-emerald/5" : "border-deep/10 bg-white"
        }`}
      >
        <div>
          <p className="text-sm font-semibold text-deep">
            {course.sequentialUnlockEnabled
              ? "🔒 Lesson locking: Enabled"
              : "🔓 Lesson locking: Off (all lessons open)"}
          </p>
          <p className="mt-0.5 text-xs text-ink/60">
            {course.sequentialUnlockEnabled
              ? "Students must finish each lesson (and pass its quiz, if it has one) before the next one unlocks — same rule as Program levels."
              : "Students can jump to any lesson in any order. Turn this on to require lessons to be completed in sequence."}
          </p>
        </div>
        <button
          onClick={toggleSequentialUnlock}
          className={`focus-ring shrink-0 rounded-full border px-4 py-2 text-xs font-semibold ${
            course.sequentialUnlockEnabled
              ? "border-deep/15 text-deep hover:bg-deep/5"
              : "border-emerald bg-emerald text-cream hover:bg-deep"
          }`}
        >
          {course.sequentialUnlockEnabled ? <T k="Turn Off Locking" /> : <T k="Turn On Locking" />}
        </button>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl2 border border-deep/10 bg-white p-4">
        <label className="text-sm font-semibold text-deep" htmlFor="planned-lesson-count">
          Planned lesson count
        </label>
        <input
          id="planned-lesson-count"
          type="number"
          min={0}
          defaultValue={course.plannedLessonCount ?? ""}
          placeholder="e.g. 12"
          onBlur={(e) => savePlannedLessonCount(e.target.value)}
          className="focus-ring w-28 rounded-lg border border-deep/15 px-3 py-1.5 text-sm"
        />
        <p className="text-xs text-ink/60">
          Shown to students as "N of {course.plannedLessonCount ?? "…"} lessons so far" while you're still
          building the course. Leave blank to just show the current lesson count.
        </p>
      </div>

      {isAdmin && <LessonReleaseScheduler courseId={course.id} lessonCount={course.modules.reduce((sum, module) => sum + module.lessons.length, 0)} />}

      <p className="mt-4 max-w-2xl text-sm leading-relaxed text-ink/70">{course.description}</p>

      <div className="mt-10 space-y-6">
        {course.modules
          .sort((a, b) => a.order - b.order)
          .map((m) => (
            <ModuleCard key={m.id} module={m} courseId={course.id} onChange={load} isAdmin={isAdmin} />
          ))}
      </div>

      <AddModuleForm courseId={course.id} onAdded={load} />
    </div>
  );
}

function ModuleCard({
  module: m,
  courseId,
  onChange,
  isAdmin,
}: {
  module: Module;
  courseId: string;
  onChange: () => void;
  isAdmin: boolean;
}) {
  const { lang } = useLanguage();
  const [addingLesson, setAddingLesson] = useState(false);
  const [autoExpandId, setAutoExpandId] = useState<string | null>(null);

  async function deleteModule() {
    if (!confirm(translateT("Delete module {name} and all its lessons?", lang).replace("{name}", m.title))) return;
    await deleteWithProgressGuard(`/api/modules/${m.id}`, isAdmin, onChange, lang);
  }

  const sortedLessons = [...m.lessons].sort((a, b) => a.order - b.order);

  async function moveLesson(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= sortedLessons.length) return;
    const a = sortedLessons[index];
    const b = sortedLessons[target];
    // Swap their `order` values — the API already supports patching just
    // `order` (see app/api/lessons/[id]/route.ts PATCH).
    await Promise.all([
      fetch(`/api/lessons/${a.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ order: b.order }),
      }),
      fetch(`/api/lessons/${b.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ order: a.order }),
      }),
    ]);
    onChange();
  }

  return (
    <div className="lux-page rounded-xl2 border border-deep/10 bg-white p-6 shadow-card">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-display text-lg font-semibold text-deep">
          {m.order}. {m.title}
        </h2>
        <button
          onClick={deleteModule}
          className="focus-ring rounded-full border border-red-300 px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50"
        >
          Delete Module
        </button>
      </div>

      <div className="mt-4 space-y-3">
        {sortedLessons.map((l, i) => (
          <LessonRow
            key={l.id}
            lesson={l}
            onChange={onChange}
            autoExpand={l.id === autoExpandId}
            onMoveUp={i > 0 ? () => moveLesson(i, -1) : undefined}
            onMoveDown={i < sortedLessons.length - 1 ? () => moveLesson(i, 1) : undefined}
            isAdmin={isAdmin}
          />
        ))}
        {m.lessons.length === 0 && (
          <p className="text-sm text-ink/45"><T k="No lessons in this module yet." /></p>
        )}
      </div>

      {addingLesson ? (
        <AddLessonForm
          moduleId={m.id}
          onDone={(lessonId) => {
            setAddingLesson(false);
            if (lessonId) setAutoExpandId(lessonId);
            onChange();
          }}
          onCancel={() => setAddingLesson(false)}
        />
      ) : (
        <button
          onClick={() => setAddingLesson(true)}
          className="focus-ring mt-4 rounded-full border border-emerald px-4 py-2 text-xs font-semibold text-emerald hover:bg-emerald/10"
        >
          + Add Lesson
        </button>
      )}
    </div>
  );
}

function LessonRow({
  lesson: l,
  onChange,
  autoExpand,
  onMoveUp,
  onMoveDown,
  isAdmin,
}: {
  lesson: Lesson;
  onChange: () => void;
  autoExpand?: boolean;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
  isAdmin: boolean;
}) {
  const { lang } = useLanguage();
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    if (autoExpand) setExpanded(true);
  }, [autoExpand]);

  const [uploading, setUploading] = useState(false);
  const [uploadingAudio, setUploadingAudio] = useState(false);
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  async function deleteLesson() {
    if (!confirm(translateT("Delete lesson {name}?", lang).replace("{name}", l.title))) return;
    await deleteWithProgressGuard(`/api/lessons/${l.id}`, isAdmin, onChange, lang);
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setUploadError(null);

    try {
      const { fileName, fileUrl } = await uploadFileToStorage(file);
      await fetch(`/api/lessons/${l.id}/attachments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fileName, fileUrl }),
      });
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploading(false);
      e.target.value = "";
      onChange();
    }
  }

  async function handleAudioUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingAudio(true);
    setUploadError(null);

    try {
      const { fileUrl } = await uploadFileToStorage(file);
      await fetch(`/api/lessons/${l.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ audioUrl: fileUrl }),
      });
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Audio upload failed.");
    } finally {
      setUploadingAudio(false);
      e.target.value = "";
      onChange();
    }
  }

  async function removeAudio() {
    await fetch(`/api/lessons/${l.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ audioUrl: null }),
    });
    onChange();
  }

  async function handleVideoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingVideo(true);
    setUploadError(null);

    try {
      const { fileUrl } = await uploadFileToStorage(file);
      await fetch(`/api/lessons/${l.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ videoUrl: fileUrl }),
      });
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Video upload failed.");
    } finally {
      setUploadingVideo(false);
      e.target.value = "";
      onChange();
    }
  }

  async function removeVideo() {
    await fetch(`/api/lessons/${l.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ videoUrl: null }),
    });
    onChange();
  }

  async function removeAttachment(attId: string) {
    await fetch(`/api/attachments/${attId}`, { method: "DELETE" });
    onChange();
  }

  return (
    <div className="lux-page rounded-lg border border-deep/10 bg-cream/40 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          onClick={() => setExpanded(!expanded)}
          className="focus-ring flex items-center gap-2 text-left text-sm font-medium text-deep"
        >
          <span className="text-ink/40">{expanded ? "▾" : "▸"}</span>
          {l.order}. {l.title}
        </button>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-0.5">
            <button
              onClick={onMoveUp}
              disabled={!onMoveUp}
              title={translateT("Move earlier", lang)}
              className="focus-ring rounded-full border border-deep/15 px-2 py-1 text-xs text-deep hover:border-gold disabled:cursor-not-allowed disabled:opacity-30"
            >
              ↑
            </button>
            <button
              onClick={onMoveDown}
              disabled={!onMoveDown}
              title={translateT("Move later", lang)}
              className="focus-ring rounded-full border border-deep/15 px-2 py-1 text-xs text-deep hover:border-gold disabled:cursor-not-allowed disabled:opacity-30"
            >
              ↓
            </button>
          </div>
          {l.videoUrl && <Badge tone="emerald">Video</Badge>}
          {l.audioUrl && <Badge tone="emerald">🎙️ Audio</Badge>}
          {l.attachments.length > 0 && <Badge tone="gold">{l.attachments.length} file{l.attachments.length > 1 ? "s" : ""}</Badge>}
          {l.quiz ? (
            <Link
              href={`/teacher/lessons/${l.id}/quiz`}
              className="focus-ring rounded-full border border-emerald px-3 py-1 text-xs font-semibold text-emerald hover:bg-emerald/10"
            >
              Edit Quiz
            </Link>
          ) : (
            <Link
              href={`/teacher/lessons/${l.id}/quiz`}
              className="focus-ring rounded-full border border-deep/15 px-3 py-1 text-xs font-semibold text-deep hover:border-gold"
            >
              + Add Quiz
            </Link>
          )}
          <button
            onClick={deleteLesson}
            className="focus-ring rounded-full border border-red-300 px-3 py-1 text-xs font-semibold text-red-600 hover:bg-red-50"
          >
            Delete
          </button>
        </div>
      </div>

      {expanded && (
        <div className="mt-4 space-y-4 border-t border-deep/10 pt-4">
          {l.content && <p className="text-sm text-ink/70">{l.content}</p>}

          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-deep">
              🎬 Lesson Video
            </p>
            {l.videoUrl ? (
              <div className="flex items-center gap-3">
                <video src={l.videoUrl} controls className="h-24 rounded-lg" preload="metadata" />
                <button
                  onClick={removeVideo}
                  className="focus-ring shrink-0 text-xs font-semibold text-red-500 hover:text-red-700"
                >
                  Remove
                </button>
              </div>
            ) : (
              <label className="focus-ring inline-flex cursor-pointer items-center gap-2 rounded-full border border-deep/15 px-3 py-1.5 text-xs font-semibold text-deep hover:border-gold">
                {uploadingVideo ? <T k="Uploading..." /> : <>＋ <T k="Upload video file" /></>}
                <input
                  type="file"
                  accept="video/mp4,video/webm"
                  className="hidden"
                  disabled={uploadingVideo}
                  onChange={handleVideoUpload}
                />
              </label>
            )}
          </div>

          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-deep">
              🎙️ Lesson Audio (recitation / lecture recording)
            </p>
            {l.audioUrl ? (
              <div className="flex items-center gap-3">
                <audio src={l.audioUrl} controls className="h-9 flex-1" preload="metadata" />
                <button
                  onClick={removeAudio}
                  className="focus-ring shrink-0 text-xs font-semibold text-red-500 hover:text-red-700"
                >
                  Remove
                </button>
              </div>
            ) : (
              <label className="focus-ring inline-flex cursor-pointer items-center gap-2 rounded-full border border-deep/15 px-3 py-1.5 text-xs font-semibold text-deep hover:border-gold">
                {uploadingAudio ? <T k="Uploading..." /> : <>＋ <T k="Upload audio recording" /></>}
                <input
                  type="file"
                  accept="audio/*"
                  className="hidden"
                  disabled={uploadingAudio}
                  onChange={handleAudioUpload}
                />
              </label>
            )}
          </div>

          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-deep">
              PDF & Image Attachments
            </p>
            <ul className="space-y-2">
              {l.attachments.map((a) => (
                <li key={a.id} className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <AttachmentViewer fileName={a.fileName} fileUrl={a.fileUrl} />
                  </div>
                  <button
                    onClick={() => removeAttachment(a.id)}
                    className="focus-ring shrink-0 text-xs text-red-500 hover:text-red-700"
                  >
                    Remove
                  </button>
                </li>
              ))}
              {l.attachments.length === 0 && (
                <li className="text-xs text-ink/45"><T k="No PDFs or images attached yet." /></li>
              )}
            </ul>

            <label className="focus-ring mt-3 inline-block cursor-pointer rounded-full border border-deep/15 px-4 py-2 text-xs font-semibold text-deep hover:border-emerald hover:text-emerald">
              {uploading ? <T k="Uploading..." /> : <T k="Upload PDF or Image" />}
              <input
                type="file"
                accept="application/pdf,image/png,image/jpeg,image/webp,image/svg+xml"
                className="hidden"
                onChange={handleFileUpload}
                disabled={uploading}
              />
            </label>
            {uploadError && <p className="mt-2 text-xs text-red-600"><T k={uploadError} /></p>}
          </div>

          <LessonBlockEditor lessonId={l.id} />
        </div>
      )}
    </div>
  );
}

function AddModuleForm({ courseId, onAdded }: { courseId: string; onAdded: () => void }) {
  const { lang } = useLanguage();
  const [title, setTitle] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/courses/" + courseId + "/modules", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Could not save module.");
      setTitle("");
      onAdded();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not connect to server.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="mt-6 flex gap-3">
      <input
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder={translateT("New module title, e.g. Fasting", lang)}
        className="focus-ring flex-1 rounded-lg border border-deep/15 bg-white px-3 py-2.5 text-sm"
      />
      <button
        type="submit"
        disabled={submitting}
        className="focus-ring rounded-full bg-gold px-5 py-2.5 text-sm font-semibold text-deep hover:bg-goldLight disabled:opacity-60"
      >
        + Add Module
      </button>
      {error && <p role="alert" className="text-xs text-red-700"><T k={error} /></p>}
    </form>
  );
}

function AddLessonForm({
  moduleId,
  onDone,
  onCancel,
}: {
  moduleId: string;
  onDone: (lessonId?: string) => void;
  onCancel: () => void;
}) {
  const { lang } = useLanguage();
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [videoUrl, setVideoUrl] = useState("");
  const [audioUrl, setAudioUrl] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [uploadingAudio, setUploadingAudio] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  async function handleVideoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingVideo(true);
    setUploadError(null);
    try {
      const { fileUrl } = await uploadFileToStorage(file);
      setVideoUrl(fileUrl);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Video upload failed.");
    } finally {
      setUploadingVideo(false);
      e.target.value = "";
    }
  }

  async function handleAudioUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingAudio(true);
    setUploadError(null);
    try {
      const { fileUrl } = await uploadFileToStorage(file);
      setAudioUrl(fileUrl);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Audio upload failed.");
    } finally {
      setUploadingAudio(false);
      e.target.value = "";
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const res = await fetch("/api/modules/" + moduleId + "/lessons", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, content, videoUrl, audioUrl }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.lesson?.id) throw new Error(data.error || "Could not save lesson.");
      onDone(data.lesson.id);
    } catch (reason) {
      setSubmitError(reason instanceof Error ? reason.message : "Could not connect to server.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="mt-4 space-y-3 rounded-lg border border-emerald/30 bg-emerald/5 p-4">
      <input
        required
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder={translateT("Lesson title", lang)}
        className="focus-ring w-full rounded-lg border border-deep/15 bg-white px-3 py-2 text-sm"
      />
      <textarea
        dir="auto"
        value={content}
        onChange={(e) => setContent(e.target.value)}
        placeholder={translateT("Lesson notes / content (optional)", lang)}
        rows={2}
        className="focus-ring w-full rounded-lg border border-deep/15 bg-white px-3 py-2 text-sm"
      />
      <div>
        {videoUrl ? (
          <div className="flex items-center gap-3">
            <video src={videoUrl} controls className="h-20 rounded-lg" preload="metadata" />
            <button
              type="button"
              onClick={() => setVideoUrl("")}
              className="focus-ring shrink-0 text-xs font-semibold text-red-500 hover:text-red-700"
            >
              Remove
            </button>
          </div>
        ) : (
          <div className="space-y-2">
            <label className="focus-ring inline-flex cursor-pointer items-center gap-2 rounded-full border border-deep/15 bg-white px-3 py-1.5 text-xs font-semibold text-deep hover:border-gold">
              {uploadingVideo ? "Uploading…" : "＋ Upload video file"}
              <input
                type="file"
                accept="video/mp4,video/webm"
                className="hidden"
                disabled={uploadingVideo}
                onChange={handleVideoUpload}
              />
            </label>
            <input
              value={videoUrl}
              onChange={(e) => setVideoUrl(e.target.value)}
              placeholder={translateT("…or paste a hosted video link instead", lang)}
              className="focus-ring w-full rounded-lg border border-deep/15 bg-white px-3 py-2 text-sm"
            />
            {uploadError && <p role="alert" className="text-xs text-red-600"><T k={uploadError} /></p>}
      {submitError && <p role="alert" className="text-xs text-red-700"><T k={submitError} /></p>}
          </div>
        )}
      </div>
      <div>
        {audioUrl ? (
          <div className="flex items-center gap-3">
            <audio src={audioUrl} controls className="h-9 flex-1" preload="metadata" />
            <button
              type="button"
              onClick={() => setAudioUrl("")}
              className="focus-ring shrink-0 text-xs font-semibold text-red-500 hover:text-red-700"
            >
              Remove
            </button>
          </div>
        ) : (
          <label className="focus-ring inline-flex cursor-pointer items-center gap-2 rounded-full border border-deep/15 bg-white px-3 py-1.5 text-xs font-semibold text-deep hover:border-gold">
            {uploadingAudio ? "Uploading…" : "＋ Upload audio recording"}
            <input
              type="file"
              accept="audio/*"
              className="hidden"
              disabled={uploadingAudio}
              onChange={handleAudioUpload}
            />
          </label>
        )}
      </div>
      <p className="text-xs text-ink/45">
        <T k="PDF and image attachments can be added right after you save the lesson below." />
      </p>
      <div className="flex gap-2">
        <button
          type="submit"
          disabled={submitting}
          className="focus-ring rounded-full bg-emerald px-4 py-2 text-xs font-semibold text-cream hover:bg-emeraldLight disabled:opacity-60"
        >
          {submitting ? "Saving…" : "Save Lesson"}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="focus-ring rounded-full border border-deep/15 px-4 py-2 text-xs font-semibold text-deep"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
