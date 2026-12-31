import Sidebar, { NavItem } from "@/components/dashboard/Sidebar";
import IslamicPattern from "@/components/IslamicPattern";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/session";
export const dynamic = 'force-dynamic';
const adminNav: NavItem[] = [
  { href: "/admin", label: "Overview", icon: "📊" },
  { href: "/admin/courses", label: "Courses", icon: "📚" },
  { href: "/admin/programs", label: "Academic Programs", icon: "🎓" },
  { href: "/admin/schedule", label: "Scheduling", icon: "🗓️" },
  { href: "/admin/live-classes", label: "Live Classes", icon: "🔴" },
  { href: "/admin/notifications", label: "Notifications", icon: "🔔" },
  { href: "/admin/students", label: "Students", icon: "🎓" },
  { href: "/admin/teachers", label: "Teachers", icon: "🧑‍🏫" },
  { href: "/admin/halaqahs", label: "Halaqahs", icon: "📖" },
  { href: "/admin/certificates", label: "Certificates", icon: "📜" },
  { href: "/admin/discipline", label: "Lesson Discipline", icon: "⚖️" },
  { href: "/admin/leaderboard", label: "Leaderboards", icon: "🏆" },
  { href: "/admin/score-reset", label: "Score & Progress Reset", icon: "♻️" },
  { href: "/admin/articles", label: "Articles", icon: "📰" },
  { href: "/admin/announcements", label: "Announcements", icon: "📣" },
];

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await requireRole(["ADMIN"]);
  if (!session) redirect("/login");

  return (
    <div className="flex min-h-screen bg-cream lg:flex-row flex-col">
      <Sidebar items={adminNav} roleLabel="Admin" userName={session?.name ?? "Admin"} />
      <main className="min-w-0 flex-1">
        <IslamicPattern />
        <div className="px-3 py-5 sm:px-5 sm:py-6 lg:px-8 lg:py-8">{children}</div>
      </main>
    </div>
  );
}
