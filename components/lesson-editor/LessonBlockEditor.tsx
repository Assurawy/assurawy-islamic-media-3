"use client";

import { useEffect, useState, useCallback } from "react";
import { Badge } from "@/components/dashboard/UI";
import RichTextEditor from "@/components/lessons/RichTextEditor";
import BlockRenderer, { type ContentBlock } from "@/components/lessons/BlockRenderer";
import { uploadFileToStorage } from "@/lib/upload-client";

type BlockType = "RICH_TEXT" | "BILINGUAL" | "IMAGE" | "QUOTE" | "NOTE" | "QUESTION";

const BLOCK_TYPE_LABELS: Record<BlockType, string> = {
  RICH_TEXT: "📝 Rich text",
  BILINGUAL: "🕌 Arabic + Hausa",
  IMAGE: "🖼️ Image",
  QUOTE: "❝ Quote",
  NOTE: "📌 Important note",
  QUESTION: "🤔 Reflection question",
};

/**
 * The lesson content block editor — teachers/admins build a lesson as an
 * ordered sequence of typed blocks (see lib/lesson-blocks.ts for the
 * content shape each type requires). New/edited blocks are drafts until
 * "Publish" is pressed, so students never see a half-written lesson.
 *
 * Sits inside the expanded LessonRow in app/teacher/courses/[id]/page.tsx,
 * below the existing video/audio/attachment controls — this is additive to
 * the lesson's existing video/audio/plain-content fields, not a replacement.
 */
