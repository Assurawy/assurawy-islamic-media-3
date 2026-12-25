"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BookOpen, Users, Layers } from "lucide-react";
import { StatCard, SectionHeader, HeroCard } from "@/components/dashboard/UI";
export const dynamic = 'force-dynamic';
type Course = {
  id: string;
  title: string;
  published: boolean;
  _count: { enrollments: number; modules: number };
};

export default function TeacherOverviewPage() {
  const [courses, setCourses] = useState<Course[] | null>(null);

  useEffect(() => {
    fetch("/api/teacher/courses")
      .then((r) => r.json())
      .then((d) => setCourses(d.courses ?? []));
  }, []);

  const totalStudents = courses?.reduce((s, c) => s + c._count.enrollments, 0) ?? 0;
  const published = courses?.filter((c) => c.published).length ?? 0;

  return (
    <div className="lux-page space-y-7 sm:space-y-9">
      <HeroCard eyebrow="Teacher" greeting="Your Teaching Overview">
        <p className="text-sm text-cream/80">
          Manage your courses, track enrollment, and review student progress.
        </p>
      </HeroCard>

      {!courses ? (
        <div className="mt-7 grid gap-4 sm:grid-cols-3"><div className="h-28 animate-pulse rounded-2xl bg-white/70" /><div className="h-28 animate-pulse rounded-2xl bg-white/70" /><div className="h-28 animate-pulse rounded-2xl bg-white/70" /></div>
      ) : (
        <div className="mt-7 grid gap-4 sm:grid-cols-3">
          <StatCard
            label="Your Courses"
            value={courses.length}
            hint={`${published} published`}
            icon={<BookOpen className="h-4 w-4" />}
          />
          <StatCard label="Total Students" value={totalStudents} icon={<Users className="h-4 w-4" />} />
          <StatCard
            label="Modules Authored"
            value={courses.reduce((s, c) => s + c._count.modules, 0)}
            icon={<Layers className="h-4 w-4" />}
          />
        </div>
      )}

      <div className="mt-9 flex flex-wrap items-end justify-between gap-3 border-b border-deep/10 pb-4">
        <SectionHeader title="Your Courses" />
        <Link
          href="/teacher/courses/new"
          className="focus-ring inline-flex min-h-11 items-center justify-center rounded-xl bg-deep px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald"
        >
          + New Course
        </Link>
      </div>

      <div className="mt-5 grid gap-3 lg:grid-cols-2">
        {courses?.map((c) => (
          <Link
            key={c.id}
            href={`/teacher/courses/${c.id}`}
            className="focus-ring group flex min-h-24 flex-wrap items-center justify-between gap-3 rounded-2xl border border-deep/10 bg-white p-5 shadow-card transition duration-200 hover:-translate-y-0.5 hover:border-gold/50 hover:shadow-xl"
          >
            <div>
              <p className="font-display text-lg font-semibold text-deep transition-colors group-hover:text-emerald">{c.title}</p>
              <p className="text-xs text-ink/50">
                {c._count.modules} modules · {c._count.enrollments} students
              </p>
            </div>
            <span
              className={`rounded-full px-3 py-1 text-xs font-semibold ${
                c.published ? "bg-emerald/10 text-emerald" : "bg-sand text-ink/60"
              }`}
            >
              {c.published ? "Published" : "Draft"}
            </span>
          </Link>
        ))}
        {courses?.length === 0 && (
          <p className="rounded-xl2 border border-dashed border-deep/15 bg-white p-8 text-center text-sm text-ink/50">
            You haven't created a course yet.
          </p>
        )}
      </div>
    </div>
  );
}
