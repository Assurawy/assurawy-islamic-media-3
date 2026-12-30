"use client";
import T from "@/components/dashboard/T";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Badge } from "@/components/dashboard/UI";
export const dynamic = 'force-dynamic';
type Course = {
  id: string;
  title: string;
  level: string;
  published: boolean;
  _count: { enrollments: number; modules: number };
};

export default function TeacherCoursesPage() {
  const [courses, setCourses] = useState<Course[] | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function load() {
    const res = await fetch("/api/teacher/courses");
    const data = await res.json();
    setCourses(data.courses ?? []);
  }

  useEffect(() => {
    load();
  }, []);

  async function togglePublish(course: Course) {
    setBusyId(course.id);
    await fetch(`/api/courses/${course.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ published: !course.published }),
    });
    await load();
    setBusyId(null);
  }

  return (
    <div className="lux-page">
      <div className="relative overflow-hidden rounded-3xl border border-gold/20 bg-gradient-to-br from-deep via-deep to-emerald p-6 text-cream shadow-xl shadow-deep/10 sm:p-8">
        <div className="pointer-events-none absolute -right-12 -top-16 h-48 w-48 rounded-full border border-gold/15" />
        <div className="pointer-events-none absolute -right-4 -top-8 h-32 w-32 rounded-full border border-gold/10" />
        <div className="relative flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[.2em] text-gold">Teacher workspace</p>
          <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-white sm:text-4xl"><T k="My Courses" /></h1>
          <p className="mt-2 text-sm text-cream/70">Create, organise and track your learning programmes.</p>
        </div>
        <Link
          href="/teacher/courses/new"
          className="focus-ring inline-flex min-h-11 items-center rounded-xl bg-gold px-5 py-2.5 text-sm font-bold text-deep shadow-lg shadow-black/10 transition hover:-translate-y-0.5 hover:bg-goldLight"
        >
          + New Course
        </Link>
      </div>
      </div>

      <div className="mt-7 grid gap-5 sm:grid-cols-2">
        {courses?.map((c) => (
          <div key={c.id} className="group rounded-3xl border border-deep/10 bg-white p-5 shadow-card transition duration-200 hover:-translate-y-1 hover:border-gold/50 hover:shadow-xl sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <Badge tone="gold">{c.level}</Badge>
                <h2 className="mt-3 font-display text-xl font-semibold leading-snug text-deep">{c.title}</h2>
              </div>
              <Badge tone={c.published ? "emerald" : "neutral"}>
                {c.published ? "Published" : "Draft"}
              </Badge>
            </div>
            <p className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-deep/8 pt-4 text-xs text-ink/55">
              {c._count.modules} modules · {c._count.enrollments} students enrolled
            </p>
            <div className="mt-5 flex flex-wrap gap-2 border-t border-deep/8 pt-4">
              <Link
                href={`/teacher/courses/${c.id}`}
                className="focus-ring inline-flex min-h-10 items-center rounded-xl bg-deep px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald"
              >
                Manage Course
              </Link>
              <Link
                href={`/teacher/courses/${c.id}/analytics`}
                className="focus-ring inline-flex min-h-10 items-center rounded-xl border border-deep/15 px-4 py-2 text-xs font-semibold text-deep transition hover:border-emerald hover:bg-emerald/5 hover:text-emerald"
              >
                Analytics
              </Link>
              <button
                disabled={busyId === c.id}
                onClick={() => togglePublish(c)}
                className="focus-ring inline-flex min-h-10 items-center rounded-xl border border-gold/60 px-4 py-2 text-xs font-semibold text-deep transition hover:bg-gold/15 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {c.published ? "Unpublish" : "Publish"}
              </button>
            </div>
          </div>
        ))}
        {courses?.length === 0 && (
          <p className="col-span-full rounded-3xl border border-dashed border-gold/40 bg-white px-6 py-12 text-center text-sm text-ink/55 shadow-card">
            You haven't created a course yet.
          </p>
        )}
      </div>
    </div>
  );
}
