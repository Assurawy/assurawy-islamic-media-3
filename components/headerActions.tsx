"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useEffect, useRef } from "react";
import { CircleUserRound, LayoutDashboard, LogOut } from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";
import { ta } from "@/lib/auth-i18n";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import T from "@/components/dashboard/T";

export default function HeaderActions() {
  const { lang } = useLanguage();
  const router = useRouter();
  const [isLoggedIn, setIsLoggedIn] = useState<boolean | null>(null);
  const [dashboardHref, setDashboardHref] = useState<string>("/dashboard");
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // 1. Tabbatar ko mutum yana ciki (Check Auth)
    async function checkAuth() {
      try {
        const res = await fetch("/api/auth/me");
        if (res.ok) {
          const data = await res.json();
          setIsLoggedIn(!!(data.user || data.id || data.email));
          // This link previously always pointed to /dashboard (the
          // student area) for every logged-in user — admins and teachers
          // landed on the wrong dashboard entirely. Route by actual role,
          // matching the same logic the login form already uses.
          const role = data.user?.role || data.role;
          if (role === "ADMIN") setDashboardHref("/admin");
          else if (role === "TEACHER") setDashboardHref("/teacher");
          else setDashboardHref("/dashboard");
        } else {
          setIsLoggedIn(false);
        }
      } catch (e) {
        setIsLoggedIn(false);
      }
    }



    checkAuth();
  }, []);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  async function handleLogout() {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch (e) {
      console.error(e);
    }
    setMenuOpen(false);
    setIsLoggedIn(false);
    router.push("/login");
    router.refresh();
  }

  // Yayin da yake duba status dinsa
  if (isLoggedIn === null) {
    return (
      <div className="flex items-center gap-2">
        <LanguageSwitcher />
        <div className="h-9 w-9 animate-pulse rounded-xl bg-slate-100" />
      </div>
    );
  }

  return (
    <div className="flex items-center gap-3">
      <LanguageSwitcher />
      {isLoggedIn ? (
        /* --- IDAN MUTUM YANA CIKI (LOGGED IN) --- */
        <div ref={menuRef} className="relative">
          <button
            onClick={() => setMenuOpen((v) => !v)}
            aria-label="Open profile menu"
            className="flex h-10 w-10 items-center justify-center rounded-full border border-[#C59B3B]/50 bg-white p-0 hover:bg-[#FAF7F0] transition-all shadow-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C59B3B]"
          >
            <CircleUserRound className="h-5 w-5 text-[#114B36]" aria-hidden="true" />
          </button>

          {menuOpen && (
            <div className="absolute right-0 mt-2 w-48 rounded-xl border border-slate-200 bg-white py-1.5 shadow-xl z-50">
              <Link
                href={dashboardHref}
                onClick={() => setMenuOpen(false)}
                className="flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                <LayoutDashboard className="h-4 w-4" />
                <T k="Dashboard" />
              </Link>
              <button
                onClick={handleLogout}
                className="flex w-full items-center gap-2 px-4 py-2.5 text-sm font-medium text-rose-600 hover:bg-rose-50"
              >
                <LogOut className="h-4 w-4" />
                <T k="Log Out" />
              </button>
            </div>
          )}
        </div>
      ) : (
        /* --- IDAN MUTUM BA YA CIKI (NOT LOGGED IN) --- */
        <div className="flex items-center gap-2">
          <Link
            href="/login"
            className="inline-flex items-center justify-center rounded-full border border-[#C59B3B]/60 bg-[#114B36] px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-[#0B3525]"
          >
            {ta("Sign In", lang)}
          </Link>

          <Link
            href="/register"
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#C59B3B] text-white font-bold text-xs shadow-md hover:opacity-95 transition-all hidden sm:block"
          >
            <T k="Get Started" />
          </Link>
        </div>
      )}
    </div>
  );
}