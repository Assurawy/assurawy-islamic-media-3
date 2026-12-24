export default function TeacherLoading() {
  return (
    <section aria-label="Loading teacher dashboard" aria-busy="true" className="space-y-7">
      <div className="luxury-skeleton h-40 w-full rounded-2xl" />
      <div className="grid gap-4 sm:grid-cols-3">{[1,2,3].map((item) => <div key={item} className="premium-card p-5"><div className="luxury-skeleton h-3 w-24" /><div className="luxury-skeleton mt-4 h-9 w-16" /></div>)}</div>
      <div className="luxury-skeleton h-6 w-40" />{[1,2,3].map((item) => <div key={item} className="premium-card flex items-center gap-4 p-5"><div className="luxury-skeleton h-11 w-11 rounded-xl" /><div className="flex-1 space-y-2"><div className="luxury-skeleton h-4 w-2/3" /><div className="luxury-skeleton h-3 w-1/3" /></div></div>)}
    </section>
  );
}
