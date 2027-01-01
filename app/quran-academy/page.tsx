"use client";
import T from "@/components/dashboard/T";

import Link from "next/link";
import { useEffect, useState } from "react";
import QuranLearningPanel from "@/components/quran/QuranLearningPanel";
export const dynamic = 'force-dynamic';

type Course = {
  id: string;
  slug: string;
  title: string;
  description: string;
  level: string;
  instructor: string;
  moduleCount: number;
};

type SiteStats = { students: number; teachers: number; completionRate: number };

export default function QuranAcademyPage() {
  const [courses, setCourses] = useState<Course[]>([]);
  const [stats, setStats] = useState<SiteStats | null>(null);
  const [selectedLevel, setSelectedLevel] = useState("All");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;

    async function loadAcademy() {
      setLoading(true);
      setError(null);
      try {
        const [coursesResponse, statsResponse] = await Promise.all([
          fetch("/api/courses", { cache: "no-store" }),
          fetch("/api/site-stats", { cache: "no-store" }),
        ]);

        if (!coursesResponse.ok) {
          throw new Error("The course catalogue is temporarily unavailable.");
        }

        const courseData = await coursesResponse.json();
        const statsData = statsResponse.ok ? await statsResponse.json() : null;

        if (active) {
          setCourses(Array.isArray(courseData.courses) ? courseData.courses : []);
          setStats(statsData);
        }
      } catch (reason) {
        if (active) {
          setError(reason instanceof Error ? reason.message : "Unable to load the academy catalogue.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadAcademy();
    return () => { active = false; };
  }, [reloadKey]);

  const levels = ["All", ...Array.from(new Set(courses.map((c) => c.level)))];

  const filteredCourses =
    selectedLevel === "All" ? courses : courses.filter((c) => c.level === selectedLevel);

  return (
    <div className="min-h-screen bg-[#FAF7F0] text-[#114B36]">
      {/* 1. HERO SECTION */}
      <section className="relative overflow-hidden bg-[#114B36] py-20 text-white">
        {/* Background Decorative Pattern Overlay */}
        <div className="absolute inset-0 opacity-[0.04] bg-[radial-gradient(#C59B3B_1px,transparent_1px)] [background-size:16px_16px]" />

        <div className="lux-page relative mx-auto max-w-6xl px-4 text-center">
          <p className="font-display text-2xl text-[#C59B3B] font-bold tracking-widest">
            بسم الله الرحمن الرحيم
          </p>
          <div className="flex justify-center items-center gap-3 my-3">
            <div className="h-[1px] w-12 bg-[#C59B3B]" />
            <div className="w-10 h-10 rounded-full bg-[#114B36] border-2 border-[#C59B3B] flex items-center justify-center text-[#C59B3B] font-bold text-lg shadow-md">
              ☪
            </div>
            <div className="h-[1px] w-12 bg-[#C59B3B]" />
          </div>

          <h1 className="font-display text-4xl font-bold tracking-tight sm:text-5xl lg:text-6xl text-white">
            <T k="Qur'an Academy & Classical Sciences" />
          </h1>
          <p className="lux-page mx-auto mt-4 max-w-2xl text-sm sm:text-base text-slate-300 font-light leading-relaxed">
            <T k={"Nurturing hearts through authentic Qur'anic recitation, sound Tajweed, and deep understanding guided by certified scholars."} />
          </p>

          <div className="mt-8 flex flex-wrap justify-center gap-4">
            <Link
              href="#courses"
              className="rounded-xl bg-gradient-to-r from-[#E7C98D] via-[#C59B3B] to-[#8F7137] px-7 py-3 text-sm font-semibold text-[#114B36] shadow-lg transition hover:brightness-110 active:scale-95"
            >
              <T k={"Explore Courses"} />
            </Link>
            <Link
              href="/register"
              className="rounded-xl border border-[#C59B3B]/50 bg-white/5 px-7 py-3 text-sm font-semibold text-white backdrop-blur-sm transition hover:bg-white/10"
            >
              <T k={"Enroll Now"} />
            </Link>
          </div>

          <div className="mt-4 flex flex-wrap justify-center gap-4 text-sm">
            <Link href="/quran-academy/memorization" className="text-[#E7C98D] hover:underline">
              Track Memorization →
            </Link>
            <Link href="/quran-academy/recitation" className="text-[#E7C98D] hover:underline">
              Submit Recitation →
            </Link>
            <Link href="/quran-academy/mushaf" className="text-[#E7C98D] hover:underline">
              Open Mushaf Reader →
            </Link>
            <Link href="/quran-academy/progress" className="text-[#E7C98D] hover:underline">
              View Juz Progress →
            </Link>
            <Link href="/quran-academy/tajweed" className="text-[#E7C98D] hover:underline">
              My Tajweed Assessments →
            </Link>
          </div>
        </div>
      </section>

      <div className="lux-page mx-auto max-w-6xl px-4 pt-8">
        <QuranLearningPanel />
      </div>

      {/* 2. ACADEMY STATS */}
      <section className="border-b border-[#C59B3B]/20 bg-white py-8 shadow-sm">
        <div className="lux-page mx-auto max-w-6xl px-4">
          <div className="grid grid-cols-2 gap-6 text-center md:grid-cols-4">
            <div className="border-r border-[#C59B3B]/20 last:border-none">
              <p className="font-display text-3xl font-bold text-[#114B36]">
                {stats ? `${stats.students}+` : "…"}
              </p>
              <p className="mt-1 text-xs uppercase tracking-wider text-slate-500 font-medium"><T k={"Active Students"} /></p>
            </div>
            <div className="border-r border-[#C59B3B]/20 last:border-none">
              <p className="font-display text-3xl font-bold text-[#114B36]">
                {stats ? `${stats.teachers}+` : "…"}
              </p>
              <p className="mt-1 text-xs uppercase tracking-wider text-slate-500 font-medium"><T k={"Certified Huffaz & Scholars"} /></p>
            </div>
            <div className="border-r border-[#C59B3B]/20 last:border-none">
              <p className="font-display text-3xl font-bold text-[#114B36]">
                {stats ? `${stats.completionRate}%` : "…"}
              </p>
              <p className="mt-1 text-xs uppercase tracking-wider text-slate-500 font-medium"><T k={"Completion Rate"} /></p>
            </div>
            <div>
              <p className="font-display text-3xl font-bold text-[#114B36]"><T k={"Authentic"} /></p>
              <p className="mt-1 text-xs uppercase tracking-wider text-slate-500 font-medium"><T k={"Ijazah Certification"} /></p>
            </div>
          </div>
        </div>
      </section>

      {/* 3. COURSES SECTION */}
      <section id="courses" className="lux-page mx-auto max-w-6xl px-4 py-16">
        <div className="text-center">
          <p className="text-xs font-bold uppercase tracking-widest text-[#C59B3B]">
            Academic Programs
          </p>
          <h2 className="mt-1 font-display text-3xl font-bold text-[#114B36]">
            Featured Qur'an Courses
          </h2>
          <p className="mt-2 text-xs sm:text-sm text-slate-600">
            Select a program tailored to your learning pace and goals.
          </p>
        </div>

        {/* Category Filters */}
        <div className="mt-8 flex flex-wrap items-center justify-center gap-2">
          {levels.map((lvl) => (
            <button
              key={lvl}
              onClick={() => setSelectedLevel(lvl)}
              className={`rounded-full px-5 py-2 text-xs font-semibold transition ${
                selectedLevel === lvl
                  ? "bg-[#114B36] text-[#C59B3B] shadow-md border border-[#C59B3B]"
                  : "bg-white text-slate-700 border border-slate-200 hover:bg-slate-100"
              }`}
            >
              {lvl}
            </button>
          ))}
        </div>

        {/* Course Cards Grid */}
        {error && (
          <div role="alert" className="lux-page mx-auto mt-8 flex max-w-2xl flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-800">
            <span>{error}</span>
            <button type="button" onClick={() => setReloadKey((value) => value + 1)} className="rounded-lg px-3 py-2 font-semibold underline underline-offset-2">
              Try again
            </button>
          </div>
        )}
        <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-2">
          {loading ? (
            [0, 1, 2, 3].map((item) => (
              <div key={item} aria-hidden="true" className="premium-card space-y-4 rounded-2xl p-6">
                <div className="luxury-skeleton h-6 w-24 rounded-full" />
                <div className="luxury-skeleton h-7 w-3/4 rounded" />
                <div className="luxury-skeleton h-4 w-1/3 rounded" />
                <div className="luxury-skeleton h-16 w-full rounded" />
                <div className="luxury-skeleton h-4 w-28 rounded" />
              </div>
            ))
          ) : filteredCourses.map((course) => (
            <div
              key={course.id}
              className="premium-card relative flex flex-col justify-between rounded-2xl border border-[#E7E5E0] bg-white p-6 shadow-[0_4px_20px_-4px_rgba(17,75,54,0.08)] transition duration-200 hover:-translate-y-1 hover:border-[#C59B3B]/60 hover:shadow-[0_16px_36px_-18px_rgba(17,75,54,0.24)]"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="rounded-full bg-[#114B36]/5 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#C59B3B]">
                    {course.level}
                  </span>
                  <span className="text-xs font-semibold text-slate-500">
                    {course.moduleCount} module{course.moduleCount === 1 ? "" : "s"}
                  </span>
                </div>

                <h3 className="mt-4 font-display text-xl font-bold text-[#114B36]">
                  {course.title}
                </h3>
                <p className="mt-1 text-sm text-[#C59B3B] font-semibold">
                  {course.instructor}
                </p>

                <p className="mt-3 text-xs leading-relaxed text-slate-600">
                  {course.description}
                </p>
              </div>

              <div className="mt-6 border-t border-slate-100 pt-4 flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">
                  Level: <strong className="text-[#114B36]">{course.level}</strong>
                </span>
                <Link
                  href={`/courses/${course.id}`}
                  className="inline-flex items-center gap-1 text-xs font-bold text-[#114B36] hover:text-[#C59B3B] transition"
                >
                  Enroll Course →
                </Link>
              </div>
            </div>
          ))}
          {!loading && !error && filteredCourses.length === 0 && (
            <div className="premium-card col-span-2 rounded-2xl px-6 py-12 text-center">
              <p className="font-display text-lg font-semibold text-[#114B36]"><T k={"No courses in this category yet"} /></p>
              <p className="mt-2 text-sm text-slate-500"><T k={"Choose another level or check back soon for new learning opportunities."} /></p>
            </div>
          )}
        </div>
      </section>

      {/* 4. WHY CHOOSE US */}
      <section className="bg-white py-16 border-t border-[#C59B3B]/20">
        <div className="lux-page mx-auto max-w-6xl px-4">
          <div className="text-center">
            <h2 className="font-display text-3xl font-bold text-[#114B36]">
              Why Learn With Our Academy?
            </h2>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-8 md:grid-cols-3">
            <div className="rounded-xl border border-slate-100 bg-[#FAF7F0] p-6 text-center shadow-sm">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#114B36] text-[#C59B3B] text-xl font-bold">
                📜
              </div>
              <h3 className="mt-4 font-display text-lg font-bold text-[#114B36]"><T k={"Verified Ijazah Certificates"} /></h3>
              <p className="mt-2 text-xs text-slate-600 leading-relaxed">
                Receive verifiable official certificates upon successful completion of exams and recitation evaluations.
              </p>
            </div>

            <div className="rounded-xl border border-slate-100 bg-[#FAF7F0] p-6 text-center shadow-sm">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#114B36] text-[#C59B3B] text-xl font-bold">
                👥
              </div>
              <h3 className="mt-4 font-display text-lg font-bold text-[#114B36]"><T k={"One-on-One Guidance"} /></h3>
              <p className="mt-2 text-xs text-slate-600 leading-relaxed">
                Direct interaction and live feedback from qualified male and female teachers.
              </p>
            </div>

            <div className="rounded-xl border border-slate-100 bg-[#FAF7F0] p-6 text-center shadow-sm">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#114B36] text-[#C59B3B] text-xl font-bold">
                📱
              </div>
              <h3 className="mt-4 font-display text-lg font-bold text-[#114B36]"><T k={"Flexible Online Portal"} /></h3>
              <p className="mt-2 text-xs text-slate-600 leading-relaxed">
                Access your schedule, course materials, recorded audio lectures, and track your progress anywhere.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 5. CALL TO ACTION FOOTER BANNER */}
      <section className="bg-[#114B36] py-14 text-center text-white relative overflow-hidden">
        <div className="lux-page relative mx-auto max-w-4xl px-4 space-y-4">
          <h2 className="font-display text-3xl font-bold text-white sm:text-4xl">
            Begin Your Qur'anic Journey Today
          </h2>
          <p className="text-xs sm:text-sm text-slate-300 max-w-xl mx-auto">
            "The best among you are those who learn the Qur'an and teach it." (Sahih Al-Bukhari)
          </p>
          <div className="pt-2">
            <Link
              href="/register"
              className="inline-block rounded-xl bg-gradient-to-r from-[#E7C98D] via-[#C59B3B] to-[#8F7137] px-8 py-3 text-sm font-bold text-[#114B36] shadow-lg transition hover:brightness-110 active:scale-95"
            >
              Start Free Registration
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}