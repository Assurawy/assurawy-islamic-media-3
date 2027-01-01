"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import T, { translateT } from "@/components/dashboard/T";
import { useLanguage } from "@/contexts/LanguageContext";

export default function ForgotPasswordPage() {
  const { lang } = useLanguage();
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setLoading(true);
    setMessage("");
    try {
      const response = await fetch("/api/auth/password-reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await response.json().catch(() => ({}));
      setMessage(data.message || "If an active account matches that email, instructions will be sent.");
    } catch {
      setMessage("Unable to submit your request. Please check your connection.");
    } finally {
      setLoading(false);
    }
  }

  return <main className="luxury-auth-shell">
    <section className="luxury-auth-card p-8">
      <h1 className="text-2xl font-bold text-deep"><T k="Forgot password?" /></h1>
      <p className="mt-2 text-sm text-gray-600"><T k="Enter your account email. If it matches an active account, we will send a secure reset link." /></p>
      <form onSubmit={submit} className="mt-6 space-y-4">
        <input type="email" required maxLength={254} value={email} onChange={e => setEmail(e.target.value)} placeholder={translateT("Email address", lang)} className="w-full rounded-xl border p-3" />
        <button disabled={loading} className="w-full rounded-xl bg-deep p-3 font-semibold text-white disabled:opacity-60">{loading ? <T k="Sending…" /> : <T k="Send reset link" />}</button>
      </form>
      {message && <p role="status" className="mt-4 rounded-lg bg-slate-50 p-3 text-sm"><T k={message} /></p>}
      <Link href="/login" className="mt-5 inline-block text-sm font-semibold text-emerald-700"><T k="Back to sign in" /></Link>
    </section>
  </main>;
}
