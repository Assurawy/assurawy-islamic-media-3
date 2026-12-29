"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useEffect, useRef } from "react";
import { Menu, LayoutDashboard, LogOut } from "lucide-react";
import LanguageSwitcher from "@/components/LanguageSwitcher";

export default function HeaderActions() {
  const router = useRouter();
  const [isLoggedIn, setIsLoggedIn] = useState<boolean | null>(null);
  const [dashboardHref, setDashboardHref] = useState<string>("/dashboard");
  const [logoUrl, setLogoUrl] = useState<string>("/logo.png");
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

    // 2. Samo Logo URL daga DB Settings
    async function fetchSettings() {
      try {
        const res = await fetch("/api/settings");
        if (res.ok) {
          const data = await res.json();
          if (data.logoUrl) setLogoUrl(data.logoUrl);
        }
      } catch (e) {
        console.error("Failed to fetch settings for header logo", e);
      }
    }

    checkAuth();
    fetchSettings();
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
            aria-label="Account menu"
            className="flex items-center gap-2 rounded-xl border border-[#D4AF37]/50 bg-slate-50 px-2.5 py-1.5 hover:bg-slate-100 transition-all shadow-sm"
          >
            <div className="relative flex h-7 w-7 items-center justify-center shrink-0 rounded-full border border-[#D4AF37] bg-white p-0.5 shadow-inner overflow-hidden">
              <img src={logoUrl} alt="Logo" className="h-full w-full object-contain rounded-full" />
            </div>
            <Menu className="h-4 w-4 text-slate-700" />
          </button>

          {menuOpen && (
            <div className="absolute right-0 mt-2 w-48 rounded-xl border border-slate-200 bg-white py-1.5 shadow-xl z-50">
              <Link
                href={dashboardHref}
                onClick={() => setMenuOpen(false)}
                className="flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                <LayoutDashboard className="h-4 w-4" />
                Dashboard
              </Link>
              <button
                onClick={handleLogout}
                className="flex w-full items-center gap-2 px-4 py-2.5 text-sm font-medium text-rose-600 hover:bg-rose-50"
              >
                <LogOut className="h-4 w-4" />
                Logout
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
            Sign In
          </Link>

          <Link
            href="/register"
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#C5A059] text-white font-bold text-xs shadow-md hover:opacity-95 transition-all hidden sm:block"
          >
            Get Started
          </Link>
        </div>
      )}
    </div>
  );
}