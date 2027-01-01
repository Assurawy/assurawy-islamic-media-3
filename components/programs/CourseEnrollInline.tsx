"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export default function CourseEnrollInline({
  programId,
  programCourseId,
  courseSlugOrId,
}: {
  programId: string;
  programCourseId: string;
  courseSlugOrId: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function start() {
    setBusy(true);
    setError("");
    const res = await fetch(`/api/programs/${programId}/courses/${programCourseId}/enroll`, { method: "POST" });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) {
      setError(data.error || "Could not start this course.");
      return;
    }
    router.push(`/courses/${courseSlugOrId}`);
  }

  return (
    <div className="mt-1">
      {error && <p className="text-xs text-red-600">{error}</p>}
      <button
        onClick={start}
        disabled={busy}
        className="focus-ring rounded-full bg-emerald px-3 py-1 text-[11px] font-semibold text-white hover:bg-emerald/90 disabled:opacity-60"
      >
        {busy ? "Starting…" : "Start"}
      </button>
    </div>
  );
}
