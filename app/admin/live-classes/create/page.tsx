"use client";
import T, { translateT } from "@/components/dashboard/T";
import { useLanguage } from "@/contexts/LanguageContext";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
export const dynamic = "force-dynamic";

type Teacher = { id: string; name: string; email: string };
type Course = { id: string; title: string; teacher: { id: string; name: string } };

export default function CreateLiveClassPage() {
  const { lang } = useLanguage();
  const router = useRouter();

  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [meetingUrl, setMeetingUrl] = useState("");
  const [platform, setPlatform] = useState("ZOOM");
  const [teacherId, setTeacherId] = useState("");
  const [courseId, setCourseId] = useState("");
  const [scheduledAt, setScheduledAt] = useState("");
  const [duration, setDuration] = useState(60);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const [tRes, cRes] = await Promise.all([
        fetch("/api/admin/teachers").then((r) => r.json()),
        fetch("/api/admin/courses").then((r) => r.json()),
      ]);
      const t = tRes.teachers ?? [];
      const c = cRes.courses ?? [];
      setTeachers(t);
      setCourses(c);
      if (t.length > 0) setTeacherId(t[0].id);
    })();
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!title.trim() || !meetingUrl.trim() || !scheduledAt || !teacherId) {
      setError("Title, meeting link, date/time, and teacher are all required.");
      return;
    }

    setSubmitting(true);
    const res = await fetch("/api/live-classes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title,
        description: description || undefined,
        meetingUrl,
        platform,
        teacherId,
        courseId: courseId || undefined,
        scheduledAt,
        duration,
      }),
    });

    const data = await res.json().catch(() => ({}));
    setSubmitting(false);

    if (!res.ok) {
      setError(data.error || "Could not create the live class.");
      return;
    }

    router.push("/admin/live-classes");
  }

  return (
    <div className="lux-page max-w-2xl">
      <p className="text-xs font-semibold uppercase tracking-wide text-gold">
        Live Class Management
      </p>
      <h1 className="mt-1 font-display text-3xl font-semibold text-deep"><T k="Create Live Class" /></h1>

      <form onSubmit={handleSubmit} className="mt-6 space-y-5 rounded-xl2 border border-deep/10 bg-white p-6 shadow-card">
        {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

        <div>
          <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-deep">
            Title
          </label>
          <input
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={translateT("e.g. Tafseer Live — Surah Al-Baqarah", lang)}
            className="focus-ring w-full rounded-lg border border-deep/15 px-3 py-2.5 text-sm"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-deep">
            Description (optional)
          </label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={2}
            className="focus-ring w-full rounded-lg border border-deep/15 px-3 py-2.5 text-sm"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-deep">
              Meeting Link
            </label>
            <input
              required
              type="url"
              value={meetingUrl}
              onChange={(e) => setMeetingUrl(e.target.value)}
              placeholder="https://zoom.us/j/..."
              className="focus-ring w-full rounded-lg border border-deep/15 px-3 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-deep">
              Platform
            </label>
            <select
              value={platform}
              onChange={(e) => setPlatform(e.target.value)}
              className="focus-ring w-full rounded-lg border border-deep/15 px-3 py-2.5 text-sm"
            >
              <option value="ZOOM">Zoom</option>
              <option value="GOOGLE_MEET">Google Meet</option>
              <option value="YOUTUBE">YouTube Live</option>
              <option value="OTHER">Other</option>
            </select>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-deep">
              Date &amp; Time
            </label>
            <input
              required
              type="datetime-local"
              value={scheduledAt}
              onChange={(e) => setScheduledAt(e.target.value)}
              className="focus-ring w-full rounded-lg border border-deep/15 px-3 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-deep">
              Duration (minutes)
            </label>
            <input
              required
              type="number"
              min={15}
              value={duration}
              onChange={(e) => setDuration(Number(e.target.value))}
              className="focus-ring w-full rounded-lg border border-deep/15 px-3 py-2.5 text-sm"
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-deep">
              Teacher
            </label>
            <select
              required
              value={teacherId}
              onChange={(e) => setTeacherId(e.target.value)}
              className="focus-ring w-full rounded-lg border border-deep/15 px-3 py-2.5 text-sm"
            >
              <option value="">Select teacher…</option>
              {teachers.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-deep">
              Linked Course (optional)
            </label>
            <select
              value={courseId}
              onChange={(e) => setCourseId(e.target.value)}
              className="focus-ring w-full rounded-lg border border-deep/15 px-3 py-2.5 text-sm"
            >
              <option value="">General (no specific course)</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex items-center gap-3 border-t border-deep/10 pt-5">
          <button
            type="submit"
            disabled={submitting}
            className="focus-ring rounded-full bg-gold px-6 py-3 text-sm font-semibold text-deep hover:bg-goldLight disabled:opacity-60"
          >
            {submitting ? "Creating…" : "Create Live Class"}
          </button>
        </div>
      </form>
    </div>
  );
}
