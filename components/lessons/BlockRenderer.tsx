import { LessonImage } from "./ImageLightbox";

export type ContentBlock = {
  id: string;
  type: "RICH_TEXT" | "BILINGUAL" | "IMAGE" | "QUOTE" | "NOTE" | "QUESTION";
  content: any;
  order: number;
  published: boolean;
};

/**
 * The "digital Islamic textbook" reading experience — one block at a time,
 * in order. Used verbatim by both the student lesson page and the
 * admin/teacher editor's Preview tab, so preview always matches exactly
 * what students will see.
 */
export default function BlockRenderer({ blocks }: { blocks: ContentBlock[] }) {
  if (blocks.length === 0) return null;

  return (
    <div className="space-y-4">
      {blocks.map((block) => (
        <BlockItem key={block.id} block={block} />
      ))}
    </div>
  );
}

function BlockItem({ block }: { block: ContentBlock }) {
  switch (block.type) {
    case "RICH_TEXT":
      return (
        <div
          dir="auto"
          className="rounded-xl2 border border-deep/10 bg-white p-5 text-sm leading-relaxed text-ink/80 shadow-card [&_blockquote]:border-l-4 [&_blockquote]:border-gold [&_blockquote]:pl-3 [&_blockquote]:italic [&_h2]:font-display [&_h2]:text-lg [&_h2]:font-bold [&_h2]:text-deep [&_h3]:font-display [&_h3]:text-base [&_h3]:font-bold [&_h3]:text-deep [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5"
          // Sanitized server-side on save (see lib/lesson-blocks.ts) — this
          // is the one place in the app that dangerouslySetInnerHTML is
          // used, and only for content that's passed through DOMPurify
          // with a strict tag allowlist before it's ever persisted.
          dangerouslySetInnerHTML={{ __html: block.content?.html ?? "" }}
        />
      );

    case "BILINGUAL":
      return (
        <div className="overflow-hidden rounded-xl2 border border-deep/10 bg-white shadow-card">
          {block.content?.arabic && (
            <p
              dir="rtl"
              className="border-b border-deep/10 bg-cream/40 px-5 py-4 text-right font-arabic text-xl leading-loose text-deep"
            >
              {block.content.arabic}
            </p>
          )}
          {block.content?.hausa && (
            <p dir="ltr" className="px-5 py-4 text-sm leading-relaxed text-ink/80">
              {block.content.hausa}
            </p>
          )}
        </div>
      );

    case "IMAGE":
      return <LessonImage src={block.content?.fileUrl} alt="" caption={block.content?.caption} />;

    case "QUOTE":
      return (
        <blockquote className="rounded-xl2 border-l-4 border-gold bg-goldLight/10 px-5 py-4 italic text-ink/80 shadow-card">
          <p className="text-sm leading-relaxed">"{block.content?.text}"</p>
          {block.content?.attribution && (
            <footer className="mt-2 text-xs font-semibold text-gold not-italic">
              — {block.content.attribution}
            </footer>
          )}
        </blockquote>
      );

    case "NOTE": {
      const isWarning = block.content?.style === "warning";
      return (
        <div
          className={`rounded-xl2 border px-5 py-4 text-sm leading-relaxed shadow-card ${
            isWarning ? "border-amber-300 bg-amber-50 text-amber-900" : "border-emerald/20 bg-emerald/5 text-deep"
          }`}
        >
          <p className="mb-1 text-xs font-bold uppercase tracking-wide">
            {isWarning ? "⚠️ Important" : "📌 Note"}
          </p>
          {block.content?.text}
        </div>
      );
    }

    case "QUESTION":
      return (
        <div className="rounded-xl2 border border-emeraldLight/40 bg-white px-5 py-4 shadow-card">
          <p className="mb-1 text-xs font-bold uppercase tracking-wide text-emerald">🤔 Reflect</p>
          <p className="text-sm leading-relaxed text-ink/80">{block.content?.text}</p>
        </div>
      );

    default:
      return null;
  }
}
