import T from "@/components/dashboard/T";
import Link from "next/link";
import CourseCard, { Course } from "@/components/CourseCard";
import { TestimonialCard, ArticleCard } from "@/components/Cards";
import { prisma } from "@/lib/prisma";
import { BookOpen, GraduationCap, Video } from "lucide-react";
import LiveClassCountdown from "@/components/home/LiveClassCountdown";
export const dynamic = "force-dynamic";

async function getFeaturedCourses(): Promise<Course[]> {
  const courses = await prisma.course.findMany({
    where: { published: true },
    include: { teacher: { select: { name: true } }, modules: { include: { lessons: true } } },
    orderBy: { createdAt: "desc" },
    take: 3,
  });
  return courses.map((c) => ({
    slug: c.slug,
    title: c.title,
    instructor: c.teacher.name,
    level: c.level,
    modules: c.modules.length,
    lessons: c.modules.reduce((s, m) => s + m.lessons.length, 0),
    description: c.description,
  }));
}

async function getLatestArticles() {
  return prisma.article.findMany({
    where: { published: true },
    orderBy: { createdAt: "desc" },
    take: 3,
  });
}

async function getNextLiveClass() {
  return prisma.liveClass.findFirst({
    where: { status: "UPCOMING", scheduledAt: { gte: new Date() } },
    orderBy: { scheduledAt: "asc" },
    select: { title: true, scheduledAt: true },
  });
}

async function getTestimonials() {
  const reviews = await prisma.courseReview.findMany({
    where: { review: { not: null }, rating: { gte: 4 } },
    orderBy: { createdAt: "desc" },
    take: 3,
    include: {
      student: { select: { name: true } },
      course: { select: { title: true } },
    },
  });
  return reviews.map((r) => ({
    name: r.student.name,
    courseTitle: r.course.title,
    quote: r.review as string,
  }));
}

const reasons = [
  {
    title: "Sanad-Based Curriculum",
    text: "Every course traces its content back through a clear chain of classical sources — nothing improvised.",
  },
  {
    title: "Qualified Teachers",
    text: "Instructors hold verified ijazat and years of teaching experience across Fiqh, Tafseer and Qira'ah.",
  },
  {
    title: "Learn at Your Own Pace",
    text: "Lessons, PDFs and quizzes stay open on your dashboard — revisit any module whenever you need to.",
  },
  {
    title: "Certified Completion",
    text: "Finish a course and receive a verifiable Assurawy certificate with a unique certificate ID.",
  },
];

