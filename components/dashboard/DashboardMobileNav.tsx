"use client";

import { useLanguage } from "@/contexts/LanguageContext";
import { tn } from "@/lib/nav-i18n";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { LayoutDashboard, BookOpen, GraduationCap, Trophy, Bell, User } from "lucide-react";

const TABS = [
  { href: "/dashboard", label: "Home", icon: LayoutDashboard },
  { href: "/courses", label: "Courses", icon: BookOpen },
  { href: "/dashboard/roadmap", label: "Programs", icon: GraduationCap },
  { href: "/dashboard/leaderboard", label: "Ranking", icon: Trophy },
  { href: "/dashboard/notifications", label: "Alerts", icon: Bell },
  { href: "/dashboard/profile", label: "Profile", icon: User },
];

/**
 * Fixed bottom tab bar on mobile (the dashboard previously had zero
 * navigation of its own — /dashboard/leaderboard and /dashboard/profile
 * existed but weren't linked from anywhere except a dropdown menu).
 * Hidden on desktop (sm:hidden) since desktop users have the main site
 * navbar plus the DashboardUserMenu dropdown.
 *
 * Now 5 tabs (was 4) — added "Alerts" for the new notification center,
 * with a small unread-count badge sourced from the same endpoint the
 * notification center page uses.
 */
export default function DashboardMobileNav() {
  const pathname = usePathname();
  const [unreadCount, setUnreadCount] = useState(0);
  const { lang } = useLanguage();

  useEffect(() => {
    fetch("/api/notifications?take=1")
      .then((r) => r.json())
      .then((data) => setUnreadCount(data?.unreadCount ?? 0))
      .catch(() => {});
  }, [pathname]);

  return (
    <div
      className="fixed inset-x-0 bottom-0 z-40 flex justify-center px-3 pb-3 sm:hidden"
      style={{ paddingBottom: "calc(0.75rem + env(safe-area-inset-bottom))" }}
    >
      <nav className="dashboard-mobile-nav flex w-full max-w-md items-stretch rounded-full border border-deep/10 bg-white/95 shadow-[0_10px_30px_-8px_rgba(14,59,46,0.25)] backdrop-blur-lg">
        {TABS.map(({ href, label, icon: Icon }) => {
          const active = href === "/dashboard" ? pathname === "/dashboard" : pathname?.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              className="focus-ring relative flex min-w-0 flex-1 flex-col items-center font-semibold text-ink/40 transition-colors"
            >
              <span
                className={`relative flex h-8 w-8 items-center justify-center rounded-full transition-colors ${
                  active ? "bg-emerald/12 text-emerald" : "text-ink/40"
                }`}
              >
                <Icon className="h-[18px] w-[18px]" strokeWidth={active ? 2.4 : 2} />
                {href === "/dashboard/notifications" && unreadCount > 0 && (
                  <span className="absolute -end-1 -top-1 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-gold text-[8px] font-bold text-white">
                    {unreadCount > 9 ? "9+" : unreadCount}
                  </span>
                )}
              </span>
              <span className={active ? "text-emerald" : "text-ink/40"}>{tn(label, lang)}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
