export default function DashboardLoading() {
  return (
    <section aria-label="Loading student dashboard" aria-busy="true" className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-10">
      <div className="flex items-center justify-between"><div className="space-y-2"><div className="luxury-skeleton h-3 w-28" /><div className="luxury-skeleton h-4 w-44" /></div><div className="luxury-skeleton h-10 w-10 rounded-full" /></div>
      <div className="luxury-skeleton h-48 w-full rounded-2xl" />
      <div className="grid gap-3 sm:grid-cols-3">{[1,2,3].map((item) => <div key={item} className="premium-card p-5"><div className="luxury-skeleton h-3 w-24" /><div className="luxury-skeleton mt-4 h-8 w-16" /></div>)}</div>
      <div className="space-y-3"><div className="luxury-skeleton h-6 w-40" />{[1,2,3].map((item) => <div key={item} className="premium-card flex items-center gap-4 p-5"><div className="luxury-skeleton h-12 w-12 rounded-xl" /><div className="flex-1 space-y-2"><div className="luxury-skeleton h-4 w-2/3" /><div className="luxury-skeleton h-3 w-1/3" /></div></div>)}</div>
    </section>
  );
}
