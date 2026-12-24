export default function AdminLoading() {
  return (
    <section aria-label="Loading administration dashboard" aria-busy="true" className="mx-auto max-w-7xl space-y-7 px-4 py-8">
      <div className="luxury-skeleton h-24 w-full rounded-2xl" />
      <div className="luxury-skeleton h-36 w-full rounded-2xl" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{[1,2,3,4].map((item) => <div key={item} className="premium-card p-5"><div className="luxury-skeleton h-3 w-24" /><div className="luxury-skeleton mt-4 h-9 w-16" /></div>)}</div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{[1,2,3,4,5,6].map((item) => <div key={item} className="premium-card p-6"><div className="luxury-skeleton h-10 w-10 rounded-xl" /><div className="luxury-skeleton mt-5 h-4 w-2/3" /><div className="luxury-skeleton mt-3 h-3 w-full" /></div>)}</div>
    </section>
  );
}
