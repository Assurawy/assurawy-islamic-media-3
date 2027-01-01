import T from "@/components/dashboard/T";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import StatsCard from "@/components/admin/StatsCard";
import {
  Users,
  GraduationCap,
  BookOpen,
  Award,
  Wallet,
  Target,
} from "lucide-react";
export const dynamic = 'force-dynamic';
async function getAnalyticsData() {
  const [
    students,
    teachers,
    courses,
    certificates,
    enrollments,
    payments,
    topStudents,
    recentCertificates,
    recentUsers,
    recentQuizAttempts,
    monthlyStudentGrowth,
  ] = await Promise.all([
    prisma.user.count({
      where: {
        role: "STUDENT",
      },
    }),

    prisma.user.count({
      where: {
        role: "TEACHER",
      },
    }),

    prisma.course.count(),

    prisma.certificate.count(),

    prisma.enrollment.count(),

    prisma.payment.aggregate({
      _sum: {
        amountKobo: true,
      },
      where: {
        status: "SUCCESS",
      },
    }),

    prisma.user.findMany({
      where: {
        role: "STUDENT",
      },
      orderBy: {
        points: "desc",
      },
      take: 5,
      select: {
        id: true,
        name: true,
        points: true,
      },
    }),

    prisma.certificate.findMany({
      take: 5,
      orderBy: {
        issuedAt: "desc",
      },
      include: {
        student: {
          select: {
            name: true,
          },
        },
      },
    }),

    prisma.user.findMany({
      take: 5,
      orderBy: {
        createdAt: "desc",
      },
      select: {
        id: true,
        name: true,
        createdAt: true,
      },
    }),

    prisma.quizAttempt.findMany({
      take: 5,
      orderBy: {
        submittedAt: "desc",
      },
      include: {
        student: {
          select: {
            name: true,
          },
        },
      },
    }),

    prisma.$queryRaw<Array<{ month: string; total: number }>>`
      WITH months AS (
        SELECT generate_series(
          date_trunc('month', CURRENT_DATE) - INTERVAL '5 months',
          date_trunc('month', CURRENT_DATE),
          INTERVAL '1 month'
        ) AS month
      )
      SELECT to_char(months.month, 'YYYY-MM') AS month,
             COUNT("User".id)::int AS total
      FROM months
      LEFT JOIN "User"
        ON "User".role = 'STUDENT'
       AND date_trunc('month', "User"."createdAt") = months.month
      GROUP BY months.month
      ORDER BY months.month
    `,
  ]);

  const revenue = (payments._sum.amountKobo ?? 0) / 100;

  const completion =
    enrollments === 0
      ? 0
      : Math.round((certificates / enrollments) * 100);

  return {
    students,
    teachers,
    courses,
    certificates,
    revenue,
    completion,
    topStudents,
    recentCertificates,
    recentUsers,
    recentQuizAttempts,
    monthlyStudentGrowth,
  };
}

