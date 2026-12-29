"use client";
import T, { translateT } from "@/components/dashboard/T";
import { useLanguage } from "@/contexts/LanguageContext";

import { FormEvent, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";

function ResetForm() {
  const { lang } = useLanguage();
  const params = useSearchParams();
  const router = useRouter();
  const token = params.get("token") || "";
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (password !== confirm) { setMessage("The passwords do not match."); return; }
    setLoading(true);
    setMessage("");
    try {
      const response = await fetch("/api/auth/password-reset/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) { setMessage(data.error || "Unable to reset password."); return; }
      setMessage(data.message || "Password reset. Redirecting to sign in…");
      setTimeout(() => router.push("/login"), 1200);
    } catch {
      setMessage("Unable to reset password. Please check your connection.");
    } finally {
      setLoading(false);
    }
  }

  return <main className="luxury-auth-shell">
    <section className="luxury-auth-card p-8">
      <h1 className="text-2xl font-bold text-deep"><T k="Choose a new password" /></h1>
      {!token ? <p className="mt-4 text-sm text-red-700"><T k="This reset link is missing its token. Request a new one." /></p> :
      <form onSubmit={submit} className="mt-6 space-y-4">
        <input type="password" required minLength={8} maxLength={256} value={password} onChange={e => setPassword(e.target.value)} placeholder={translateT("New password (at least 8 characters)", lang)} className="w-full rounded-xl border p-3" />
        <input type="password" required minLength={8} maxLength={256} value={confirm} onChange={e => setConfirm(e.target.value)} placeholder={translateT("Confirm new password", lang)} className="w-full rounded-xl border p-3" />
        <button disabled={loading} className="w-full rounded-xl bg-deep p-3 font-semibold text-white disabled:opacity-60">{loading ? <T k="Updating…" /> : <T k="Reset password" />}</button>
      </form>}
      {message && <p role="status" className="mt-4 rounded-lg bg-slate-50 p-3 text-sm"><T k={message} /></p>}
    </section>
  </main>;
}

export default function ResetPasswordPage() {
  return <Suspense fallback={<main className="p-8"><T k="Loading…" /></main>}><ResetForm /></Suspense>;
}
