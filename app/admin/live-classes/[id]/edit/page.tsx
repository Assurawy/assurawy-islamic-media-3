"use client";
import T from "@/components/dashboard/T";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
export const dynamic = "force-dynamic";

type Teacher = { id: string; name: string; email: string };
type Course = { id: string; title: string };

export default function EditLiveClassPage() {
  const { id } = useParams<{ id: string }>();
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
  const [status, setStatus] = useState("UPCOMING");

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const [tRes, cRes, classRes] = await Promise.all([
        fetch("/api/admin/teachers").then((r) => r.json()),
        fetch("/api/admin/courses").then((r) => r.json()),
        fetch(`/api/live-classes/${id}`).then((r) => r.json()),
      ]);
      setTeachers(tRes.teachers ?? []);
      setCourses(cRes.courses ?? []);

      if (classRes && !classRes.error) {
        setTitle(classRes.title ?? "");
        setDescription(classRes.description ?? "");
        setMeetingUrl(classRes.meetingUrl ?? "");
        setPlatform(classRes.platform ?? "ZOOM");
        setTeacherId(classRes.teacherId ?? classRes.teacher?.id ?? "");
        setCourseId(classRes.courseId ?? "");
        setDuration(classRes.duration ?? 60);
        setStatus(classRes.status ?? "UPCOMING");
        if (classRes.scheduledAt) {
          // datetime-local input needs "YYYY-MM-DDTHH:mm" in local time
          const d = new Date(classRes.scheduledAt);
          const pad = (n: number) => String(n).padStart(2, "0");
          setScheduledAt(
            `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
              d.getHours()
            )}:${pad(d.getMinutes())}`
          );
        }
      } else {
        setError(classRes?.error || "Could not load this class.");
      }
      setLoading(false);
    })();
  }, [id]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!title.trim() || !meetingUrl.trim() || !scheduledAt || !teacherId) {
      setError("Title, meeting link, date/time, and teacher are all required.");
      return;
    }

    setSubmitting(true);
    const res = await fetch(`/api/live-classes/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title,
        description: description || undefined,
        meetingUrl,
        platform,
        teacherId,
        courseId: courseId || null,
        scheduledAt,
        duration,
        status,
      }),
    });

    const data = await res.json().catch(() => ({}));
    setSubmitting(false);

    if (!res.ok) {
      setError(data.error || "Could not update the live class.");
      return;
    }

    router.push("/admin/live-classes");
  }

  if (loading) {
    return <p className="text-sm text-ink/50">Loading…</p>;
  }

  return (
    <div className="lux-page max-w-2xl">
      <p className="text-xs font-semibold uppercase tracking-wide text-gold">
        Live Class Management
      </p>
      <h1 className="mt-1 font-display text-3xl font-semibold text-deep"><T k="Edit Live Class" /></h1>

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

        <div>
          <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-deep">
            Status
          </label>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="focus-ring w-full rounded-lg border border-deep/15 px-3 py-2.5 text-sm"
          >
            <option value="UPCOMING">Upcoming</option>
            <option value="LIVE">Live now</option>
            <option value="ENDED">Ended</option>
            <option value="CANCELLED">Cancelled</option>
          </select>
        </div>

        <div className="flex items-center gap-3 border-t border-deep/10 pt-5">
          <button
            type="submit"
            disabled={submitting}
            className="focus-ring rounded-full bg-gold px-6 py-3 text-sm font-semibold text-deep hover:bg-goldLight disabled:opacity-60"
          >
            {submitting ? "Saving…" : "Save Changes"}
          </button>
        </div>
      </form>
    </div>
  );
}