export default async function HomePage() {
  const [featuredCourses, articles, testimonials, nextLiveClass] = await Promise.all([
    getFeaturedCourses(),
    getLatestArticles(),
    getTestimonials(),
    getNextLiveClass(),
  ]);
  return (
    <>
      {/* EDITORIAL HERO */}
      <section className="relative isolate overflow-hidden bg-[#114B36] text-white">
        <div className="pointer-events-none absolute inset-0 -z-10 opacity-[0.045]" aria-hidden="true">
          <svg className="h-full w-full" viewBox="0 0 720 520" preserveAspectRatio="xMidYMid slice">
            <defs><pattern id="assurawy-hero-geometry" width="72" height="72" patternUnits="userSpaceOnUse">
              <path d="M36 0 72 36 36 72 0 36Z M36 12 60 36 36 60 12 36Z M0 0 72 72 M72 0 0 72" fill="none" stroke="#F7E8C2" strokeWidth="1" />
              <circle cx="36" cy="36" r="4" fill="#F7E8C2" />
            </pattern></defs>
            <rect width="100%" height="100%" fill="url(#assurawy-hero-geometry)" />
          </svg>
        </div>
        <div className="pointer-events-none absolute -right-24 -top-32 -z-10 h-[28rem] w-[28rem] rounded-full border border-[#C59B3B]/20 shadow-[0_0_0_36px_rgba(197,155,59,0.035),0_0_0_72px_rgba(197,155,59,0.025)]" />
        <div className="lux-page mx-auto grid max-w-7xl items-center gap-12 px-5 py-20 sm:px-8 md:py-28 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-16">
          <div className="max-w-3xl">
            <p className="font-arabic text-2xl text-[#E7C98D] md:text-3xl" dir="rtl">بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ</p>
            <p className="mt-7 text-[11px] font-semibold uppercase tracking-[0.24em] text-[#D9BD82]"><T k="Assurawy Islamic Media · Online Academy" /></p>
            <h1 className="mt-5 font-display text-4xl font-semibold leading-[1.08] tracking-tight text-white sm:text-5xl md:text-6xl">
              <T k="Seek knowledge." /><br /><span className="text-[#E7C98D]"><T k="Grow with purpose." /></span>
            </h1>
            <p className="mt-6 max-w-2xl text-base leading-8 text-emerald-50/80 sm:text-lg">
              <T k="Study the Qur’an and the Islamic sciences through thoughtful programmes, guided lessons and learning shaped around your life." />
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Link href="/programs" className="inline-flex min-h-12 items-center justify-center rounded-xl bg-[#E7C98D] px-6 py-3 text-sm font-bold text-[#12352B] shadow-[0_8px_24px_-12px_rgba(0,0,0,.55)] transition hover:-translate-y-0.5 hover:bg-[#F0D9A8]"><T k="Explore Programs" /></Link>
              <Link href="/live-classes" className="inline-flex min-h-12 items-center justify-center rounded-xl border border-white/25 bg-white/[0.06] px-6 py-3 text-sm font-semibold text-white backdrop-blur transition hover:border-[#E7C98D]/60 hover:bg-white/10"><T k="Watch Live Classes" /> <span aria-hidden="true" className="ml-2">↗</span></Link>
            </div>
            <div className="mt-10 flex flex-wrap gap-2 text-xs font-medium text-emerald-50/85">
              <span className="rounded-full border border-white/15 bg-white/[0.06] px-3.5 py-2"><T k="Structured learning paths" /></span>
              <span className="rounded-full border border-white/15 bg-white/[0.06] px-3.5 py-2"><T k="Qur’an & Islamic studies" /></span>
              <span className="rounded-full border border-white/15 bg-white/[0.06] px-3.5 py-2"><T k="Learn at your own pace" /></span>
            </div>
          </div>
          <LiveClassCountdown classTitle={nextLiveClass?.title ?? null} startsAt={nextLiveClass?.scheduledAt.toISOString() ?? null} />
        </div>
      </section>

      {/* ACADEMY BENTO */}
      <section className="lux-page mx-auto max-w-7xl px-5 py-16 sm:px-8 md:py-20">
        <div className="mb-8 max-w-2xl">
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#A98543]"><T k="A clear path to beneficial knowledge" /></p>
          <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight text-[#1C1917] md:text-4xl"><T k="Learn with clarity and consistency" /></h2>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          <Link href="/quran-academy" className="group relative min-h-[250px] overflow-hidden rounded-2xl border border-[#E7E5E0] bg-white p-7 shadow-[0_4px_20px_-4px_rgba(17,75,54,0.08)] transition duration-200 hover:-translate-y-1 hover:shadow-[0_16px_36px_-18px_rgba(17,75,54,0.24)] md:col-span-2 md:min-h-[290px]">
            <div className="absolute -right-8 -top-8 h-44 w-44 rounded-full border border-[#C59B3B]/20 shadow-[0_0_0_20px_rgba(197,155,59,.04),0_0_0_40px_rgba(197,155,59,.025)]" />
            <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#114B36]/[0.07] text-[#114B36]"><BookOpen size={22} /></span>
            <p className="mt-8 text-[10px] font-bold uppercase tracking-[0.2em] text-[#A98543]"><T k="Qur’an Academy" /></p>
            <h3 className="mt-2 font-display text-2xl font-semibold text-[#114B36] md:text-3xl"><T k="A closer relationship with the Qur’an" /></h3>
            <p className="mt-3 max-w-lg text-sm leading-7 text-[#57534E]"><T k="Build a steady routine with focused Qur’an learning and recitation support." /></p>
            <span className="absolute bottom-7 right-7 text-sm font-semibold text-[#114B36] transition group-hover:translate-x-1"><T k="Explore academy →" /></span>
          </Link>
          <Link href="/programs" className="group flex min-h-[250px] flex-col rounded-2xl border border-[#E7E5E0] bg-[#F1EEE6] p-7 transition duration-200 hover:-translate-y-1 hover:shadow-[0_16px_36px_-18px_rgba(17,75,54,0.2)]">
            <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-[#114B36] shadow-sm"><GraduationCap size={22} /></span>
            <p className="mt-8 text-[10px] font-bold uppercase tracking-[0.2em] text-[#A98543]"><T k="Structured Programs" /></p>
            <h3 className="mt-2 font-display text-2xl font-semibold text-[#114B36]"><T k="Progress through a guided curriculum" /></h3>
            <p className="mt-3 text-sm leading-7 text-[#57534E]"><T k="Follow organised learning stages and develop knowledge step by step." /></p>
            <span className="mt-auto pt-5 text-sm font-semibold text-[#114B36]"><T k="View programs →" /></span>
          </Link>
          <Link href="/live-classes" className="group flex min-h-[220px] flex-col rounded-2xl border border-[#0D3B30] bg-[#0D2924] p-7 text-white transition duration-200 hover:-translate-y-1 hover:shadow-[0_16px_36px_-18px_rgba(17,75,54,0.35)] md:col-span-3 md:flex-row md:items-center md:justify-between">
            <div className="max-w-2xl"><span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10 text-[#E7C98D]"><Video size={22} /></span><p className="mt-6 text-[10px] font-bold uppercase tracking-[0.2em] text-[#E7C98D]"><T k="Live Classes" /></p><h3 className="mt-2 font-display text-2xl font-semibold md:text-3xl"><T k="Learn with teachers in real time" /></h3><p className="mt-2 text-sm leading-7 text-emerald-50/70"><T k="Join scheduled sessions, ask questions and stay connected to your learning community." /></p></div>
            <span className="mt-7 inline-flex items-center gap-2 self-start rounded-xl border border-white/20 px-5 py-3 text-sm font-semibold transition group-hover:border-[#E7C98D]/60 group-hover:bg-white/5 md:mt-0"><T k="Browse live classes" /> <span aria-hidden="true">↗</span></span>
          </Link>
        </div>
      </section>

      {/* FEATURED COURSES */}
      <section className="lux-page mx-auto max-w-7xl px-5 py-20 md:px-8">
        <div className="flex flex-col items-start justify-between gap-4 md:flex-row md:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-[#D4AF37]">
              <T k="Featured Courses" />
            </p>
            <h2 className="mt-2 font-serif text-3xl font-bold text-deep">
              <T k="Begin Your Path of Knowledge" />
            </h2>
          </div>
          <Link href="/courses" className="text-sm font-semibold text-[#F5D77F] hover:underline">
            <T k="View all courses →" />
          </Link>
        </div>
        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {featuredCourses.length > 0 ? (
            featuredCourses.map((c) => <CourseCard key={c.slug} course={c} />)
          ) : (
            <p className="col-span-3 text-sm text-slate-400">
              <T k="No published courses yet — check back soon." />
            </p>
          )}
        </div>
      </section>

      {/* WHY CHOOSE US */}
      <section className="bg-[#0b241f] py-20 border-y border-[#D4AF37]/10">
        <div className="lux-page mx-auto max-w-7xl px-5 md:px-8">
          <p className="text-xs font-semibold uppercase tracking-widest text-[#D4AF37]">
            <T k="Why Assurawy" />
          </p>
          <h2 className="mt-2 font-serif text-3xl font-bold text-white">
            <T k="Why Students Choose Assurawy Academy" />
          </h2>
          <div className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {reasons.map((r) => (
              <div key={r.title} className="p-6 rounded-2xl bg-[#14382e] border border-[#D4AF37]/20 shadow-md">
                <div className="mb-4 h-1 w-10 rounded-full bg-[#D4AF37]" />
                <h3 className="font-serif text-lg font-bold text-[#F5D77F]">
                  {r.title}
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-slate-300">
                  {r.text}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* TESTIMONIALS */}
      <section className="lux-page mx-auto max-w-7xl px-5 py-20 md:px-8">
        <p className="text-xs font-semibold uppercase tracking-widest text-[#D4AF37]">
          <T k="Student Voices" />
        </p>
        <h2 className="mt-2 font-serif text-3xl font-bold text-deep">
          <T k="What Our Students Say" />
        </h2>
        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {testimonials.length > 0 ? (
            testimonials.map((t, i) => (
              <TestimonialCard key={i} name={t.name} location={t.courseTitle} quote={t.quote} />
            ))
          ) : (
            <p className="col-span-3 text-center text-sm text-slate-400">
              Be the first to leave a course review — check back soon for student stories.
            </p>
          )}
        </div>
      </section>

      {/* LATEST ARTICLES */}
      <section className="bg-[#0b241f] py-20 border-t border-[#D4AF37]/10">
        <div className="lux-page mx-auto max-w-7xl px-5 md:px-8">
          <div className="flex flex-col items-start justify-between gap-4 md:flex-row md:items-end">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-[#D4AF37]">
                <T k="From the Blog" />
              </p>
              <h2 className="mt-2 font-serif text-3xl font-bold text-white">
                <T k="Latest Islamic Articles" />
              </h2>
            </div>
            <Link href="/articles" className="text-sm font-semibold text-[#F5D77F] hover:underline">
              <T k="Read all articles →" />
            </Link>
          </div>
          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {articles.length > 0 ? (
              articles.map((a) => (
                <ArticleCard
                  key={a.id}
                  category={a.category}
                  title={a.title}
                  excerpt={a.excerpt}
                  readTime={`${a.readTimeMinutes} min`}
                />
              ))
            ) : (
              <p className="col-span-3 text-sm text-slate-400">
                <T k="No articles published yet — check back soon." />
              </p>
            )}
          </div>
        </div>
      </section>

      {/* CALL TO ACTION */}
      <section className="bg-gradient-to-br from-[#0b241f] via-[#123d31] to-[#0b241f] py-20 text-center border-t border-[#D4AF37]/20">
        <div className="lux-page mx-auto max-w-3xl px-5 md:px-8">
          <h2 className="font-serif text-3xl font-bold text-white md:text-4xl">
            <T k="Ready to Begin Your Journey of Islamic Knowledge?" />
          </h2>
          <p className="mt-4 text-slate-300 text-sm">
            Join thousands of students learning Qur&apos;an, Fiqh, Seerah and more with Assurawy Islamic Media.
          </p>
          <Link
            href="/register"
            className="mt-8 inline-block rounded-xl bg-gradient-to-r from-[#F5D77F] via-[#D4AF37] to-[#8C6D1F] px-8 py-4 text-sm font-bold text-[#0B132B] shadow-lg hover:brightness-110 transition"
          >
            <T k="Register Now" />
          </Link>
        </div>
      </section>
    </>
  );
}