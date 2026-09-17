"use client";

import { FileText, ExternalLink, Paperclip } from "lucide-react";
import { LessonImage } from "./ImageLightbox";

const IMAGE_EXT = ["jpg", "jpeg", "png", "webp", "gif"];
const PDF_EXT = ["pdf"];

export function classifyFile(fileUrl: string): "image" | "pdf" | "file" {
  const ext = fileUrl.split(".").pop()?.toLowerCase().split("?")[0] ?? "";
  if (IMAGE_EXT.includes(ext)) return "image";
  if (PDF_EXT.includes(ext)) return "pdf";
  return "file";
}

/**
 * Renders one attachment appropriately for its type — used by both the
 * student lesson page and the admin/teacher lesson editor's attachment
 * list, replacing the old "📎 filename.png" plain-link treatment.
 *
 * Images: inline preview + fullscreen zoom viewer (LessonImage).
 * PDFs: an inline preview card (native browser PDF viewer via <iframe>,
 *   which degrades gracefully to a download prompt on browsers/mobile
 *   OSes that can't render PDFs inline) plus an explicit "Open" link.
 * Everything else: unchanged — a plain download link.
 */
export function AttachmentViewer({ fileName, fileUrl }: { fileName: string; fileUrl: string }) {
  const kind = classifyFile(fileUrl);

  if (kind === "image") {
    return <LessonImage src={fileUrl} alt={fileName} />;
  }

  if (kind === "pdf") {
    return (
      <div className="overflow-hidden rounded-xl2 border border-deep/10 bg-white shadow-card">
        <div className="flex items-center justify-between border-b border-deep/10 bg-cream/60 px-3 py-2">
          <span className="flex items-center gap-1.5 truncate text-xs font-semibold text-deep">
            <FileText className="h-3.5 w-3.5 shrink-0" />
            {fileName}
          </span>
          <a
            href={fileUrl}
            target="_blank"
            rel="noreferrer"
            className="flex shrink-0 items-center gap-1 text-xs font-medium text-emerald hover:text-deep"
          >
            Open <ExternalLink className="h-3 w-3" />
          </a>
        </div>
        {/* Native browser PDF viewer. Some mobile browsers (notably iOS
            Safari in certain versions) don't render PDFs in an iframe and
            will just show blank — the "Open" link above is the fallback
            for a student in that situation. */}
        <iframe src={fileUrl} title={fileName} className="h-[70vh] w-full sm:h-[500px]" />
      </div>
    );
  }

  return (
    <a
      href={fileUrl}
      target="_blank"
      rel="noreferrer"
      className="focus-ring flex items-center gap-1.5 text-sm font-medium text-emerald hover:text-deep"
    >
      <Paperclip className="h-3.5 w-3.5" /> {fileName}
    </a>
  );
}
