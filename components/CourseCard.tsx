import Link from "next/link";

export type Course = {
  slug: string;
  title: string;
  instructor: string;
  level: string;
  modules: number;
  lessons: number;
  description: string;
};

export default function CourseCard({ course }: { course: Course }) {
  return (
    <article className="premium-card rise-in group relative flex h-full flex-col overflow-hidden rounded-2xl border border-deep/10 bg-white p-6 shadow-card transition-all duration-300 hover:-translate-y-1 hover:border-gold/40 hover:shadow-xl sm:p-7">
      <div aria-hidden className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-emerald via-gold to-emerald opacity-80" />
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 pt-1">
        <span className="rounded-full bg-emerald/10 px-3 py-1 text-xs font-semibold text-emerald">
          {course.level}
        </span>
        <span className="rounded-full bg-cream px-3 py-1 text-xs font-medium text-ink/65">
          {course.modules} modules · {course.lessons} lessons
        </span>
      </div>
      <h3 className="font-display text-xl font-semibold leading-snug text-deep sm:text-2xl">
        {course.title}
      </h3>
      <p className="mt-2 flex-1 text-sm leading-relaxed text-ink/70">
        {course.description}
      </p>
      <p className="mt-5 border-t border-deep/10 pt-4 text-xs font-semibold uppercase tracking-wide text-emerald">
        Instructor · {course.instructor}
      </p>
      <Link
        href={`/courses#${course.slug}`}
        className="focus-ring mt-5 inline-flex min-h-11 items-center justify-between rounded-xl bg-emerald/8 px-4 text-sm font-semibold text-emerald transition-colors hover:bg-emerald hover:text-white"
      >
        View Course
        <span aria-hidden>→</span>
      </Link>
    </article>
  );
}
