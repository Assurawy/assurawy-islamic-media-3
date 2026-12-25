"use client";

import Link from "next/link";
import { useLanguage } from "@/contexts/LanguageContext";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import { ta } from "@/lib/auth-i18n";
import { useRouter } from "next/navigation";
import { useState } from "react";
export const dynamic = 'force-dynamic';
export default function RegisterPage() {
  const router = useRouter();
  const { lang } = useLanguage();
  const a = (text: string) => ta(text, lang);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    const form = new FormData(e.currentTarget);
    const res = await fetch("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: form.get("name"),
        email: form.get("email"),
        password: form.get("password"),
        phone: form.get("phone") || undefined,
      }),
    });

    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(a(data.error || "") || a("Something went wrong. Please try again."));
      setSubmitting(false);
      return;
    }

    router.push("/dashboard");
  }

  return (
    <section className="luxury-auth-shell">
      <div className="luxury-auth-card w-full max-w-lg overflow-hidden rounded-3xl border border-gold/20 p-6 shadow-2xl shadow-deep/15 sm:p-9">
        <div className="mb-3 flex justify-end"><LanguageSwitcher /></div>
        <p className="inline-flex rounded-full border border-gold/25 bg-gold/10 px-3 py-1.5 text-[11px] font-bold uppercase tracking-[.18em] text-emerald">{a("Create your learning account")}</p>
        <h1 className="mt-3 font-display text-3xl font-semibold tracking-tight text-deep">
          {a("Register as a Student")}
        </h1>

        {error && (
          <p className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-deep">{a("Full Name")}</label>
            <input name="name" required type="text" className="focus-ring min-h-12 w-full rounded-xl border border-deep/10 bg-cream/55 px-4 py-3 text-sm transition focus:bg-white" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-deep">{a("Email Address")}</label>
            <input name="email" required type="email" className="focus-ring min-h-12 w-full rounded-xl border border-deep/10 bg-cream/55 px-4 py-3 text-sm transition focus:bg-white" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-deep">{a("Password")}</label>
            <input name="password" required type="password" minLength={8} className="focus-ring min-h-12 w-full rounded-xl border border-deep/10 bg-cream/55 px-4 py-3 text-sm transition focus:bg-white" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-deep">
              {a("WhatsApp Number")} <span className="normal-case text-ink/40">{a("(optional)")}</span>
            </label>
            <input
              name="phone"
              type="tel"
              placeholder="+2348012345678"
              pattern="^\+?[1-9]\d{7,14}$"
              className="focus-ring min-h-12 w-full rounded-xl border border-deep/10 bg-cream/55 px-4 py-3 text-sm transition focus:bg-white"
            />
            <p className="mt-1 text-xs text-ink/45">
              {a("We'll send enrollment and certificate updates here.")}
            </p>
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="focus-ring mt-2 inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-gradient-to-r from-deep to-emerald px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-deep/15 transition hover:-translate-y-0.5 hover:shadow-xl disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? a("Creating account…") : a("Create Account")}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-ink/60">
          {a("Already have an account?")}{" "}
          <Link href="/login" className="font-semibold text-emerald hover:text-deep">
            {a("Log in")}
          </Link>
        </p>
      </div>
    </section>
  );
}
