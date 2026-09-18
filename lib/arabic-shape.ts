/**
 * Minimal Arabic contextual-form shaper for use with pdf-lib.
 *
 * pdf-lib (and the fontkit engine it uses for embedded fonts) draws a
 * string as a plain left-to-right sequence of glyphs — it does not run
 * the Arabic joining algorithm and does not do bidi reordering. Drawn
 * as-is, Arabic text comes out with every letter in its isolated form,
 * in the wrong (LTR) order, which is illegible.
 *
 * shapeArabic() fixes this in two steps:
 *  1. Replace every Arabic base letter with the correct contextual
 *     presentation-form codepoint (isolated / initial / medial / final)
 *     from the Unicode "Arabic Presentation Forms-B" block, based on
 *     which neighbours it joins with. The lookup table below was
 *     generated directly from the Unicode Character Database
 *     (UnicodeData.txt decomposition field), not hand-typed, so the
 *     codepoints are exact.
 *  2. Reverse the whole run so it can be drawn with an ordinary
 *     left-to-right `drawText` call and still come out visually
 *     right-to-left.
 *
 * This only needs to run once, at PDF-generation time, on the fixed
 * template strings used on the certificate — not on arbitrary live
 * input — so a full bidi/shaping engine (Harfbuzz etc.) would be
 * overkill. It covers the 28 standard Arabic letters, hamza forms, and
 * the lam-alef ligature, which is everything Modern Standard Arabic
 * certificate text needs.
 *
 * The font used to draw the shaped output MUST include the Arabic
 * Presentation Forms-B block — DejaVu Sans (public/fonts/DejaVuSans.ttf,
 * embedded in lib/certificate-pdf.ts) does.
 */

// base codepoint -> [isolated, initial, medial, final] (0 = form not defined)
const FORMS: Record<number, [number, number, number, number]> = {
  0x621: [0xfe80, 0, 0, 0],
  0x622: [0xfe81, 0, 0, 0xfe82],
  0x623: [0xfe83, 0, 0, 0xfe84],
  0x624: [0xfe85, 0, 0, 0xfe86],
  0x625: [0xfe87, 0, 0, 0xfe88],
  0x626: [0xfe89, 0xfe8b, 0xfe8c, 0xfe8a],
  0x627: [0xfe8d, 0, 0, 0xfe8e],
  0x628: [0xfe8f, 0xfe91, 0xfe92, 0xfe90],
  0x629: [0xfe93, 0, 0, 0xfe94],
  0x62a: [0xfe95, 0xfe97, 0xfe98, 0xfe96],
  0x62b: [0xfe99, 0xfe9b, 0xfe9c, 0xfe9a],
  0x62c: [0xfe9d, 0xfe9f, 0xfea0, 0xfe9e],
  0x62d: [0xfea1, 0xfea3, 0xfea4, 0xfea2],
  0x62e: [0xfea5, 0xfea7, 0xfea8, 0xfea6],
  0x62f: [0xfea9, 0, 0, 0xfeaa],
  0x630: [0xfeab, 0, 0, 0xfeac],
  0x631: [0xfead, 0, 0, 0xfeae],
  0x632: [0xfeaf, 0, 0, 0xfeb0],
  0x633: [0xfeb1, 0xfeb3, 0xfeb4, 0xfeb2],
  0x634: [0xfeb5, 0xfeb7, 0xfeb8, 0xfeb6],
  0x635: [0xfeb9, 0xfebb, 0xfebc, 0xfeba],
  0x636: [0xfebd, 0xfebf, 0xfec0, 0xfebe],
  0x637: [0xfec1, 0xfec3, 0xfec4, 0xfec2],
  0x638: [0xfec5, 0xfec7, 0xfec8, 0xfec6],
  0x639: [0xfec9, 0xfecb, 0xfecc, 0xfeca],
  0x63a: [0xfecd, 0xfecf, 0xfed0, 0xfece],
  0x641: [0xfed1, 0xfed3, 0xfed4, 0xfed2],
  0x642: [0xfed5, 0xfed7, 0xfed8, 0xfed6],
  0x643: [0xfed9, 0xfedb, 0xfedc, 0xfeda],
  0x644: [0xfedd, 0xfedf, 0xfee0, 0xfede],
  0x645: [0xfee1, 0xfee3, 0xfee4, 0xfee2],
  0x646: [0xfee5, 0xfee7, 0xfee8, 0xfee6],
  0x647: [0xfee9, 0xfeeb, 0xfeec, 0xfeea],
  0x648: [0xfeed, 0, 0, 0xfeee],
  0x649: [0xfeef, 0xfbe8, 0xfbe9, 0xfef0],
  0x64a: [0xfef1, 0xfef3, 0xfef4, 0xfef2],
};

