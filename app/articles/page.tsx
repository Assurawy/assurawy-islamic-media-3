import T from "@/components/dashboard/T";
import { ArticleCard } from "@/components/Cards";
import { prisma } from "@/lib/prisma";
export const dynamic = "force-dynamic";
export const metadata = { title: "Islamic Articles — Assurawy Islamic Media" };

export default async function ArticlesPage() {
  const articles = await prisma.article.findMany({
    where: { published: true },
    orderBy: { createdAt: "desc" },
  });

  return (
    <>
      <section className="bg-deep py-16 text-cream">
        <div className="lux-page mx-auto max-w-4xl px-5 text-center md:px-8">
          <p className="text-xs font-semibold uppercase tracking-wide text-gold">Articles</p>
          <h1 className="mt-3 font-display text-4xl font-semibold"><T k="Islamic Articles" /></h1>
          <p className="lux-page mx-auto mt-4 max-w-2xl text-cream/80">
            Short, sourced reflections on Fiqh, Seerah, Tafseer, Hadith and Tarbiyyah.
          </p>
        </div>
      </section>

      <section className="lux-page mx-auto max-w-6xl px-5 py-16 md:px-8">
        {articles.length > 0 ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {articles.map((a) => (
              <ArticleCard
                key={a.id}
                category={a.category}
                title={a.title}
                excerpt={a.excerpt}
                readTime={`${a.readTimeMinutes} min`}
              />
            ))}
          </div>
        ) : (
          <p className="text-center text-sm text-ink/50">No articles published yet — check back soon.</p>
        )}
      </section>
    </>
  );
}
