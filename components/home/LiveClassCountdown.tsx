"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

function getRemaining(target: number) {
  const total = Math.max(0, target - Date.now());
  return {
    days: Math.floor(total / 86_400_000),
    hours: Math.floor((total / 3_600_000) % 24),
    minutes: Math.floor((total / 60_000) % 60),
    seconds: Math.floor((total / 1_000) % 60),
    ended: total === 0,
  };
}

export default function LiveClassCountdown({
  classTitle,
  startsAt,
}: {
  classTitle: string | null;
  startsAt: string | null;
}) {
  const [remaining, setRemaining] = useState<ReturnType<typeof getRemaining> | null>(null);

  useEffect(() => {
    if (!startsAt) return;
    const target = new Date(startsAt).getTime();
    if (!Number.isFinite(target)) return;
    const update = () => setRemaining(getRemaining(target));
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, [startsAt]);

  return (
    <aside className="relative rounded-2xl border border-white/15 bg-white/[0.09] p-6 shadow-[0_24px_60px_-28px_rgba(0,0,0,.75)] backdrop-blur-xl sm:p-7">
      <div className="flex items-center justify-between gap-3">
        <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#E7C98D]">Next live class</span>
        <span className="inline-flex items-center gap-2 rounded-full border border-emerald-200/20 bg-emerald-200/10 px-2.5 py-1 text-[10px] font-semibold text-emerald-50"><span className="h-1.5 w-1.5 rounded-full bg-emerald-300" /> Upcoming</span>
      </div>
      <h2 className="mt-6 font-display text-2xl font-semibold leading-snug text-white">{classTitle || "Live learning, guided by teachers"}</h2>
      {startsAt ? (
        <>
          <p className="mt-2 text-xs text-emerald-50/65">{new Date(startsAt).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}</p>
          <p className="mt-7 text-[10px] font-semibold uppercase tracking-[0.18em] text-emerald-50/60">Starts in</p>
          <div className="mt-3 grid grid-cols-4 gap-2" role="timer" aria-live="off">
            {(["days", "hours", "minutes", "seconds"] as const).map((unit) => (
              <div key={unit} className="rounded-xl border border-white/10 bg-black/10 px-2 py-3 text-center">
                <span className="block font-display text-2xl font-semibold tabular-nums text-white">{remaining ? String(remaining[unit]).padStart(2, "0") : "—"}</span>
                <span className="mt-1 block text-[9px] font-semibold uppercase tracking-wider text-emerald-50/55">{unit}</span>
              </div>
            ))}
          </div>
          {remaining?.ended && <p className="mt-3 text-xs text-[#E7C98D]">This session is starting now.</p>}
        </>
      ) : (
        <p className="mt-3 text-sm leading-6 text-emerald-50/70">The next session will appear here as soon as it is scheduled.</p>
      )}
      <Link href="/live-classes" className="mt-7 inline-flex w-full items-center justify-center rounded-xl bg-white px-4 py-3 text-sm font-semibold text-[#064E3B] transition hover:bg-[#F4EBD8]">View live class schedule <span aria-hidden="true" className="ml-2">→</span></Link>
    </aside>
  );
}
