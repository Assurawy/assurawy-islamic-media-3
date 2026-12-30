"use client";

import { useLanguage } from "@/contexts/LanguageContext";
import { tn } from "@/lib/nav-i18n";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Menu, X } from "lucide-react";

export interface NavItem {
  label: string;
  href: string;
  icon?: string;
}

interface SidebarProps {
  items?: NavItem[];
  roleLabel?: string;
  userName?: string;
}

const defaultItems: NavItem[] = [
  { label: "Dashboard", href: "/teacher/dashboard" },
  { label: "Live Classes", href: "/live-classes" },
  { label: "Calendar", href: "/live-classes/calendar" },
];

export default function Sidebar({
  items = defaultItems,
  roleLabel,
  userName,
}: SidebarProps) {
  const pathname = usePathname();
  const { lang } = useLanguage();
  const [open, setOpen] = useState(false);

  // Close the mobile drawer automatically whenever the route changes.
  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  const initial = (userName || "A").charAt(0).toUpperCase();

  const navContent = (
    <>
      <div className="mb-6 flex items-center gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 border-gold/60 bg-gold/15 font-display text-lg font-semibold text-[#f4d99b]">
          {initial}
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-[#fffefa]">{userName || "Assurawy"}</p>
          {roleLabel && (
            <span className="mt-0.5 inline-block rounded-full border border-gold/25 bg-gold/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#f4d99b]">
              {roleLabel}
            </span>
          )}
        </div>
      </div>

      <nav className="space-y-1">
        {items.map((item) => {
          const isActive = pathname === item.href || ((item.href !== "/admin" && item.href !== "/teacher") && pathname.startsWith(item.href + "/"));
          return (
            <Link
              key={item.href}
              href={item.href}
              data-active={isActive}
              className={`luxury-nav-link focus-ring flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all duration-200 ${
                isActive
                  ? "font-semibold"
                  : ""
              }`}
            >
              {item.icon && (
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-base ${
                    isActive ? "bg-white shadow-sm" : "bg-cream/70"
                  }`}
                >
                  {item.icon}
                </span>
              )}
              <span className="truncate">{tn(item.label, lang)}</span>
            </Link>
          );
        })}
      </nav>
    </>
  );

  return (
    <>
      {/* Mobile top bar with hamburger — only shown below lg */}
      {/* The global site header already displays the academy logo on mobile.
          Keep this secondary admin bar compact to avoid two stacked brand headers. */}
      <div className="flex min-h-12 items-center justify-end gap-3 border-b border-deep/10 bg-white/95 px-4 py-2 lg:hidden">
        {roleLabel && (
          <span className="rounded-full bg-emerald/10 px-3 py-1 text-xs font-semibold text-emerald">
            {tn(roleLabel, lang)} {tn("portal", lang)}
          </span>
        )}
        <button
          onClick={() => setOpen(true)}
          aria-label={tn("Open admin navigation", lang)}
          aria-expanded={open}
          className="focus-ring inline-flex min-h-10 items-center gap-2 rounded-xl border border-deep/10 px-3 py-2 text-sm font-semibold text-deep hover:bg-cream"
        >
          <Menu className="h-5 w-5" />
          <span>{tn("Menu", lang)}</span>
        </button>
      </div>

      {/* Mobile drawer + backdrop */}
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            aria-label={tn("Close menu", lang)}
            onClick={() => setOpen(false)}
            className="animate-in fade-in duration-150 absolute inset-0 bg-deep/40 backdrop-blur-sm"
          />
          <aside className="animate-in slide-in-from-top-1 duration-150 luxury-sidebar-drawer absolute inset-y-0 start-0 flex w-72 max-w-[80vw] flex-col justify-between bg-[#102d27] p-5 shadow-2xl">
            <div>{navContent}</div>
            <button
              onClick={() => setOpen(false)}
              className="focus-ring mt-4 flex items-center justify-center gap-2 rounded-xl border border-white/15 py-2.5 text-sm font-medium text-white/70 hover:bg-white/10"
            >
              <X className="h-4 w-4" />
              Close
            </button>
          </aside>
        </div>
      )}

      {/* Static sidebar — desktop only */}
      <aside className="luxury-sidebar hidden w-64 min-h-screen shrink-0 border-e p-5 lg:flex lg:flex-col lg:justify-between">
        <div>{navContent}</div>
      </aside>
    </>
  );
}