export default async function AnalyticsPage() {
  if ((await getSession())?.role !== "ADMIN") redirect("/login");
  const data = await getAnalyticsData();

  return (
    <div className="lux-page space-y-8 p-6">
      {/* Header */}
      <div>
        <h1 className="font-display text-3xl font-semibold text-deep">
          <T k="Analytics Dashboard" />
        </h1>
        <p className="mt-2 text-ink/55">
          Assurawy Islamic Media LMS Overview
        </p>
      </div>

      {/* Metric Cards Grid */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
        <StatsCard
          title="Students"
          value={data.students.toLocaleString()}
          icon={Users}
          color="bg-[#114B36]"
          change="+"
        />

        <StatsCard
          title="Teachers"
          value={data.teachers.toLocaleString()}
          icon={GraduationCap}
          color="bg-[#C59B3B]"
          change="+"
        />

        <StatsCard
          title="Courses"
          value={data.courses.toLocaleString()}
          icon={BookOpen}
          color="bg-[#114B36]"
          change="+"
        />

        <StatsCard
          title="Certificates"
          value={data.certificates.toLocaleString()}
          icon={Award}
          color="bg-[#C59B3B]"
          change="+"
        />

        <StatsCard
          title="Revenue"
          value={`₦${data.revenue.toLocaleString()}`}
          icon={Wallet}
          color="bg-[#114B36]"
          change="+"
        />

        <StatsCard
          title="Completion"
          value={`${data.completion}%`}
          icon={Target}
          color="bg-[#C59B3B]"
          change="+"
        />
      </div>

      {/* Charts Section */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="premium-card rounded-2xl p-6 shadow-card">
          <h2 className="mb-5 text-xl font-bold">📈 <T k="Student Growth" /></h2>
          <div role="img" aria-label="Student registrations over the last six months" className="flex h-52 items-end justify-between gap-3">
            {(() => {
              const max = Math.max(1, ...data.monthlyStudentGrowth.map((item) => item.total));
              return data.monthlyStudentGrowth.map((item, index) => (
                <div key={item.month} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-2">
                  <span className="text-xs font-semibold text-deep">{item.total}</span>
                  <div
                    className={`w-full rounded-t-xl ${index % 2 === 0 ? "bg-[#114B36]" : "bg-[#C59B3B]"}`}
                    style={{ height: String(Math.max(5, (item.total / max) * 100)) + "%" }}
                    title={item.month + ": " + item.total}
                  />
                  <span className="text-[10px] text-ink/55">{item.month.slice(5)}</span>
                </div>
              ));
            })()}
          </div>
        </div>

        <div className="rounded-2xl bg-white p-6 shadow">
          <h2 className="mb-5 text-xl font-bold">🎯 <T k="Completion Rate" /></h2>
          <div className="flex h-full flex-col justify-center">
            <div className="mb-3 flex items-center justify-between">
              <span className="font-semibold"><T k="Overall Completion" /></span>
              <span className="text-3xl font-bold text-emerald-700">
                {data.completion}%
              </span>
            </div>
            <div className="h-4 overflow-hidden rounded-full bg-gray-200">
              <div
                className="h-4 rounded-full bg-[#114B36] transition-all"
                style={{
                  width: `${data.completion}%`,
                }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Recent Activities + Top Students */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl bg-white p-6 shadow">
          <h2 className="mb-6 text-xl font-bold">🕒 <T k="Recent Activities" /></h2>
          <div className="space-y-5">
            {data.recentQuizAttempts.map((quiz) => (
              <div key={quiz.id} className="border-b pb-3">
                <h3 className="font-semibold">
                  📝 {quiz.student?.name ?? "Student"}
                </h3>
                <p className="text-sm text-gray-500">
                  <T k="Completed Quiz" /> • <T k="Score" /> {(quiz as any).percentage ?? 0}%
                </p>
              </div>
            ))}

            {data.recentCertificates.map((cert) => (
              <div key={cert.id} className="border-b pb-3">
                <h3 className="font-semibold">
                  🏆 {cert.student?.name ?? "Student"}
                </h3>
                <p className="text-sm text-gray-500"><T k="Certificate Issued" /></p>
              </div>
            ))}

            {data.recentUsers.map((user) => (
              <div key={user.id} className="border-b pb-3">
                <h3 className="font-semibold">
                  👤 {user.name ?? "New User"}
                </h3>
                <p className="text-sm text-gray-500"><T k="Joined Assurawy LMS" /></p>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl bg-white p-6 shadow">
          <h2 className="mb-6 text-xl font-bold">🏅 <T k="Top Students" /></h2>
          <div className="space-y-5">
            {data.topStudents.map((student, index) => {
              const medal =
                index === 0
                  ? "🥇"
                  : index === 1
                  ? "🥈"
                  : index === 2
                  ? "🥉"
                  : "⭐";

              return (
                <div
                  key={student.id}
                  className="flex items-center justify-between border-b pb-3"
                >
                  <div>
                    <h3 className="font-bold">
                      {medal} {student.name ?? "Student"}
                    </h3>
                    <p className="text-sm text-gray-500"><T k="Student" /></p>
                  </div>
                  <div className="text-lg font-bold text-emerald-700">
                    {(student.points ?? 0).toLocaleString()} XP
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Quick Actions (Now Clickable) */}
      <div className="rounded-2xl bg-white p-6 shadow">
        <h2 className="mb-6 text-xl font-bold">⚡ <T k="Quick Actions" /></h2>
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-6">
          <Link
            href="/admin/courses/new"
            className="flex flex-col items-center justify-center rounded-xl bg-[#114B36] p-5 font-semibold text-white transition hover:bg-[#0B3525] text-center cursor-pointer"
          >
            <span className="text-2xl mb-1">📚</span>
            <T k="Create Course" />
          </Link>

          <Link
            href="/admin/students"
            className="flex flex-col items-center justify-center rounded-xl bg-[#C59B3B] p-5 font-semibold text-white transition hover:bg-[#A47F2C] text-center cursor-pointer"
          >
            <span className="text-2xl mb-1">👨‍🎓</span>
            <T k="Add Student" />
          </Link>

          <Link
            href="/admin/quizzes/new"
            className="flex flex-col items-center justify-center rounded-xl bg-[#114B36] p-5 font-semibold text-white transition hover:bg-[#0B3525] text-center cursor-pointer"
          >
            <span className="text-2xl mb-1">📝</span>
            <T k="Create Quiz" />
          </Link>

          <Link
            href="/admin/certificates"
            className="flex flex-col items-center justify-center rounded-xl bg-[#C59B3B] p-5 font-semibold text-white transition hover:bg-[#A47F2C] text-center cursor-pointer"
          >
            <span className="text-2xl mb-1">🏆</span>
            <T k="Certificates" />
          </Link>

          <Link
            href="/admin/announcements"
            className="flex flex-col items-center justify-center rounded-xl bg-[#114B36] p-5 font-semibold text-white transition hover:bg-[#0B3525] text-center cursor-pointer"
          >
            <span className="text-2xl mb-1">📢</span>
            <T k="Announcement" />
          </Link>

          <Link
            href="/admin/settings"
            className="flex flex-col items-center justify-center rounded-xl bg-[#114B36] p-5 font-semibold text-white transition hover:bg-[#0B3525] text-center cursor-pointer"
          >
            <span className="text-2xl mb-1">⚙️</span>
            <T k="Settings" />
          </Link>
        </div>
      </div>

      {/* Footer */}
      <div className="rounded-2xl border bg-white p-5 text-center shadow">
        <h3 className="text-lg font-bold text-emerald-700">
          Assurawy Islamic Media LMS
        </h3>
        <p className="mt-2 text-sm text-gray-500">
  {"Designing Da'wah with Excellence"}
</p>
        <p className="mt-2 text-xs text-gray-400">
          © {new Date().getFullYear()} Assurawy Islamic Media. All rights reserved.
        </p>
      </div>
    </div>
  );
}