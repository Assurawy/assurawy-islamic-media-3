import T from "@/components/dashboard/T";

export function StatCard({
  label,
  value,
  hint,
  icon,
}: {
  label: string;
  value: string | number;
  hint?: string;
  icon?: React.ReactNode;
}) {
  return (
    <div className="premium-card stat-card min-w-[9.5rem] shrink-0 rounded-2xl border border-deep/10 border-t-[3px] border-t-gold bg-white p-5 shadow-card transition-all duration-300 hover:-translate-y-1 hover:shadow-xl sm:min-w-0 sm:p-6">
      <div className="flex items-start justify-between gap-2">
        <p className="text-[11px] font-bold uppercase tracking-[.12em] text-ink/55"><T k={label} /></p>
        {icon && (
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald/10 text-emerald">
            {icon}
          </span>
        )}
      </div>
      <p className="mt-3 font-display text-3xl font-semibold tracking-tight text-deep sm:text-4xl">{value}</p>
      {hint && <p className="mt-1 text-xs text-ink/45"><T k={hint} /></p>}
    </div>
  );
}

/**
 * Pill — small rounded label/tab used for section chips and status badges
 * throughout the redesigned dashboard (e.g. "Qur'an Academy", filters).
 */
export function Pill({
  children,
  tone = "neutral",
  className = "",
}: {
  children: React.ReactNode;
  tone?: "emerald" | "gold" | "neutral" | "white";
  className?: string;
}) {
  const tones: Record<string, string> = {
    emerald: "bg-emerald/10 text-emerald border border-emerald/20",
    gold: "bg-gold/15 text-deep border border-gold/30",
    neutral: "bg-sand text-ink/60 border border-deep/10",
    white: "bg-white/15 text-white border border-white/25",
  };
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold ${tones[tone]} ${className}`}>
      {typeof children === "string" ? <T k={children} /> : children}
    </span>
  );
}

/**
 * SectionHeader — consistent title + optional "view all" link used to open
 * each dashboard section (Courses, Qur'an Academy, Progress, etc).
 */
export function SectionHeader({
  title,
  action,
  actionHref,
  eyebrow,
}: {
  title: string;
  action?: string;
  actionHref?: string;
  eyebrow?: string;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div>
        {eyebrow && (
          <p className="text-xs font-semibold uppercase tracking-wide text-gold"><T k={eyebrow} /></p>
        )}
        <h2 className="font-display text-xl font-semibold text-deep"><T k={title} /></h2>
      </div>
      {action && actionHref && (
        <a href={actionHref} className="focus-ring text-sm font-semibold text-emerald hover:text-deep">
          <T k={action} /> →
        </a>
      )}
    </div>
  );
}

/**
 * HeroCard — the premium gradient greeting card at the top of role
 * dashboards. Deep green → emerald gradient with a subtle Islamic
 * geometric motif, matching Assurawy's real color system (never
 * purple/blue). Content is passed in as children so each dashboard keeps
 * its own real, existing data — this component only supplies the shell.
 */
export function HeroCard({
  eyebrow,
  greeting,
  children,
  badge,
}: {
  eyebrow?: string;
  greeting: React.ReactNode;
  children?: React.ReactNode;
  badge?: React.ReactNode;
}) {
  return (
    <div className="rise-in relative isolate overflow-hidden rounded-2xl border border-gold/25 bg-gradient-to-br from-[#0b241f] via-deep to-emerald p-6 text-cream shadow-card sm:rounded-3xl sm:p-9">
      {/* Subtle geometric motif, decorative only */}
      <svg
        className="pointer-events-none absolute -right-8 -top-8 h-48 w-48 text-gold/15 sm:h-56 sm:w-56"
        viewBox="0 0 200 200"
        fill="none"
        aria-hidden
      >
        <circle cx="100" cy="100" r="95" stroke="currentColor" strokeWidth="1.5" />
        <circle cx="100" cy="100" r="70" stroke="currentColor" strokeWidth="1.5" />
        <path
          d="M100 5 L118 82 L195 100 L118 118 L100 195 L82 118 L5 100 L82 82 Z"
          stroke="currentColor"
          strokeWidth="1.2"
        />
      </svg>

      <div className="relative flex items-start justify-between gap-3">
        <div>
          {eyebrow && <p className="text-xs font-medium uppercase tracking-wide text-cream/70"><T k={eyebrow} /></p>}
          <h1 className="mt-2 max-w-3xl font-display text-3xl font-semibold leading-tight text-cream sm:text-4xl">{typeof greeting === "string" ? <T k={greeting} /> : greeting}</h1>
        </div>
        {badge && <div className="shrink-0">{badge}</div>}
      </div>

      {children && <div className="relative mt-5">{children}</div>}
    </div>
  );
}

/**
 * HeroProgressBar — a light-on-dark progress track for use inside HeroCard
 * (e.g. term/journey progress). Distinct from the light-background
 * ProgressBar below.
 */
export function HeroProgressBar({ percent, label }: { percent: number; label?: string }) {
  const clamped = Math.min(100, Math.max(0, percent));
  return (
    <div>
      {label && (
        <div className="mb-1.5 flex items-center justify-between text-xs font-semibold text-cream/80">
          <span><T k={label} /></span>
          <span>{clamped}%</span>
        </div>
      )}
      <div className="h-2 w-full overflow-hidden rounded-full bg-white/15">
        <div className="h-full rounded-full bg-gold transition-[width] duration-700 ease-out" style={{ width: `${clamped}%` }} />
      </div>
    </div>
  );
}

export function ProgressBar({ percent, tone = "emerald" }: { percent: number; tone?: "emerald" | "gold" }) {
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-sand">
      <div
        className={`h-full rounded-full transition-[width] duration-700 ease-out ${tone === "gold" ? "bg-gold" : "bg-emerald"}`}
        style={{ width: `${Math.min(100, Math.max(0, percent))}%` }}
      />
    </div>
  );
}

export function Badge({ children, tone = "emerald" }: { children: React.ReactNode; tone?: "emerald" | "gold" | "red" | "neutral" }) {
  const tones: Record<string, string> = {
    emerald: "bg-emerald/10 text-emerald",
    gold: "bg-gold/15 text-deep",
    red: "bg-red-50 text-red-600",
    neutral: "bg-sand text-ink/60",
  };
  return (
    <span className={`rounded-full px-3 py-1 text-xs font-semibold ${tones[tone]}`}>
      {typeof children === "string" ? <T k={children} /> : children}
    </span>
  );
}
