"use client";
import T from "@/components/dashboard/T";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Users, GraduationCap, BookOpen, Award, BarChart3 } from "lucide-react";
import { StatCard, SectionHeader } from "@/components/dashboard/UI";
import HeroHeader from "./HeroHeader";
export const dynamic = 'force-dynamic';
type Stats = {
  students: number;
  teachers: number;
  courses: number;
  published: number;
  certificates: number;
};

const managementLinks = [
  {
    href: "/admin/courses",
    label: "Manage Courses",
    description: "Publish new Islamic courses, edit materials, or update curriculum.",
    icon: BookOpen,
  },
  {
    href: "/admin/programs",
    label: "Academic Programs",
    description: "Build Program → Level → Course structures and track student progression.",
    icon: GraduationCap,
  },
  {
    href: "/admin/teachers",
    label: "Manage Teachers",
    description: "Assign instructors, manage roles, and elevate student permissions.",
    icon: Users,
  },
  {
    href: "/admin/certificates",
    label: "Certificates",
    description: "Search, verify, issue, or revoke official Qur'an completion certificates.",
    icon: Award,
  },
  {
    href: "/admin/analytics",
    label: "Analytics",
    description: "View detailed stats, student enrollment growth, and platform performance.",
    icon: BarChart3,
  },
];

export default function AdminOverviewPage() {
  const [stats, setStats] = useState<Stats | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const [studentsRes, teachersRes, coursesRes, certsRes] = await Promise.all([
          fetch("/api/admin/students").then((r) => r.json()).catch(() => ({})),
          fetch("/api/admin/teachers").then((r) => r.json()).catch(() => ({})),
          fetch("/api/admin/courses").then((r) => r.json()).catch(() => ({})),
          fetch("/api/admin/certificates").then((r) => r.json()).catch(() => ({})),
        ]);
        const courses = coursesRes.courses ?? [];
        setStats({
          students: studentsRes.students?.length ?? 0,
          teachers: teachersRes.teachers?.length ?? 0,
          courses: courses.length,
          published: courses.filter((c: { published: boolean }) => c.published).length,
          certificates: certsRes.certificates?.length ?? 0,
        });
      } catch (err) {
        console.error("Error fetching admin stats:", err);
      }
    })();
  }, []);

  return (
    <div className="lux-page mx-auto max-w-7xl space-y-7 px-3 py-6 sm:space-y-9 sm:px-5 sm:py-8 lg:px-8">
      {/* 1. HERO HEADER */}
      <HeroHeader />

      {/* 2. ADMIN BANNER — deep/gold, matching the real Assurawy palette */}
      <div className="relative isolate overflow-hidden rounded-2xl border border-gold/25 bg-gradient-to-br from-[#0b241f] via-deep to-emerald p-6 text-cream shadow-card sm:rounded-3xl sm:p-9">
        <span className="inline-block rounded-full border border-gold/30 bg-gold/15 px-3 py-1 text-xs font-bold uppercase tracking-widest text-gold">
          Admin Portal
        </span>
        <h1 className="mt-3 font-display text-3xl font-semibold leading-tight text-cream sm:text-4xl"><T k="Platform Overview" /></h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-cream/75 sm:text-base">
          <T k="Monitor academy stats, manage courses, teachers, and student certifications." />
        </p>
      </div>

      {/* 3. STATS SECTION */}
      {!stats ? (
        <div className="flex items-center gap-3 py-8 text-sm font-medium text-ink/50">
          <div className="h-4 w-4 animate-spin rounded-full border-2 border-gold border-t-transparent" />
          Loading dashboard statistics...
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4">
          <StatCard label="Total Students" value={stats.students} icon={<Users className="h-4 w-4" />} />
          <StatCard label="Teachers" value={stats.teachers} icon={<GraduationCap className="h-4 w-4" />} />
          <StatCard
            label="Courses"
            value={stats.courses}
            hint={`${stats.published} published`}
            icon={<BookOpen className="h-4 w-4" />}
          />
          <StatCard label="Certificates Issued" value={stats.certificates} icon={<Award className="h-4 w-4" />} />
        </div>
      )}

      {/* 4. MANAGEMENT & ANALYTICS NAVIGATION CARDS */}
      <div>
        <SectionHeader title="Manage Your Academy" />
        <div className="mt-5 grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
          {managementLinks.map(({ href, label, description, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              className="focus-ring group flex h-full flex-col rounded-2xl border border-deep/10 bg-white p-5 shadow-card transition duration-200 hover:-translate-y-1 hover:border-gold/50 hover:shadow-xl sm:p-6"
            >
              <div className="flex items-center justify-between">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald/10 text-emerald transition-colors group-hover:bg-emerald group-hover:text-white">
                  <Icon className="h-5 w-5" />
                </span>
                <span className="text-gold transition-transform group-hover:translate-x-1">→</span>
              </div>
              <p className="mt-5 font-display text-lg font-semibold text-deep transition-colors group-hover:text-emerald">{label}</p>
              <p className="mt-2 flex-1 text-sm leading-6 text-ink/65">{description}</p>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}