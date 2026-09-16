"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import Link from "next/link";

export default function EnrollButton({
  programId,
  isLoggedIn,
  isStudent,
  alreadyEnrolled,
}: {
  programId: string;
  isLoggedIn: boolean;
  isStudent: boolean;
  alreadyEnrolled: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (!isLoggedIn) {
    return (
      <Link
        href="/login"
        className="focus-ring inline-block rounded-full bg-gold px-6 py-3 text-sm font-semibold text-deep hover:bg-goldLight"
      >
        Log in to Enroll
      </Link>
    );
  }

  if (!isStudent) return null;

  if (alreadyEnrolled) {
    return (
      <Link
        href="/dashboard/roadmap"
        className="focus-ring inline-block rounded-full bg-emerald px-6 py-3 text-sm font-semibold text-white hover:bg-emerald/90"
      >
        Continue Your Journey →
      </Link>
    );
  }

  async function enroll() {
    setBusy(true);
    setError("");
    const res = await fetch(`/api/programs/${programId}/enroll`, { method: "POST" });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) {
      setError(data.error || "Could not enroll.");
      return;
    }
    router.push("/dashboard/roadmap");
    router.refresh();
  }

  return (
    <div>
      {error && <p className="mb-2 text-sm text-red-300">{error}</p>}
      <button
        onClick={enroll}
        disabled={busy}
        className="focus-ring rounded-full bg-gold px-6 py-3 text-sm font-semibold text-deep hover:bg-goldLight disabled:opacity-60"
      >
        {busy ? "Enrolling…" : "Enroll in this Program"}
      </button>
    </div>
  );
}
