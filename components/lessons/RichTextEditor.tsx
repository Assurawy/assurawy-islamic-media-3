"use client";

import { useRef, useEffect } from "react";
import {
  Bold, Italic, Underline, List, ListOrdered, Quote,
  AlignLeft, AlignCenter, AlignRight, Heading2, Heading3, Pilcrow,
} from "lucide-react";

/**
 * A lightweight WhatsApp/Telegram-style formatting toolbar over a
 * contentEditable region, using the browser's built-in execCommand. Kept
 * deliberately dependency-free (no TipTap/Slate/Quill) to avoid pulling in
 * a large new library for a fairly small formatting surface — bold,
 * italic, underline, headings, lists, quote, alignment covers everything
 * the spec asks for.
 *
 * Output is raw HTML from the contentEditable region — the server
 * sanitizes it (see lib/lesson-blocks.ts) before it's ever stored, so it's
 * safe to treat the client output as untrusted.
 */
export default function RichTextEditor({
  value,
  onChange,
}: {
  value: string;
  onChange: (html: string) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const isFirstRender = useRef(true);

  // Only push `value` into the DOM on first mount / external reset — after
  // that the contentEditable region owns its own DOM, and re-syncing on
  // every keystroke would fight the browser's cursor position.
  useEffect(() => {
    if (isFirstRender.current && ref.current) {
      ref.current.innerHTML = value || "<p></p>";
      isFirstRender.current = false;
    }
  }, [value]);

  function exec(command: string, arg?: string) {
    ref.current?.focus();
    document.execCommand(command, false, arg);
    handleInput();
  }

  function handleInput() {
    if (ref.current) onChange(ref.current.innerHTML);
  }

  const buttons: Array<{ icon: any; title: string; onClick: () => void }> = [
    { icon: Bold, title: "Bold", onClick: () => exec("bold") },
    { icon: Italic, title: "Italic", onClick: () => exec("italic") },
    { icon: Underline, title: "Underline", onClick: () => exec("underline") },
    { icon: Heading2, title: "Heading", onClick: () => exec("formatBlock", "h2") },
    { icon: Heading3, title: "Subheading", onClick: () => exec("formatBlock", "h3") },
    { icon: Pilcrow, title: "Paragraph", onClick: () => exec("formatBlock", "p") },
    { icon: List, title: "Bullet list", onClick: () => exec("insertUnorderedList") },
    { icon: ListOrdered, title: "Numbered list", onClick: () => exec("insertOrderedList") },
    { icon: Quote, title: "Quote", onClick: () => exec("formatBlock", "blockquote") },
    { icon: AlignLeft, title: "Align left", onClick: () => exec("justifyLeft") },
    { icon: AlignCenter, title: "Align center", onClick: () => exec("justifyCenter") },
    { icon: AlignRight, title: "Align right", onClick: () => exec("justifyRight") },
  ];

  return (
    <div className="overflow-hidden rounded-lg border border-deep/15">
      <div className="flex flex-wrap gap-0.5 border-b border-deep/10 bg-cream/60 p-1.5">
        {buttons.map(({ icon: Icon, title, onClick }) => (
          <button
            key={title}
            type="button"
            title={title}
            onMouseDown={(e) => e.preventDefault()} // keep focus/selection in the editable region
            onClick={onClick}
            className="rounded-md p-1.5 text-ink/60 hover:bg-emerald/10 hover:text-emerald"
          >
            <Icon className="h-4 w-4" />
          </button>
        ))}
      </div>
      <div
        ref={ref}
        contentEditable
        onInput={handleInput}
        dir="auto"
        className="prose-block min-h-[140px] px-3 py-2.5 text-sm leading-relaxed text-ink/80 focus:outline-none [&_blockquote]:border-l-4 [&_blockquote]:border-gold [&_blockquote]:pl-3 [&_blockquote]:italic [&_h2]:font-display [&_h2]:text-lg [&_h2]:font-bold [&_h2]:text-deep [&_h3]:font-display [&_h3]:text-base [&_h3]:font-bold [&_h3]:text-deep [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5"
      />
    </div>
  );
}
