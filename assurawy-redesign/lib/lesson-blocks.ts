/**
 * Content block types for the lesson rich-content system. Each type has a
 * fixed `content` shape; validateBlockContent() is the one place that
 * enforces it, called from every block API route so the shape can never
 * drift between create/update.
 */
import sanitizeHtml from "sanitize-html";

export const BLOCK_TYPES = ["RICH_TEXT", "BILINGUAL", "IMAGE", "QUOTE", "NOTE", "QUESTION"] as const;
export type BlockType = (typeof BLOCK_TYPES)[number];

// Toolbar-producible tags only — no <script>, no event handler attributes,
// no iframes. DOMPurify strips everything else regardless, this is just
// the intentional allowlist for what the editor toolbar can produce.
const RICH_TEXT_ALLOWED_TAGS = [
  "p", "br", "strong", "b", "em", "i", "u", "h2", "h3",
  "ul", "ol", "li", "blockquote", "div", "span",
];
const RICH_TEXT_ALLOWED_ATTR = ["style", "dir"]; // style: text-align only, enforced by the editor's toolbar

function sanitizeRichText(html: string): string {  return sanitizeHtml(html, {    allowedTags: RICH_TEXT_ALLOWED_TAGS,    allowedAttributes: {      "*": RICH_TEXT_ALLOWED_ATTR,    },  });}

export type ValidationResult = { ok: true; content: Record<string, unknown> } | { ok: false; error: string };

/**
 * Validates and normalizes a block's content for its type, sanitizing any
 * HTML fields. Returns the exact object to persist as `LessonContentBlock.content`.
 */
export function validateBlockContent(type: string, raw: any): ValidationResult {
  if (!BLOCK_TYPES.includes(type as BlockType)) {
    return { ok: false, error: `Unknown block type "${type}".` };
  }

  switch (type as BlockType) {
    case "RICH_TEXT": {
      if (typeof raw?.html !== "string" || !raw.html.trim()) {
        return { ok: false, error: "Rich text blocks need non-empty `html`." };
      }
      return { ok: true, content: { html: sanitizeRichText(raw.html) } };
    }

    case "BILINGUAL": {
      const arabic = typeof raw?.arabic === "string" ? raw.arabic.trim() : "";
      const hausa = typeof raw?.hausa === "string" ? raw.hausa.trim() : "";
      if (!arabic && !hausa) {
        return { ok: false, error: "Bilingual blocks need at least one of `arabic` or `hausa`." };
      }
      // Plain text, not HTML — rendered with whitespace-pre-wrap, so no
      // sanitization needed beyond it never being interpreted as markup.
      return { ok: true, content: { arabic, hausa } };
    }

    case "IMAGE": {
      if (typeof raw?.fileUrl !== "string" || !raw.fileUrl.trim()) {
        return { ok: false, error: "Image blocks need `fileUrl`." };
      }
      return {
        ok: true,
        content: {
          fileUrl: raw.fileUrl,
          caption: typeof raw?.caption === "string" ? raw.caption.slice(0, 300) : "",
        },
      };
    }

    case "QUOTE": {
      if (typeof raw?.text !== "string" || !raw.text.trim()) {
        return { ok: false, error: "Quote blocks need `text`." };
      }
      return {
        ok: true,
        content: {
          text: raw.text.slice(0, 2000),
          attribution: typeof raw?.attribution === "string" ? raw.attribution.slice(0, 200) : "",
        },
      };
    }

    case "NOTE": {
      if (typeof raw?.text !== "string" || !raw.text.trim()) {
        return { ok: false, error: "Note blocks need `text`." };
      }
      const style = raw?.style === "warning" ? "warning" : "info";
      return { ok: true, content: { text: raw.text.slice(0, 2000), style } };
    }

    case "QUESTION": {
      if (typeof raw?.text !== "string" || !raw.text.trim()) {
        return { ok: false, error: "Question blocks need `text`." };
      }
      return { ok: true, content: { text: raw.text.slice(0, 1000) } };
    }
  }
}