export default function LessonBlockEditor({ lessonId }: { lessonId: string }) {
  const [blocks, setBlocks] = useState<ContentBlock[]>([]);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState<"edit" | "preview">("edit");
  const [addingType, setAddingType] = useState<BlockType | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [publishing, setPublishing] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    fetch(`/api/lessons/${lessonId}/blocks?preview=1`)
      .then((r) => r.json())
      .then((data) => setBlocks(data.blocks ?? []))
      .catch(() => setError("Could not load blocks."))
      .finally(() => setLoading(false));
  }, [lessonId]);

  useEffect(() => {
    load();
  }, [load]);

  const draftCount = blocks.filter((b) => !b.published).length;

  async function createBlock(type: BlockType, content: Record<string, unknown>) {
    setError(null);
    const res = await fetch(`/api/lessons/${lessonId}/blocks`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type, content }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Could not add block.");
      return;
    }
    setAddingType(null);
    load();
  }

  async function updateBlock(blockId: string, content: Record<string, unknown>) {
    setError(null);
    const res = await fetch(`/api/lessons/${lessonId}/blocks/${blockId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Could not save block.");
      return;
    }
    setEditingId(null);
    load();
  }

  async function deleteBlock(blockId: string) {
    if (!confirm("Delete this block?")) return;
    await fetch(`/api/lessons/${lessonId}/blocks/${blockId}`, { method: "DELETE" }).catch(() => {});
    load();
  }

  async function move(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= blocks.length) return;
    const reordered = [...blocks];
    [reordered[index], reordered[target]] = [reordered[target], reordered[index]];
    setBlocks(reordered); // optimistic
    await fetch(`/api/lessons/${lessonId}/blocks/reorder`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ blockIds: reordered.map((b) => b.id) }),
    }).catch(() => {});
    load();
  }

  async function publish() {
    setPublishing(true);
    await fetch(`/api/lessons/${lessonId}/blocks/publish`, { method: "POST" }).catch(() => {});
    setPublishing(false);
    load();
  }

  return (
    <div className="rounded-lg border border-deep/10 bg-white p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-deep">
          📖 Lesson content blocks
          {draftCount > 0 && (
            <span className="ml-2 font-normal normal-case text-amber-600">
              ({draftCount} unpublished)
            </span>
          )}
        </p>
        <div className="flex items-center gap-2">
          <div className="flex overflow-hidden rounded-full border border-deep/15 text-xs font-semibold">
            <button
              onClick={() => setMode("edit")}
              className={`px-3 py-1 ${mode === "edit" ? "bg-deep text-white" : "text-deep"}`}
            >
              Edit
            </button>
            <button
              onClick={() => setMode("preview")}
              className={`px-3 py-1 ${mode === "preview" ? "bg-deep text-white" : "text-deep"}`}
            >
              Preview
            </button>
          </div>
          {draftCount > 0 && (
            <button
              onClick={publish}
              disabled={publishing}
              className="focus-ring rounded-full bg-emerald px-3 py-1 text-xs font-semibold text-white hover:bg-deep disabled:opacity-60"
            >
              {publishing ? "Publishing…" : `Publish (${draftCount})`}
            </button>
          )}
        </div>
      </div>

      {error && <p className="mb-2 text-xs text-red-600">{error}</p>}

      {loading ? (
        <p className="text-xs text-ink/45">Loading blocks…</p>
      ) : mode === "preview" ? (
        blocks.length === 0 ? (
          <p className="text-xs text-ink/45">No blocks yet — students will see the video/audio/legacy content only.</p>
        ) : (
          <BlockRenderer blocks={blocks} />
        )
      ) : (
        <div className="space-y-3">
          {blocks.map((block, i) =>
            editingId === block.id ? (
              <BlockComposer
                key={block.id}
                type={block.type}
                initial={block.content}
                onCancel={() => setEditingId(null)}
                onSubmit={(content) => updateBlock(block.id, content)}
              />
            ) : (
              <div key={block.id} className="rounded-lg border border-deep/10 p-3">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 text-xs font-semibold text-deep">
                    {BLOCK_TYPE_LABELS[block.type]}
                    <Badge tone={block.published ? "emerald" : "gold"}>
                      {block.published ? "Published" : "Draft"}
                    </Badge>
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => move(i, -1)}
                      disabled={i === 0}
                      title="Move up"
                      className="rounded p-1 text-xs text-ink/50 hover:text-deep disabled:opacity-30"
                    >
                      ↑
                    </button>
                    <button
                      onClick={() => move(i, 1)}
                      disabled={i === blocks.length - 1}
                      title="Move down"
                      className="rounded p-1 text-xs text-ink/50 hover:text-deep disabled:opacity-30"
                    >
                      ↓
                    </button>
                    <button
                      onClick={() => setEditingId(block.id)}
                      className="rounded p-1 text-xs font-semibold text-emerald hover:text-deep"
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => deleteBlock(block.id)}
                      className="rounded p-1 text-xs font-semibold text-red-500 hover:text-red-700"
                    >
                      Delete
                    </button>
                  </div>
                </div>
                <div className="pointer-events-none opacity-90">
                  <BlockRenderer blocks={[block]} />
                </div>
              </div>
            )
          )}

          {addingType ? (
            <BlockComposer
              type={addingType}
              initial={{}}
              onCancel={() => setAddingType(null)}
              onSubmit={(content) => createBlock(addingType, content)}
            />
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {(Object.keys(BLOCK_TYPE_LABELS) as BlockType[]).map((type) => (
                <button
                  key={type}
                  onClick={() => setAddingType(type)}
                  className="focus-ring rounded-full border border-deep/15 px-3 py-1.5 text-xs font-semibold text-deep hover:border-emerald hover:text-emerald"
                >
                  + {BLOCK_TYPE_LABELS[type]}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function BlockComposer({
  type,
  initial,
  onSubmit,
  onCancel,
}: {
  type: BlockType;
  initial: Record<string, any>;
  onSubmit: (content: Record<string, unknown>) => void;
  onCancel: () => void;
}) {
  const [richHtml, setRichHtml] = useState(initial?.html ?? "<p></p>");
  const [arabic, setArabic] = useState(initial?.arabic ?? "");
  const [hausa, setHausa] = useState(initial?.hausa ?? "");
  const [fileUrl, setFileUrl] = useState(initial?.fileUrl ?? "");
  const [caption, setCaption] = useState(initial?.caption ?? "");
  const [text, setText] = useState(initial?.text ?? "");
  const [attribution, setAttribution] = useState(initial?.attribution ?? "");
  const [style, setStyle] = useState<"info" | "warning">(initial?.style === "warning" ? "warning" : "info");
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  async function handleImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setUploadError(null);
    try {
      const { fileUrl: url } = await uploadFileToStorage(file);
      setFileUrl(url);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploading(false);
    }
  }

  function submit() {
    if (type === "RICH_TEXT") return onSubmit({ html: richHtml });
    if (type === "BILINGUAL") return onSubmit({ arabic, hausa });
    if (type === "IMAGE") return onSubmit({ fileUrl, caption });
    if (type === "QUOTE") return onSubmit({ text, attribution });
    if (type === "NOTE") return onSubmit({ text, style });
    if (type === "QUESTION") return onSubmit({ text });
  }

  return (
    <div className="rounded-lg border border-emerald/30 bg-emerald/5 p-3">
      <p className="mb-2 text-xs font-semibold text-deep">{BLOCK_TYPE_LABELS[type]}</p>

      {type === "RICH_TEXT" && <RichTextEditor value={richHtml} onChange={setRichHtml} />}

      {type === "BILINGUAL" && (
        <div className="space-y-2">
          <textarea
            dir="rtl"
            value={arabic}
            onChange={(e) => setArabic(e.target.value)}
            placeholder="النص العربي..."
            rows={2}
            className="w-full rounded-lg border border-deep/15 px-3 py-2 text-right font-arabic text-lg focus:border-emerald focus:outline-none"
          />
          <textarea
            dir="ltr"
            value={hausa}
            onChange={(e) => setHausa(e.target.value)}
            placeholder="Bayani a Hausa..."
            rows={2}
            className="w-full rounded-lg border border-deep/15 px-3 py-2 text-sm focus:border-emerald focus:outline-none"
          />
        </div>
      )}

      {type === "IMAGE" && (
        <div className="space-y-2">
          {fileUrl ? (
            <div className="flex items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={fileUrl} alt="" className="h-20 w-20 rounded-lg object-cover" />
              <button
                onClick={() => setFileUrl("")}
                className="text-xs font-semibold text-red-500 hover:text-red-700"
              >
                Remove
              </button>
            </div>
          ) : (
            <label className="focus-ring inline-flex cursor-pointer items-center gap-2 rounded-full border border-deep/15 px-3 py-1.5 text-xs font-semibold text-deep hover:border-gold">
              {uploading ? "Uploading…" : "＋ Upload image"}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                disabled={uploading}
                onChange={handleImageUpload}
              />
            </label>
          )}
          {uploadError && <p className="text-xs text-red-600">{uploadError}</p>}
          <input
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            placeholder="Caption (optional)"
            className="w-full rounded-lg border border-deep/15 px-3 py-2 text-sm focus:border-emerald focus:outline-none"
          />
        </div>
      )}

      {type === "QUOTE" && (
        <div className="space-y-2">
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Quote text..."
            rows={2}
            dir="auto"
            className="w-full rounded-lg border border-deep/15 px-3 py-2 text-sm focus:border-emerald focus:outline-none"
          />
          <input
            value={attribution}
            onChange={(e) => setAttribution(e.target.value)}
            placeholder="Attribution (optional) — e.g. Surah Al-Fatihah, 1:1"
            className="w-full rounded-lg border border-deep/15 px-3 py-2 text-sm focus:border-emerald focus:outline-none"
          />
        </div>
      )}

      {(type === "NOTE" || type === "QUESTION") && (
        <div className="space-y-2">
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={type === "NOTE" ? "Important note..." : "Reflection question..."}
            rows={2}
            dir="auto"
            className="w-full rounded-lg border border-deep/15 px-3 py-2 text-sm focus:border-emerald focus:outline-none"
          />
          {type === "NOTE" && (
            <select
              value={style}
              onChange={(e) => setStyle(e.target.value as "info" | "warning")}
              className="rounded-lg border border-deep/15 px-3 py-1.5 text-xs focus:border-emerald focus:outline-none"
            >
              <option value="info">📌 Info style</option>
              <option value="warning">⚠️ Warning style</option>
            </select>
          )}
        </div>
      )}

      <div className="mt-3 flex gap-2">
        <button
          onClick={submit}
          className="focus-ring rounded-full bg-emerald px-4 py-1.5 text-xs font-semibold text-white hover:bg-deep"
        >
          Save block
        </button>
        <button
          onClick={onCancel}
          className="focus-ring rounded-full border border-deep/15 px-4 py-1.5 text-xs font-semibold text-ink/60 hover:border-red-300 hover:text-red-600"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}
