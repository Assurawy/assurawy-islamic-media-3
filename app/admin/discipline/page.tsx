import Link from "next/link";
import DisciplineClient from "./DisciplineClient";
export const dynamic = "force-dynamic";
export default function AdminDisciplinePage() {
  return <div className="mx-auto max-w-5xl space-y-5">
    <div><Link href="/admin" className="text-sm text-emerald-800">← Admin dashboard</Link><h1 className="mt-2 text-3xl font-bold text-emerald-950">Lesson Discipline</h1><p className="mt-1 text-sm text-stone-600">Set the points deducted from enrolled students who do not open a published lesson within seven days.</p></div>
    <DisciplineClient />
  </div>;
}
