import Link from "next/link";
import { prisma } from "@/lib/prisma";
import ScoreResetClient from "./ScoreResetClient";
export const dynamic = "force-dynamic";
export default async function AdminScoreResetPage() {
  const [courses, programs] = await Promise.all([
    prisma.course.findMany({ select: { id: true, title: true }, orderBy: { title: "asc" } }),
    prisma.program.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" } }),
  ]);
  return <div className="mx-auto max-w-4xl space-y-6">
    <div><Link href="/admin" className="text-sm text-emerald-800">← Admin dashboard</Link><h1 className="mt-2 text-3xl font-bold text-emerald-950">Reset Student Scores & Progress</h1><p className="mt-1 text-sm text-stone-600">Carefully reset learning records and revoke certificates within a selected scope.</p></div>
    <ScoreResetClient courses={courses} programs={programs} />
  </div>;
}