// Lam (U+0644) followed directly by one of these alef variants ligates
// into a single glyph — base alef codepoint -> [isolated, final] ligature.
const LAM_ALEF_LIGATURES: Record<number, [number, number]> = {
  0x627: [0xfefb, 0xfefc], // ﻻ / ﻼ
  0x622: [0xfef5, 0xfef6], // ﻵ / ﻶ
  0x623: [0xfef7, 0xfef8], // ﻷ / ﻸ
  0x625: [0xfef9, 0xfefa], // ﻹ / ﻺ
};

function joiningKind(cp: number): "dual" | "right" | "isolated_only" | "none" {
  const forms = FORMS[cp];
  if (!forms) return "none";
  const [, initial, medial, final] = forms;
  if (initial && medial && final) return "dual";
  if (final) return "right";
  return "isolated_only";
}

const canJoinNext = (cp: number) => joiningKind(cp) === "dual";
const canJoinPrev = (cp: number) => {
  const kind = joiningKind(cp);
  return kind === "dual" || kind === "right";
};

/**
 * Reshapes a logical-order Arabic string into a string of presentation-
 * form codepoints in visual (left-to-right-drawable) order. Non-Arabic
 * characters (spaces, digits, Latin, punctuation) pass through
 * unchanged and keep their position in the reversed run, which is
 * correct for short, single-direction certificate lines.
 */
export function shapeArabic(text: string): string {
  const cps = Array.from(text).map((c) => c.codePointAt(0) as number);
  const n = cps.length;
  const out: number[] = [];

  let i = 0;
  while (i < n) {
    const cp = cps[i];
    const kind = joiningKind(cp);

    if (kind === "none") {
      out.push(cp);
      i += 1;
      continue;
    }

    const prevCp = i > 0 ? cps[i - 1] : null;
    const joinsFromPrev = prevCp != null && canJoinNext(prevCp) && canJoinPrev(cp);

    // Lam-alef ligature: consumes two input codepoints, produces one glyph.
    if (cp === 0x644 && i + 1 < n) {
      const lig = LAM_ALEF_LIGATURES[cps[i + 1]];
      if (lig) {
        out.push(joinsFromPrev ? lig[1] : lig[0]);
        i += 2;
        continue;
      }
    }

    const nextCp = i + 1 < n ? cps[i + 1] : null;
    const joinsToNext = nextCp != null && canJoinNext(cp) && canJoinPrev(nextCp);

    const forms = FORMS[cp];
    let formCp: number;
    if (joinsFromPrev && joinsToNext && forms[2]) formCp = forms[2]; // medial
    else if (joinsFromPrev && forms[3]) formCp = forms[3]; // final
    else if (joinsToNext && forms[1]) formCp = forms[1]; // initial
    else formCp = forms[0] || cp; // isolated

    out.push(formCp);
    i += 1;
  }

  // A pure RTL run's visual (left-to-right-drawable) order is the
  // reverse of its logical order.
  out.reverse();
  return out.map((cp) => String.fromCodePoint(cp)).join("");
}
