import Link from "next/link";
import { prisma } from "@/lib/prisma";
import LeaderboardClient from "./LeaderboardClient";
export const dynamic = "force-dynamic";
export default async function AdminLeaderboardPage() {
  const [courses, programs] = await Promise.all([
    prisma.course.findMany({ select: { id: true, title: true }, orderBy: { title: "asc" } }),
    prisma.program.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" } }),
  ]);
  return <div className="mx-auto max-w-5xl space-y-6">
    <div><Link href="/admin" className="text-sm text-emerald-800">← Admin dashboard</Link><h1 className="mt-2 text-3xl font-bold text-emerald-950">Student Leaderboards</h1><p className="mt-1 text-sm text-stone-600">Whole-school and course score rankings.</p></div>
    <LeaderboardClient courses={courses} programs={programs} />
  </div>;
}
