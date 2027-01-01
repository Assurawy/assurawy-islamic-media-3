"use client";

import Link from "next/link";
import { useLanguage } from "@/contexts/LanguageContext";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import { ta } from "@/lib/auth-i18n";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import Image from "next/image";
import IslamicPattern from "@/components/IslamicPattern";
function safeNextPath(next: string | null): string | null {
  if (!next) return null;
  if (!next.startsWith("/") || next.startsWith("//")) return null;
  return next;
}

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { lang } = useLanguage();
  const a = (text: string) => ta(text, lang);

  const [mounted, setMounted] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  const nextPath = mounted ? safeNextPath(searchParams.get("next")) : null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, remember }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(a(data.error || data.message || "") || a("Invalid email or password. Please try again."));
        return;
      }

      // Redirect based on user role
const role = data.user?.role;

if (nextPath) {
  router.push(nextPath);
} else if (role === "ADMIN") {
  router.push("/admin");
} else if (role === "TEACHER") {
  router.push("/teacher");
} else {
  router.push("/dashboard");
}

router.refresh();
    } catch (err) {
      setError(a("An unexpected error occurred. Please check your connection."));
    } finally {
      setLoading(false);
    }
  }

  if (!mounted) {
    return (
      <div className="w-full max-w-md rounded-3xl border border-deep/10 bg-white p-8 text-center text-sm font-medium text-deep shadow-2xl">
        {a("Loading...")}
      </div>
    );
  }

  return (
    <div
      className="luxury-auth-card overflow-hidden rounded-3xl border border-gold/20 shadow-2xl shadow-deep/15"
      suppressHydrationWarning
    >
      {/* Header Section — deep green/gold hero, matching the Assurawy identity */}
      <div className="luxury-auth-header relative overflow-hidden px-6 py-8 text-center sm:px-10 sm:py-10">
        <IslamicPattern className="absolute inset-x-0 top-0 opacity-40" color="text-gold/60" />
        <p className="font-arabic text-sm font-bold tracking-widest text-gold">
          بسم الله الرحمن الرحيم
        </p>
        <div className="my-4 flex justify-center">
          <Image
            src="/logo.png"
            alt="Assurawy Islamic Media"
            width={64}
            height={64}
            className="rounded-full border-2 border-gold bg-white shadow-md"
            priority
          />
        </div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-cream">
          {a("Welcome Back")}
        </h1>
        <p className="mt-1 text-xs text-cream/70">
          {a("Sign in to access your Islamic Media & Academy portal")}
        </p>
      </div>

      <div className="luxury-auth-content px-6 pb-7 sm:px-10 sm:pb-9">
      <div className="flex justify-end pt-4"><LanguageSwitcher /></div>

      {/* Error Alert Banner */}
      {error && (
        <div className="mt-6 rounded-lg border border-red-200 bg-red-50 p-3.5 text-xs text-red-700 flex items-center gap-2">
          <svg className="h-4 w-4 shrink-0 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <span>{error}</span>
        </div>
      )}

      {/* Form */}
      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        {/* Email Field */}
        <div>
          <label className="block text-xs font-semibold text-deep mb-1.5">
            {a("Email Address")}
          </label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="e.g. user@assurawy.org"
            className="min-h-12 w-full rounded-xl border border-deep/10 bg-cream/55 px-4 py-3 text-sm text-deep placeholder:text-ink/40 transition focus:border-gold focus:bg-white focus:outline-none focus:ring-4 focus:ring-gold/15"
          />
        </div>

        {/* Password Field */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="block text-xs font-semibold text-deep">
              {a("Password")}
            </label>
            <Link
              href="/forgot-password"
              className="text-xs font-semibold text-[#C59B3B] hover:underline"
            >
              {a("Forgot password?")}
            </Link>
          </div>
          <div className="relative">
            <input
              type={showPassword ? "text" : "password"}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="min-h-12 w-full rounded-xl border border-deep/10 bg-cream/55 px-4 py-3 pe-12 text-sm text-deep placeholder:text-ink/40 transition focus:border-gold focus:bg-white focus:outline-none focus:ring-4 focus:ring-gold/15"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute end-3 top-1/2 -translate-y-1/2 rounded-lg px-2 py-1 text-xs font-semibold text-emerald transition hover:bg-emerald/10"
            >
              {showPassword ? a("Hide") : a("Show")}
            </button>
          </div>
        </div>

        {/* Remember Me */}
        <div className="flex items-center gap-2 pt-1">
          <input
            id="remember"
            checked={remember}
            onChange={(e) => setRemember(e.target.checked)}
            type="checkbox"
            className="h-4 w-4 rounded border-deep/20 text-[#D4AF37] focus:ring-[#D4AF37]"
          />
          <label htmlFor="remember" className="text-xs text-ink/70 font-medium cursor-pointer">
            {a("Remember this device")}
          </label>
        </div>

        {/* Submit Button */}
        <button
          type="submit"
          disabled={loading}
          className="mt-2 flex min-h-12 w-full shrink-0 touch-manipulation items-center justify-center rounded-xl bg-gradient-to-r from-deep to-emerald px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-deep/15 transition hover:-translate-y-0.5 hover:shadow-xl active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? (
            <span className="inline-flex items-center gap-2">
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
              {a("Signing in...")}
            </span>
          ) : (
            a("Sign In")
          )}
        </button>
      </form>

      {/* Footer / Register Link */}
      <div className="mt-6 border-t border-deep/10 pt-4 text-center">
        <p className="text-xs text-ink/60">
          {a("Don't have an account?")}{" "}
          <Link
            href="/register"
            className="font-semibold text-[#C59B3B] hover:underline"
          >
            {a("Create an account")}
          </Link>
        </p>
      </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <div className="luxury-auth-shell">
      <Suspense fallback={<div className="text-sm font-medium text-deep">Loading page...</div>}>
        <LoginForm />
      </Suspense>
    </div>
  );
}