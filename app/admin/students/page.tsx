"use client";
import T, { translateT } from "@/components/dashboard/T";
import { useLanguage } from "@/contexts/LanguageContext";

import { useEffect, useState } from "react";
import { UserPlus, Search, Mail, BookOpen, Award, Calendar, X, Trash2, ShieldCheck, ShieldOff } from "lucide-react";
export const dynamic = 'force-dynamic';

type Student = {
  id: string;
  name: string;
  email: string;
  createdAt: string;
  isActive: boolean;
  _count: { enrollments: number; certificates: number };
};

export default function StudentsPage() {
  const { lang } = useLanguage();
  const [searchTerm, setSearchTerm] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [formData, setFormData] = useState({ name: "", email: "", password: "" });

  async function loadStudents() {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await fetch("/api/admin/students");
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Could not load students.");
      setStudents(data.students ?? []);
    } catch (error) {
      console.error("Could not load students:", error);
      setLoadError(error instanceof Error ? error.message : "Could not load students. Please try again.");
      setStudents([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadStudents();
  }, []);

  const handleAddStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setIsSubmitting(true);

    const res = await fetch("/api/admin/students", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(formData),
    });
    const data = await res.json().catch(() => ({}));
    setIsSubmitting(false);

    if (!res.ok) {
      setFormError(data.error || "Could not add student.");
      return;
    }

    setIsModalOpen(false);
    setFormData({ name: "", email: "", password: "" });
    loadStudents();
  };

  const handleToggleActive = async (student: Student) => {
    const next = !student.isActive;
    if (!confirm(`${next ? "Reactivate" : "Deactivate"} ${student.name}? Their learning history will be preserved.`)) return;
    setUpdatingId(student.id);
    const res = await fetch(`/api/admin/students/${student.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: next }),
    });
    const data = await res.json().catch(() => ({}));
    setUpdatingId(null);
    if (!res.ok) {
      alert(translateT(data.error || "Could not update student account.", lang));
      return;
    }
    setStudents((prev) => prev.map((s) => s.id === student.id ? { ...s, isActive: next } : s));
  };

  const handleDelete = async (student: Student) => {
    if (!confirm(`Permanently delete ${student.name}? This removes their learning, payment, certificate, message and discussion history. Activity logs are anonymized. This cannot be undone.`)) return;
    if (prompt(`Type DELETE to permanently remove ${student.name}:`) !== "DELETE") return;

    setDeletingId(student.id);
    const res = await fetch(`/api/admin/students/${student.id}`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ confirmPermanent: true, typedConfirmation: "DELETE" }),
    });
    setDeletingId(null);

    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      alert(translateT(data.error || "Could not delete student.", lang));
      return;
    }
    setStudents((prev) => prev.filter((s) => s.id !== student.id));
  };

  const filteredStudents = students.filter(
    (student) =>
      student.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      student.email.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="lux-page mx-auto w-full max-w-7xl space-y-6 px-3 py-5 sm:space-y-8 sm:px-6 sm:py-8">
      {/* Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between border-b pb-5">
        <div>
          <h1 className="text-2xl font-bold leading-tight text-emerald-800 sm:text-3xl"><T k="Students Management" /></h1>
          <p className="text-sm text-gray-500 mt-1">
            View, search, and register students for Assurawy Islamic Media LMS.
          </p>
        </div>

        <button
          onClick={() => setIsModalOpen(true)}
          className="focus-ring flex min-h-12 w-full items-center justify-center gap-2 rounded-xl !bg-[#102d27] px-5 py-3 font-semibold !text-white shadow-md transition hover:!bg-[#1c6b4f] cursor-pointer sm:w-auto"
        >
          <UserPlus className="h-5 w-5" />
          Add Student
        </button>
      </div>

      {/* Search Bar */}
      <div className="relative w-full max-w-xl">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
        <input
          type="text"
          placeholder={translateT("Search student by name or email...", lang)}
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full rounded-xl border border-gray-300 pl-10 pr-4 py-2.5 text-sm focus:border-emerald-500 focus:outline-none shadow-sm"
        />
      </div>

      {/* Mobile student cards: keep every field readable without a wide table. */}
      <div className="grid gap-3 md:hidden">
        {loading ? (
          <div className="rounded-2xl border border-deep/10 bg-white p-8 text-center text-sm text-ink/60 shadow-sm" role="status">
            Loading students…
          </div>
        ) : loadError ? (
          <div className="rounded-2xl border border-red-200 bg-white p-6 text-center shadow-sm" role="alert">
            <p className="text-sm font-semibold text-red-700">{translateT(loadError, lang)}</p>
            <button onClick={loadStudents} className="focus-ring mt-3 min-h-10 rounded-xl bg-[#102d27] px-4 py-2 text-sm font-semibold text-white"><T k="Try again" /></button>
          </div>
        ) : filteredStudents.length > 0 ? (
          filteredStudents.map((student) => (
            <article key={student.id} className="rounded-2xl border border-deep/10 bg-white p-4 shadow-sm">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="break-words text-base font-bold leading-snug text-deep">{student.name}</h2>
                  <p className="mt-1 flex min-w-0 items-start gap-2 text-sm text-ink/65">
                    <Mail className="mt-0.5 h-4 w-4 shrink-0 text-ink/40" />
                    <span className="break-all">{student.email}</span>
                  </p>
                </div>
                <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ${student.isActive ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-700"}`}>
                  <T k={student.isActive ? "Active" : "Deactivated"} />
                </span>
              </div>
              <div className="mt-4 grid grid-cols-3 gap-2 border-y border-deep/8 py-3">
                <div className="rounded-xl bg-cream/70 p-2 text-center">
                  <BookOpen className="mx-auto h-4 w-4 text-emerald" />
                  <p className="mt-1 text-lg font-bold text-deep">{student._count.enrollments}</p>
                  <p className="text-[10px] font-medium text-ink/55"><T k="Courses" /></p>
                </div>
                <div className="rounded-xl bg-cream/70 p-2 text-center">
                  <Award className="mx-auto h-4 w-4 text-gold" />
                  <p className="mt-1 text-lg font-bold text-deep">{student._count.certificates}</p>
                  <p className="text-[10px] font-medium text-ink/55"><T k="Certificates" /></p>
                </div>
                <div className="rounded-xl bg-cream/70 p-2 text-center">
                  <Calendar className="mx-auto h-4 w-4 text-ink/55" />
                  <p className="mt-1 text-xs font-semibold text-deep">{new Date(student.createdAt).toLocaleDateString()}</p>
                  <p className="text-[10px] font-medium text-ink/55"><T k="Joined" /></p>
                </div>
              </div>
              <div className="mt-3 grid grid-cols-1 gap-2 min-[420px]:grid-cols-2">
                <button
                  onClick={() => handleToggleActive(student)}
                  disabled={updatingId === student.id}
                  className="focus-ring inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-deep/15 px-3 py-2 text-xs font-semibold text-deep disabled:opacity-50"
                >
                  {student.isActive ? <ShieldOff className="h-4 w-4" /> : <ShieldCheck className="h-4 w-4" />}
                  {updatingId === student.id ? <T k="Saving…" /> : student.isActive ? <T k="Deactivate" /> : <T k="Activate" />}
                </button>
                <button
                  onClick={() => handleDelete(student)}
                  disabled={deletingId === student.id}
                  className="focus-ring inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-red-200 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
                >
                  <Trash2 className="h-4 w-4" />
                  {deletingId === student.id ? <T k="Deleting…" /> : <T k="Permanent delete" />}
                </button>
              </div>
            </article>
          ))
        ) : (
          <div className="rounded-2xl border border-deep/10 bg-white p-8 text-center text-sm text-ink/60">
            No students found.
          </div>
        )}
      </div>

      {/* Full data table remains available on tablet and desktop. */}
      <div className="hidden overflow-x-auto rounded-2xl border border-deep/10 bg-white shadow-sm md:block">
        <table className="w-full min-w-[980px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b bg-emerald-50 text-xs font-bold uppercase tracking-wider text-emerald-900">
              <th className="p-4">Name</th>
              <th className="p-4">Email</th>
              <th className="p-4"><T k="Enrollments" /></th>
              <th className="p-4">Certificates</th>
              <th className="p-4"><T k="Status" /></th>
              <th className="p-4">Joined</th>
              <th className="p-4"><T k="Actions" /></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {loading ? (
              <tr><td colSpan={7} className="p-8 text-center text-gray-500" role="status"><T k="Loading students…" /></td></tr>
            ) : loadError ? (
              <tr><td colSpan={7} className="p-8 text-center text-red-700" role="alert">{translateT(loadError, lang)} <button onClick={loadStudents} className="ml-2 font-semibold underline">Try again</button></td></tr>
            ) : filteredStudents.length > 0 ? (
              filteredStudents.map((student) => (
                <tr key={student.id} className="transition hover:bg-cream/50">
                  <td className="p-4 font-semibold text-gray-900">{student.name}</td>
                  <td className="p-4 text-gray-600"><span className="flex items-center gap-2"><Mail className="h-4 w-4 shrink-0 text-gray-400" /><span className="break-all">{student.email}</span></span></td>
                  <td className="p-4"><span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700"><BookOpen className="h-3 w-3" />{student._count.enrollments}</span></td>
                  <td className="p-4"><span className="inline-flex items-center gap-1 rounded-full bg-yellow-50 px-2.5 py-1 text-xs font-semibold text-yellow-700"><Award className="h-3 w-3" />{student._count.certificates}</span></td>
                  <td className="p-4"><span className={`rounded-full px-2 py-1 text-xs font-semibold ${student.isActive ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"}`}>{student.isActive ? "Active" : "Deactivated"}</span></td>
                  <td className="p-4 text-xs text-gray-500"><span className="flex items-center gap-1"><Calendar className="h-3.5 w-3.5 text-gray-400" />{new Date(student.createdAt).toLocaleDateString()}</span></td>
                  <td className="p-4"><div className="flex flex-wrap items-center gap-2">
                    <button onClick={() => handleToggleActive(student)} disabled={updatingId === student.id} className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold disabled:opacity-50">
                      {student.isActive ? <ShieldOff className="h-3.5 w-3.5" /> : <ShieldCheck className="h-3.5 w-3.5" />}{updatingId === student.id ? "Saving…" : student.isActive ? "Deactivate" : "Activate"}
                    </button>
                    <button onClick={() => handleDelete(student)} disabled={deletingId === student.id} className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50">
                      <Trash2 className="h-3.5 w-3.5" />{deletingId === student.id ? "Deleting…" : "Permanent delete"}
                    </button>
                  </div></td>
                </tr>
              ))
            ) : (
              <tr><td colSpan={7} className="p-8 text-center text-gray-500"><T k="No students found." /></td></tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Add Student Modal / Popup */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b pb-3">
              <h2 className="text-xl font-bold text-gray-800"><T k="Add New Student" /></h2>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-gray-400 hover:text-gray-600 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleAddStudent} className="space-y-4">
              {formError && (
                <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{translateT(formError, lang)}</p>
              )}
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1">
                  <T k="Full Name" />
                </label>
                <input
                  type="text"
                  required
                  placeholder={translateT("e.g. Ahmad Muhammad", lang)}
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full rounded-lg border border-gray-300 p-2.5 text-sm focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1">
                  <T k="Email Address" />
                </label>
                <input
                  type="email"
                  required
                  placeholder={translateT("Email address", lang)}
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className="w-full rounded-lg border border-gray-300 p-2.5 text-sm focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1">
                  <T k="Password" />
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  placeholder={translateT("At least 8 characters", lang)}
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  className="w-full rounded-lg border border-gray-300 p-2.5 text-sm focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="w-1/2 rounded-xl border border-gray-300 py-2.5 font-semibold text-gray-700 hover:bg-gray-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-1/2 rounded-xl bg-emerald-600 py-2.5 font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                >
                  {isSubmitting ? <T k="Saving..." /> : <T k="Add Student" />}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
