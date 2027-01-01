/**
 * Arabic presentation-form shaping for pdf-lib.
 *
 * pdf-lib does not apply OpenType Arabic shaping or the Unicode bidi
 * algorithm. The certificate renderer therefore shapes Arabic glyphs,
 * preserves combining-mark clusters, and reorders simple RTL/LTR runs.
 * Arabic-only phrases and mixed Arabic/Latin names are supported; all
 * other text is kept as independent LTR runs.
 *
 * Amiri Regular/Bold are embedded by lib/certificate-pdf.ts. This helper
 * supplies presentation forms and a conservative visual-order pass because
 * pdf-lib does not run OpenType shaping or the Unicode BiDi algorithm.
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

const isArabicMark = (cp: number) =>
  (cp >= 0x064b && cp <= 0x065f) || cp === 0x0670 ||
  (cp >= 0x06d6 && cp <= 0x06ed);

const isArabicBase = (cp: number) => FORMS[cp] !== undefined ||
  (cp >= 0x0750 && cp <= 0x077f) || (cp >= 0x08a0 && cp <= 0x08ff);
const isLatinOrDigit = (cp: number) =>
  (cp >= 0x0030 && cp <= 0x0039) ||
  (cp >= 0x0041 && cp <= 0x005a) ||
  (cp >= 0x0061 && cp <= 0x007a) ||
  (cp >= 0x00c0 && cp <= 0x024f);

function shapeArabicRun(run: string): string {
  const cps = Array.from(run).map((character) => character.codePointAt(0) as number);
  const clusters: number[][] = [];
  let index = 0;

  while (index < cps.length) {
    const cp = cps[index];
    if (isArabicMark(cp)) {
      if (clusters.length) clusters[clusters.length - 1].push(cp);
      else clusters.push([cp]);
      index += 1;
      continue;
    }

    const previous = index > 0
      ? (() => { let p = index - 1; while (p >= 0 && isArabicMark(cps[p])) p -= 1; return p >= 0 ? cps[p] : null; })()
      : null;
    let nextIndex = index + 1;
    while (nextIndex < cps.length && isArabicMark(cps[nextIndex])) nextIndex += 1;
    const next = nextIndex < cps.length ? cps[nextIndex] : null;

    const joinsFromPrev = previous !== null && canJoinNext(previous) && canJoinPrev(cp);
    const joinsToNext = next !== null && canJoinNext(cp) && canJoinPrev(next);

    if (cp === 0x644 && nextIndex === index + 1 && next !== null) {
      const ligature = LAM_ALEF_LIGATURES[next];
      if (ligature) {
        clusters.push([joinsFromPrev ? ligature[1] : ligature[0]]);
        index = nextIndex + 1;
        continue;
      }
    }

    const forms = FORMS[cp];
    let shaped = cp;
    if (forms) {
      if (joinsFromPrev && joinsToNext && forms[2]) shaped = forms[2];
      else if (joinsFromPrev && forms[3]) shaped = forms[3];
      else if (joinsToNext && forms[1]) shaped = forms[1];
      else shaped = forms[0] || cp;
    }
    const cluster = [shaped];
    for (let markIndex = index + 1; markIndex < nextIndex; markIndex += 1) {
      cluster.push(cps[markIndex]);
    }
    clusters.push(cluster);
    index = nextIndex;
  }

  return clusters.reverse().flat().map((cp) => String.fromCodePoint(cp)).join("");
}

/**
 * Shapes Arabic and applies a conservative bidirectional run reorder for
 * certificate text. Arabic glyph clusters are joined and reversed as a
 * unit; Latin letters and digits retain their internal order. Certificate
 * templates keep Arabic phrases separate wherever possible, but this also
 * supports common mixed runs such as Arabic names followed by a year.
 */
export function shapeArabic(text: string): string {
  const characters = Array.from(text);
  const runs: Array<{ direction: "rtl" | "ltr"; value: string }> = [];
  let direction: "rtl" | "ltr" | null = null;
  let value = "";
  let baseDirection: "rtl" | "ltr" | null = null;

  for (const character of characters) {
    const cp = character.codePointAt(0) as number;
    const nextDirection = isArabicBase(cp) || isArabicMark(cp)
      ? "rtl"
      : isLatinOrDigit(cp) ? "ltr" : null;

    if (nextDirection && !baseDirection) baseDirection = nextDirection;
    if (nextDirection && direction && nextDirection !== direction) {
      runs.push({ direction, value });
      value = "";
      direction = nextDirection;
    } else if (nextDirection && !direction) {
      direction = nextDirection;
    }
    value += character;
  }
  if (value) runs.push({ direction: direction || baseDirection || "ltr", value });

  const ordered = baseDirection === "rtl" ? runs.reverse() : runs;
  return ordered.map((run) => run.direction === "rtl" ? shapeArabicRun(run.value) : run.value).join("");
}
