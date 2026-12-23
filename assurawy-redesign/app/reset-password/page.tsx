"use client";

import { FormEvent, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";

function ResetForm() {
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

  return <main className="flex min-h-screen items-center justify-center bg-cream p-4">
    <section className="w-full max-w-md rounded-2xl bg-white p-8 shadow-xl">
      <h1 className="text-2xl font-bold text-deep">Choose a new password</h1>
      {!token ? <p className="mt-4 text-sm text-red-700">This reset link is missing its token. Request a new one.</p> :
      <form onSubmit={submit} className="mt-6 space-y-4">
        <input type="password" required minLength={8} maxLength={256} value={password} onChange={e => setPassword(e.target.value)} placeholder="New password (at least 8 characters)" className="w-full rounded-xl border p-3" />
        <input type="password" required minLength={8} maxLength={256} value={confirm} onChange={e => setConfirm(e.target.value)} placeholder="Confirm new password" className="w-full rounded-xl border p-3" />
        <button disabled={loading} className="w-full rounded-xl bg-deep p-3 font-semibold text-white disabled:opacity-60">{loading ? "Updating…" : "Reset password"}</button>
      </form>}
      {message && <p role="status" className="mt-4 rounded-lg bg-slate-50 p-3 text-sm">{message}</p>}
    </section>
  </main>;
}

export default function ResetPasswordPage() {
  return <Suspense fallback={<main className="p-8">Loading…</main>}><ResetForm /></Suspense>;
}
