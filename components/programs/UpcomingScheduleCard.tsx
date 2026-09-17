import Link from "next/link";

type ScheduleEntry = {
  id: string;
  title: string;
  type: string;
  startDateTime: string | Date;
  endDateTime: string | Date | null;
  program: { name: string } | null;
  programLevel: { name: string } | null;
  course: { title: string } | null;
  lesson: { title: string } | null;
  liveClass: { title: string; meetingUrl: string | null } | null;
};

const TYPE_ICON: Record<string, string> = {
  COURSE_START: "📘",
  COURSE_END: "🏁",
  LEVEL_START: "🚀",
  LEVEL_END: "🎯",
  LIVE_CLASS: "🔴",
  EXAM: "📝",
  QUIZ: "❓",
  LESSON_RELEASE: "🔓",
  DEADLINE: "⏰",
  ORIENTATION: "👋",
  REVISION: "🔁",
  EVENT: "📅",
};

/**
 * A flat, dated list of upcoming schedule entries — deliberately not a
 * Monday/Tuesday timetable grid (see lib/academic.ts getUpcomingSchedule).
 * Reusable across the student roadmap page, teacher programs page, and
 * (later, if useful) the main dashboard home.
 */
export default function UpcomingScheduleCard({ entries }: { entries: ScheduleEntry[] }) {
  if (entries.length === 0) return null;

  return (
    <div className="mt-6 rounded-xl2 border border-deep/10 bg-white p-6 shadow-card">
      <p className="text-xs font-semibold uppercase tracking-wide text-gold">Upcoming Schedule</p>
      <div className="mt-3 space-y-3">
        {entries.map((entry) => {
          const start = new Date(entry.startDateTime);
          const context = entry.programLevel?.name || entry.course?.title || entry.program?.name;

          return (
            <div
              key={entry.id}
              className="flex items-start gap-3 rounded-lg border border-deep/10 bg-sand/40 p-3"
            >
              <span className="text-lg leading-none">{TYPE_ICON[entry.type] ?? "📅"}</span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-deep">{entry.title}</p>
                {context && <p className="text-xs text-ink/50">{context}</p>}
                <p className="mt-1 text-xs text-ink/60">
                  {start.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })}
                  {" · "}
                  {start.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}
                </p>
              </div>
              {entry.liveClass?.meetingUrl && (
                <Link
                  href={entry.liveClass.meetingUrl}
                  target="_blank"
                  className="focus-ring shrink-0 rounded-full border border-emerald/30 px-3 py-1 text-[11px] font-semibold text-emerald hover:bg-emerald/5"
                >
                  Join
                </Link>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
