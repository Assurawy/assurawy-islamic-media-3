"use client";
import T, { translateT } from "@/components/dashboard/T";
import { useLanguage } from "@/contexts/LanguageContext";

import { useEffect, useState } from "react";
export const dynamic = 'force-dynamic';
type Teacher = {
  id: string;
  name: string;
  email: string;
  bio: string | null;
  _count: { coursesTaught: number };
};

type Student = { id: string; name: string; email: string };

export default function AdminTeachersPage() {
  const { lang } = useLanguage();
  const [teachers, setTeachers] = useState<Teacher[] | null>(null);
  const [students, setStudents] = useState<Student[] | null>(null);
  const [selected, setSelected] = useState("");
  const [promoting, setPromoting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  async function load() {
    const [tRes, sRes] = await Promise.all([
      fetch("/api/admin/teachers").then((r) => r.json()),
      fetch("/api/admin/students").then((r) => r.json()),
    ]);
    setTeachers(tRes.teachers ?? []);
    setStudents(sRes.students ?? []);
  }

  useEffect(() => {
    load();
  }, []);

  async function handleDelete(teacher: Teacher) {
    if (!confirm(translateT("Force delete {name}? Their assigned courses, live classes, announcements and schedules will be transferred to your admin account. Their personal account and learning records will be permanently removed.", lang).replace("{name}", teacher.name))) return;
    if (prompt(translateT("Type DELETE to permanently remove {name}:", lang).replace("{name}", teacher.name)) !== "DELETE") return;
    setDeletingId(teacher.id);
    const res = await fetch(`/api/admin/teachers/${teacher.id}`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ confirmPermanent: true, typedConfirmation: "DELETE" }),
    });
    const data = await res.json().catch(() => ({}));
    setDeletingId(null);

    if (!res.ok) {
      alert(translateT(data.error || "Could not delete teacher.", lang));
      return;
    }
    setTeachers((prev) => (prev ? prev.filter((t) => t.id !== teacher.id) : prev));
  }

  async function promote() {
    if (!selected) return;
    setPromoting(true);
    setMessage(null);
    const res = await fetch("/api/admin/teachers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: selected }),
    });
    if (res.ok) {
      setMessage(translateT("Promoted to Teacher.", lang));
      setSelected("");
      await load();
    } else {
      setMessage(translateT("Could not promote that user.", lang));
    }
    setPromoting(false);
  }

  return (
    <div className="lux-page">
      <p className="text-xs font-semibold uppercase tracking-wide text-gold"><T k="Admin" /></p>
      <h1 className="mt-1 font-display text-3xl font-semibold text-deep"><T k="Teachers" /></h1>

      <div className="mt-6 max-w-xl rounded-xl2 border border-deep/10 bg-white p-6 shadow-card">
        <h2 className="font-display text-lg font-semibold text-deep"><T k="Promote a Student to Teacher" /></h2>
        <div className="mt-3 flex flex-wrap gap-3">
          <select
            value={selected}
            onChange={(e) => setSelected(e.target.value)}
            className="focus-ring flex-1 rounded-lg border border-deep/15 px-3 py-2.5 text-sm"
          >
            <option value=""><T k="Select a student..." /></option>
            {students?.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.email})
              </option>
            ))}
          </select>
          <button
            onClick={promote}
            disabled={!selected || promoting}
            className="focus-ring rounded-full bg-gold px-5 py-2.5 text-sm font-semibold text-deep hover:bg-goldLight disabled:opacity-50"
          >
            {promoting ? <T k="Promoting..." /> : <T k="Promote" />}
          </button>
        </div>
        {message && <p className="mt-3 text-sm text-emerald">{message}</p>}
      </div>

      <div className="mt-8 overflow-x-auto rounded-xl2 border border-deep/10 bg-white shadow-card">
        <table className="w-full min-w-[600px] text-left text-sm">
          <thead className="border-b border-deep/10 text-xs uppercase tracking-wide text-ink/50">
            <tr>
              <th className="px-5 py-3"><T k="Name" /></th>
              <th className="px-5 py-3"><T k="Email" /></th>
              <th className="px-5 py-3"><T k="Courses Taught" /></th>
              <th className="px-5 py-3"><T k="Bio" /></th>
              <th className="px-5 py-3"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-deep/10">
            {teachers?.map((t) => (
              <tr key={t.id}>
                <td className="px-5 py-3 font-medium text-deep">{t.name}</td>
                <td className="px-5 py-3 text-ink/70">{t.email}</td>
                <td className="px-5 py-3 text-ink/70">{t._count.coursesTaught}</td>
                <td className="px-5 py-3 text-ink/50">{t.bio ?? "-"}</td>
                <td className="px-5 py-3">
                  <button
                    onClick={() => handleDelete(t)}
                    disabled={deletingId === t.id}
                    title={
                      t._count.coursesTaught > 0
                        ? "Reassign or delete their courses first"
                        : undefined
                    }
                    className="focus-ring rounded-lg border border-red-200 px-2.5 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50"
                  >
                    {deletingId === t.id ? <T k="Deleting…" /> : <T k="Delete" />}
                  </button>
                </td>
              </tr>
            ))}
            {teachers?.length === 0 && (
              <tr>
                <td colSpan={5} className="px-5 py-8 text-center text-sm text-ink/50">
                  <T k="No teachers yet." />
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
