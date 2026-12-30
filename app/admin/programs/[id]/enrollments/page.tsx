"use client";
import T from "@/components/dashboard/T";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Badge, StatCard, ProgressBar } from "@/components/dashboard/UI";
export const dynamic = "force-dynamic";

type Row = {
  id: string;
  status: string;
  progressPercentage: number;
  startDate: string;
  expectedCompletionDate: string | null;
  student: { id: string; name: string; email: string };
  currentLevel: { name: string; order: number } | null;
  computedStatus: "ON_TRACK" | "AT_RISK" | "BEHIND" | "COMPLETED";
};

const STATUS_BADGE: Record<Row["computedStatus"], { tone: "emerald" | "gold" | "red"; label: string }> = {
  ON_TRACK: { tone: "emerald", label: "🟢 On Track" },
  AT_RISK: { tone: "gold", label: "🟠 At Risk" },
  BEHIND: { tone: "red", label: "🔴 Behind" },
  COMPLETED: { tone: "emerald", label: "🎓 Completed" },
};

export default function ProgramEnrollmentsPage({ params }: { params: { id: string } }) {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [stats, setStats] = useState<Record<string, number> | null>(null);

  useEffect(() => {
    fetch(`/api/admin/programs/${params.id}/enrollments`)
      .then((r) => r.json())
      .then((d) => {
        setRows(d.enrollments ?? []);
        setStats(d.stats ?? null);
      });
  }, [params.id]);

  return (
    <div className="lux-page">
      <Link href={`/admin/programs/${params.id}`} className="text-sm font-semibold text-emerald hover:underline">
        ← Back to Program
      </Link>
      <h1 className="mt-3 font-display text-3xl font-semibold text-deep"><T k="Enrolled Students" /></h1>

      {stats && (
        <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-5">
          <StatCard label="Total" value={stats.total} />
          <StatCard label="Active" value={stats.active} />
          <StatCard label="Completed" value={stats.completed} />
          <StatCard label="At Risk" value={stats.atRisk} />
          <StatCard label="Behind" value={stats.behind} />
        </div>
      )}

      <div className="mt-8 space-y-3">
        {rows === null && <p className="text-sm text-ink/50">Loading…</p>}
        {!error && rows?.length === 0 && (
          <p className="rounded-xl2 border border-dashed border-deep/15 bg-white p-8 text-center text-sm text-ink/50">
            No students enrolled yet.
          </p>
        )}
        {rows?.map((r) => {
          const badge = STATUS_BADGE[r.computedStatus];
          return (
            <div key={r.id} className="rounded-xl2 border border-deep/10 bg-white p-5 shadow-card">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-semibold text-deep">{r.student.name}</p>
                  <p className="text-xs text-ink/50">{r.student.email}</p>
                </div>
                <Badge tone={badge.tone}>{badge.label}</Badge>
              </div>
              <div className="mt-3">
                <div className="mb-1 flex items-center justify-between text-xs text-ink/50">
                  <span>{r.currentLevel ? r.currentLevel.name : "—"}</span>
                  <span>{r.progressPercentage}%</span>
                </div>
                <ProgressBar percent={r.progressPercentage} />
              </div>
              {r.expectedCompletionDate && (
                <p className="mt-2 text-xs text-ink/45">
                  Expected completion: {new Date(r.expectedCompletionDate).toLocaleDateString()}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
