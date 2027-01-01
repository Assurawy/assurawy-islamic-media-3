import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage, type PDFImage } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import fs from "fs/promises";
import path from "path";
import { shapeArabic } from "./arabic-shape";

export const CERTIFICATE_TEMPLATE_IDS = [
  "classic-emerald",
  "royal-midnight",
  "minimal-editorial",
  "andalusian-arch",
  "ivory-crest",
  "obsidian-gold",
] as const;
export type CertificateTemplateId = (typeof CERTIFICATE_TEMPLATE_IDS)[number];
type CertificateType = "COURSE" | "LEVEL" | "PROGRAM";

type CertificateData = {
  studentName: string;
  courseTitle: string;
  certificateNo: string;
  issuedAt: Date;
  type?: CertificateType;
  templateId?: string;
  templateBackgroundUrl?: string;
  certificateTitle?: string;
  programTitle?: string;
  arabicTitle?: string;
  congratulatoryMessage?: string;
  verifyUrl?: string;
  headOfAcademicsName?: string;
  directorName?: string;
  directorSignatureUrl?: string;
  logoUrl?: string;
  qrCodeUrl?: string;
  totalScore?: number;
  maxScore?: number;
  overallPercentage?: number;
  scoreRank?: number;
  scoreCohortSize?: number;
  scoreRemarks?: string;
  duaText?: string;
  organizationName?: string;
  tagline?: string;
  signatoryTitle?: string;
  signatoryOrg?: string;
};

const C = {
  emerald: rgb(0.055, 0.294, 0.212),
  deep: rgb(0.035, 0.17, 0.125),
  gold: rgb(0.77, 0.61, 0.27),
  paleGold: rgb(0.93, 0.85, 0.64),
  ivory: rgb(0.985, 0.974, 0.944),
  white: rgb(1, 1, 1),
  ink: rgb(0.12, 0.15, 0.14),
  muted: rgb(0.39, 0.42, 0.40),
  navy: rgb(0.055, 0.10, 0.19),
  charcoal: rgb(0.105, 0.12, 0.12),
  teal: rgb(0.08, 0.34, 0.34),
  stone: rgb(0.91, 0.89, 0.84),
};

const TEMPLATES: Record<CertificateTemplateId, {
  label: string; background: ReturnType<typeof rgb>; ink: ReturnType<typeof rgb>;
  accent: ReturnType<typeof rgb>; secondary: ReturnType<typeof rgb>;
}> = {
  "classic-emerald": { label: "Classic Emerald", background: C.ivory, ink: C.deep, accent: C.emerald, secondary: C.gold },
  "royal-midnight": { label: "Royal Midnight", background: rgb(0.975, 0.965, 0.925), ink: rgb(0.035, 0.075, 0.16), accent: rgb(0.035, 0.075, 0.16), secondary: rgb(0.78, 0.62, 0.30) },
  "minimal-editorial": { label: "Minimal Editorial", background: rgb(0.985, 0.988, 0.992), ink: rgb(0.13, 0.17, 0.23), accent: rgb(0.20, 0.31, 0.45), secondary: rgb(0.70, 0.75, 0.81) },
  "andalusian-arch": { label: "Andalusian Arch", background: rgb(0.975, 0.955, 0.90), ink: rgb(0.055, 0.19, 0.18), accent: rgb(0.035, 0.31, 0.30), secondary: rgb(0.73, 0.43, 0.22) },
  "ivory-crest": { label: "Ivory Crest", background: rgb(0.99, 0.965, 0.91), ink: rgb(0.24, 0.10, 0.16), accent: rgb(0.40, 0.13, 0.22), secondary: rgb(0.75, 0.59, 0.31) },
  "obsidian-gold": { label: "Obsidian Gold", background: rgb(0.975, 0.965, 0.93), ink: rgb(0.10, 0.105, 0.12), accent: rgb(0.10, 0.105, 0.12), secondary: rgb(0.82, 0.68, 0.39) },
};

const TITLES: Record<CertificateType, { en: string; ar: string; lead: string }> = {
  COURSE: { en: "CERTIFICATE OF COMPLETION", ar: "شهادة إتمام الدورة", lead: "for successfully completing the course of study" },
  LEVEL: { en: "CERTIFICATE OF LEVEL COMPLETION", ar: "شهادة إتمام المستوى", lead: "for successfully completing the level of study" },
  PROGRAM: { en: "CERTIFICATE OF PROGRAM COMPLETION", ar: "شهادة إتمام البرنامج", lead: "for successfully completing the program of study" },
};
const DEFAULT_WISH = "Barka da kammala karatu! Allah Ya sa albarka a ilimin da aka samu, Ya sa amfani gare shi da al'umma baki daya.";

function isLatinOnly(value: string): boolean {
  return Array.from(value).every((ch) => {
    const code = ch.codePointAt(0) || 0;
    return code <= 0x024f || /\s/.test(ch);
  });
}

function fitFontSize(text: string, font: PDFFont, maxWidth: number, startSize: number, minSize: number): number {
  let size = startSize;
  while (size > minSize && font.widthOfTextAtSize(text, size) > maxWidth) size -= 0.5;
  return size;
}

function wrapText(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const lines: string[] = [];
  let current = "";
  for (const word of text.trim().split(/\s+/)) {
    const next = current ? current + " " + word : word;
    if (current && font.widthOfTextAtSize(next, size) > maxWidth) {
      lines.push(current);
      current = word;
    } else current = next;
  }
  if (current) lines.push(current);
  return lines;
}
function centered(page: PDFPage, text: string, x: number, y: number, font: PDFFont, size: number, color: ReturnType<typeof rgb>) {
  const width = font.widthOfTextAtSize(text, size);
  page.drawText(text, { x: x - width / 2, y, font, size, color });
}
function centeredIn(page: PDFPage, text: string, left: number, right: number, y: number, font: PDFFont, size: number, color: ReturnType<typeof rgb>) {
  centered(page, text, (left + right) / 2, y, font, size, color);
}
function safeTemplate(value?: string): CertificateTemplateId {
  return CERTIFICATE_TEMPLATE_IDS.includes(value as CertificateTemplateId) ? value as CertificateTemplateId : "classic-emerald";
}
function drawBorder(page: PDFPage, template: CertificateTemplateId, w: number, h: number, accent: ReturnType<typeof rgb>, gold: ReturnType<typeof rgb>) {
  if (template === "minimal-editorial") {
    page.drawRectangle({ x: 22, y: 22, width: w - 44, height: h - 44, borderColor: C.charcoal, borderWidth: 0.8 });
    page.drawRectangle({ x: 38, y: 38, width: 7, height: h - 76, color: accent });
    page.drawLine({ start: { x: 62, y: h - 74 }, end: { x: w - 62, y: h - 74 }, thickness: 0.8, color: C.stone });
    return;
  }
  if (template === "royal-midnight") {
    page.drawRectangle({ x: 12, y: 12, width: w - 24, height: h - 24, borderColor: C.navy, borderWidth: 9 });
    page.drawRectangle({ x: 25, y: 25, width: w - 50, height: h - 50, borderColor: gold, borderWidth: 1.8 });
    page.drawRectangle({ x: 34, y: 34, width: w - 68, height: h - 68, borderColor: C.navy, borderWidth: 0.5 });
    return;
  }
  if (template === "andalusian-arch") {
    page.drawRectangle({ x: 17, y: 17, width: w - 34, height: h - 34, borderColor: accent, borderWidth: 4 });
    page.drawRectangle({ x: 29, y: 29, width: w - 58, height: h - 58, borderColor: gold, borderWidth: 1.2 });
    const cx = w / 2, base = h - 95, peak = h - 45;
    page.drawLine({ start: { x: 170, y: base }, end: { x: 170, y: base + 125 }, thickness: 1.5, color: gold });
    page.drawLine({ start: { x: 170, y: base + 125 }, end: { x: cx, y: peak }, thickness: 1.5, color: gold });
    page.drawLine({ start: { x: cx, y: peak }, end: { x: w - 170, y: base + 125 }, thickness: 1.5, color: gold });
    page.drawLine({ start: { x: w - 170, y: base + 125 }, end: { x: w - 170, y: base }, thickness: 1.5, color: gold });
    return;
  }
  if (template === "ivory-crest") {
    page.drawRectangle({ x: 20, y: 20, width: w - 40, height: h - 40, borderColor: gold, borderWidth: 1.5 });
    page.drawRectangle({ x: 29, y: 29, width: w - 58, height: h - 58, borderColor: accent, borderWidth: 2.5 });
    page.drawCircle({ x: w / 2, y: h / 2 + 12, size: 118, borderColor: gold, borderWidth: 0.65, opacity: 0.10 });
    page.drawCircle({ x: w / 2, y: h / 2 + 12, size: 104, borderColor: accent, borderWidth: 0.5, opacity: 0.08 });
    return;
  }
  if (template === "obsidian-gold") {
    page.drawRectangle({ x: 0, y: 0, width: 190, height: h, color: C.charcoal });
    page.drawRectangle({ x: 190, y: 0, width: 4, height: h, color: gold });
    page.drawRectangle({ x: 206, y: 20, width: w - 226, height: h - 40, borderColor: gold, borderWidth: 1.2 });
    return;
  }
  page.drawRectangle({ x: 14, y: 14, width: w - 28, height: h - 28, borderColor: accent, borderWidth: 5 });
  page.drawRectangle({ x: 27, y: 27, width: w - 54, height: h - 54, borderColor: gold, borderWidth: 1.5 });
  page.drawRectangle({ x: 34, y: 34, width: w - 68, height: h - 68, borderColor: gold, borderWidth: 0.45 });
  for (const [x, y] of [[34,34],[w-34,34],[34,h-34],[w-34,h-34]] as const) {
    page.drawCircle({ x, y, size: 13, borderColor: gold, borderWidth: 1 });
    page.drawCircle({ x, y, size: 2.5, color: gold });
  }
}
function drawQrPlaceholder(page: PDFPage, x: number, y: number, size: number, gold: ReturnType<typeof rgb>) {
  // A deliberately labelled placeholder, not a scannable QR code. The exact
  // verification URL is printed beside it until a QR encoder is bundled.
  page.drawRectangle({ x, y, width: size, height: size, color: C.white, borderColor: gold, borderWidth: 1 });
  const cell = size / 7;
  const pattern = [
    "1110111","1010101","1110111","0001000","1101110","0101010","1110011",
  ];
  pattern.forEach((line, row) => Array.from(line).forEach((bit, col) => {
    if (bit === "1") page.drawRectangle({ x: x + col * cell + 1, y: y + (6-row) * cell + 1, width: cell - 2, height: cell - 2, color: C.charcoal });
  }));
}
async function readOptionalPng(url: string | undefined, fallbackPath: string): Promise<Uint8Array | null> {
  const readLocal = async (localPath: string) =>
    new Uint8Array(await fs.readFile(path.join(process.cwd(), localPath)));
  try {
    if (url && url.startsWith("/") && !url.startsWith("//")) {
      return await readLocal(path.join("public", url.replace(/^\/+/, "")));
    }
    if (url) {
      const remote = new URL(url);
      const allowedHosts = (process.env.CERTIFICATE_ASSET_HOSTS || "")
        .split(",").map((host) => host.trim().toLowerCase()).filter(Boolean);
      if (remote.protocol === "https:" && allowedHosts.includes(remote.hostname.toLowerCase())) {
        const response = await fetch(remote, { signal: AbortSignal.timeout(5000), redirect: "error" });
        const type = response.headers.get("content-type") || "";
        const length = Number(response.headers.get("content-length") || 0);
        if (response.ok && type.toLowerCase().startsWith("image/png") && (!length || length <= 8 * 1024 * 1024)) {
          const bytes = new Uint8Array(await response.arrayBuffer());
          if (bytes.byteLength <= 8 * 1024 * 1024) return bytes;
        }
      }
    }
  } catch {
    // A missing, invalid, or unavailable optional asset must not break certificates.
  }
  try { return await readLocal(fallbackPath); } catch { return null; }
}

function normalizeTagline(value?: string): string {
  const normalized = value?.trim();
  if (!normalized || /designing da['’]wah/i.test(normalized)) return "Knowledge. Faith. Transformation.";
  return normalized;
}

function fontForText(value: string, latinFont: PDFFont, arabicFont: PDFFont): PDFFont {
  return isLatinOnly(value) ? latinFont : arabicFont;
}


function drawSealMedallion(
  page: PDFPage,
  cx: number,
  cy: number,
  logo: PDFImage | null,
  gold: ReturnType<typeof rgb>,
  paleGold: ReturnType<typeof rgb>,
  emerald: ReturnType<typeof rgb>,
  cream: ReturnType<typeof rgb>,
  display: PDFFont
) {
  page.drawSvgPath(
    "M -18 -16 L -28 -46 L -12 -38 L -4 -48 L 2 -18 Z",
    { x: cx, y: cy, color: gold }
  );
  page.drawSvgPath(
    "M 18 -16 L 28 -46 L 12 -38 L 4 -48 L -2 -18 Z",
    { x: cx, y: cy, color: gold }
  );
  for (let i = 0; i < 18; i++) {
    const angle = (i / 18) * Math.PI * 2;
    page.drawCircle({ x: cx + Math.cos(angle) * 31, y: cy + Math.sin(angle) * 31, size: 5.5, color: gold });
  }
  page.drawCircle({ x: cx, y: cy, size: 29, color: paleGold, borderColor: gold, borderWidth: 1.8 });
  page.drawCircle({ x: cx, y: cy, size: 23, color: emerald, borderColor: cream, borderWidth: 1.2 });
  if (logo) {
    const dims = logo.scaleToFit(30, 30);
    page.drawImage(logo, { x: cx - dims.width / 2, y: cy - dims.height / 2, width: dims.width, height: dims.height });
  } else {
    centered(page, "AIM", cx, cy - 4, display, 10, cream);
  }
}

function drawCourseCompletionBackground(
  page: PDFPage,
  width: number,
  height: number,
  navy: ReturnType<typeof rgb>,
  gold: ReturnType<typeof rgb>,
  paleGold: ReturnType<typeof rgb>,
  cream: ReturnType<typeof rgb>
) {
  page.drawRectangle({ x: 0, y: 0, width, height, color: cream });
  page.drawSvgPath("M 0 595 L 220 595 C 158 552 76 500 0 426 Z", { color: navy });
  page.drawSvgPath("M 842 595 L 622 595 C 684 552 766 500 842 426 Z", { color: navy });
  page.drawSvgPath("M 0 0 L 0 116 C 65 67 139 28 224 0 Z", { color: navy });
  page.drawSvgPath("M 842 0 L 842 116 C 777 67 703 28 618 0 Z", { color: navy });
  page.drawRectangle({ x: 12, y: 12, width: width - 24, height: height - 24, borderColor: gold, borderWidth: 1.25 });
  page.drawRectangle({ x: 20, y: 20, width: width - 40, height: height - 40, borderColor: paleGold, borderWidth: 0.45 });

  for (let i = 0; i < 9; i++) {
    const offset = i * 18;
    page.drawLine({ start: { x: 8 + offset, y: 446 }, end: { x: 94 + offset, y: 594 }, thickness: 0.55, color: paleGold, opacity: 0.42 });
    page.drawLine({ start: { x: width - 8 - offset, y: 446 }, end: { x: width - 94 - offset, y: 594 }, thickness: 0.55, color: paleGold, opacity: 0.42 });
    page.drawLine({ start: { x: 8 + offset, y: 8 }, end: { x: 94 + offset, y: 116 }, thickness: 0.5, color: paleGold, opacity: 0.35 });
    page.drawLine({ start: { x: width - 8 - offset, y: 8 }, end: { x: width - 94 - offset, y: 116 }, thickness: 0.5, color: paleGold, opacity: 0.35 });
  }

  for (const side of [-1, 1]) {
    const baseX = side < 0 ? 46 : width - 46;
    page.drawRectangle({ x: baseX - 4, y: 28, width: 8, height: 48, color: paleGold, opacity: 0.82 });
    page.drawSvgPath("M 0 0 L 0 12 C 0 25 16 25 16 12 L 16 0 Z", { x: baseX - 8, y: 75, color: paleGold, opacity: 0.82 });
    page.drawRectangle({ x: baseX - 2, y: 28, width: 4, height: 12, color: navy });
    const domeX = side < 0 ? 106 : width - 138;
    page.drawRectangle({ x: domeX, y: 28, width: 32, height: 24, color: paleGold, opacity: 0.82 });
    page.drawSvgPath("M 0 0 C 0 30 32 30 32 0 Z", { x: domeX, y: 52, color: paleGold, opacity: 0.82 });
    page.drawSvgPath("M 0 0 L 5 9 L 10 0 Z", { x: domeX + 11, y: 82, color: gold });
  }

  for (const side of [-1, 1]) {
    for (let i = 0; i < 7; i++) {
      const angle = (i / 6) * Math.PI * 0.82 + Math.PI * 0.08;
      const x = width / 2 + side * Math.cos(angle) * 55;
      const y = 66 + Math.sin(angle) * 38;
      page.drawEllipse({ x, y, xScale: 3.2, yScale: 8, color: gold, opacity: 0.78 });
    }
  }
}

function drawCourseCompletionLayout(args: {
  page: PDFPage; body: PDFFont; display: PDFFont; script: PDFFont;
  arabic: PDFFont; arabicBold: PDFFont;
  logo: PDFImage | null; signature: PDFImage | null; background: PDFImage | null;
  studentName: string; courseTitle: string; programTitle?: string;
  certificateNo: string; issuedAt: Date; certificateTitle?: string;
  congratulatoryMessage?: string; verifyUrl?: string;
  organizationName?: string; tagline?: string; signatoryTitle?: string; signatoryOrg?: string;
}) {
  const { page, body, display, script, arabic, arabicBold, logo, signature, background } = args;
  const { width: w, height: h } = page.getSize();
  const navy = rgb(0.039, 0.133, 0.224);
  const gold = rgb(0.788, 0.604, 0.180);
  const paleGold = rgb(0.906, 0.784, 0.431);
  const cream = rgb(0.988, 0.973, 0.933);
  const emerald = rgb(0.059, 0.361, 0.243);
  const ink = navy;
  const organization = (args.organizationName || "ASSURAWY ISLAMIC MEDIA").toUpperCase();
  const tagline = normalizeTagline(args.tagline);
  const signatoryOrg = args.signatoryOrg || "Assurawy Islamic Media";
  const date = args.issuedAt.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });

  if (background) {
    page.drawImage(background, { x: 0, y: 0, width: w, height: h });
  } else {
    drawCourseCompletionBackground(page, w, h, navy, gold, paleGold, cream);
  }

  if (logo && !background) page.drawImage(logo, { x: 264, y: 508, width: 48, height: 48 });
  page.drawLine({ start: { x: 324, y: 505 }, end: { x: 324, y: 559 }, thickness: 1.5, color: navy });
  centered(page, organization, 486, 535, display, 17, navy);
  centered(page, tagline, 486, 516, body, 9, navy);

  if (!background) {
    for (const side of [-1, 1]) {
      for (let i = 0; i < 5; i++) {
        const x = 205 + i * 10;
        const y = 425 + i * 4;
        page.drawEllipse({ x: side < 0 ? x : w - x, y, xScale: 4.5, yScale: 9, color: gold, opacity: 0.92 });
      }
    }
    page.drawRectangle({ x: 226, y: 408, width: 390, height: 48, color: navy, borderColor: gold, borderWidth: 2.2 });
    page.drawRectangle({ x: 232, y: 414, width: 378, height: 36, borderColor: paleGold, borderWidth: 0.8 });
  }
  centered(page, args.certificateTitle || "COURSE COMPLETION CERTIFICATE", w / 2, 425, display, 18, rgb(1, 1, 1));

  centered(page, "This is to certify that", w / 2, 377, body, 13, ink);
  const name = shapeArabic(args.studentName.trim());
  const nameFont = isLatinOnly(args.studentName) ? script : arabicBold;
  const nameSize = fitFontSize(name, nameFont, 650, isLatinOnly(args.studentName) ? 44 : 34, 22);
  centered(page, name, w / 2, 330, nameFont, nameSize, navy);
  page.drawLine({ start: { x: 155, y: 316 }, end: { x: 687, y: 316 }, thickness: 1.2, color: gold });
  centered(page, "has successfully completed the course", w / 2, 288, body, 12, ink);

  const course = shapeArabic(args.courseTitle);
  const courseFont = fontForText(args.courseTitle, display, arabicBold);
  const courseSize = fitFontSize(course, courseFont, 560, 21, 13);
  const courseWidth = courseFont.widthOfTextAtSize(course, courseSize);
  const badgeWidth = Math.max(240, Math.min(620, courseWidth + 72));
  const badgeX = (w - badgeWidth) / 2;
  if (!background) page.drawRectangle({ x: badgeX, y: 237, width: badgeWidth, height: 42, color: navy, borderColor: gold, borderWidth: 1.8 });
  centered(page, course, w / 2, 250, courseFont, courseSize, rgb(1, 1, 1));

  const program = args.programTitle?.trim();
  if (program) {
    centered(page, "under the", w / 2, 211, body, 11, ink);
    centered(page, shapeArabic(program), w / 2, 191, fontForText(program, display, arabicBold), 13, navy);
    centered(page, `program organized by ${signatoryOrg}.`, w / 2, 173, body, 10, ink);
  } else centered(page, `organized by ${signatoryOrg}.`, w / 2, 196, body, 11, ink);

  const note = args.congratulatoryMessage || "May Allah accept this effort and make it beneficial.";
  wrapText(note, body, 9, 590).slice(0, 2).forEach((line, i) => centered(page, shapeArabic(line), w / 2, 148 - i * 13, fontForText(line, body, arabic), 9, emerald));

  page.drawLine({ start: { x: 72, y: 91 }, end: { x: 770, y: 91 }, thickness: 0.7, color: gold });
  page.drawText("Completion Date:", { x: 90, y: 68, font: body, size: 9, color: ink });
  page.drawText(date, { x: 90, y: 53, font: display, size: 10, color: ink });
  if (!background) drawSealMedallion(page, w / 2, 67, logo, gold, paleGold, emerald, cream, display);
  if (signature) {
    const dims = signature.scaleToFit(118, 36);
    page.drawImage(signature, { x: 677 - dims.width / 2, y: 62, width: dims.width, height: dims.height });
  }
  page.drawLine({ start: { x: 610, y: 57 }, end: { x: 744, y: 57 }, thickness: 0.8, color: navy });
  centered(page, args.signatoryTitle || "Director of Academic Affairs", 677, 43, display, 7.5, ink);
  centered(page, signatoryOrg, 677, 32, body, 7, ink);
  page.drawLine({ start: { x: 72, y: 25 }, end: { x: 770, y: 25 }, thickness: 0.45, color: paleGold });
  page.drawText(`Certificate No: ${args.certificateNo}`, { x: 90, y: 15, font: body, size: 6.2, color: ink });
  if (args.verifyUrl) {
    const verify = `Verify: ${args.verifyUrl}`;
    const size = fitFontSize(verify, body, 350, 6, 4.5);
    page.drawText(verify, { x: 405, y: 15, font: body, size, color: emerald });
  }
}

export async function generateCertificatePdf(data: CertificateData): Promise<Uint8Array> {
  const templateId = safeTemplate(data.templateId);
  const theme = TEMPLATES[templateId];
  const type = data.type ?? "COURSE";
  const title = TITLES[type] ?? TITLES.COURSE;
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  // A4 landscape: 297 × 210 mm, vector PDF (text and ornaments remain crisp at print size).
  const page = pdf.addPage([842, 595]);
  const { width: w, height: h } = page.getSize();
  const fonts = path.join(process.cwd(), "public/fonts");
  const [regularBytes, boldBytes, amiriBytes, amiriBoldBytes] = await Promise.all([
    fs.readFile(path.join(fonts, "DejaVuSans.ttf")),
    fs.readFile(path.join(fonts, "DejaVuSans-Bold.ttf")),
    fs.readFile(path.join(fonts, "Amiri-Regular.ttf")),
    fs.readFile(path.join(fonts, "Amiri-Bold.ttf")),
  ]);
  const body = await pdf.embedFont(regularBytes, { subset: true });
  const display = await pdf.embedFont(boldBytes, { subset: true });
  // The shaping helper emits Arabic Presentation Forms (U+FE70–U+FEFF).
  // Amiri's current cmap does not cover every emitted presentation-form glyph,
  // which caused pdf-lib to embed blank .notdef glyphs. DejaVu Sans has the
  // required presentation-form coverage and keeps Arabic visible until the
  // shaping pipeline is replaced with full OpenType GSUB/Unicode BiDi support.
  const arabic = await pdf.embedFont(regularBytes, { subset: true });
  const arabicBold = await pdf.embedFont(boldBytes, { subset: true });
  const serifDisplay = await pdf.embedFont(StandardFonts.TimesRomanBold);
  const script = await pdf.embedFont(StandardFonts.TimesRomanItalic);
  const displayFontFor = (value: string): PDFFont =>
    isLatinOnly(value) ? serifDisplay : arabicBold;
  const logoBytes = await readOptionalPng(data.logoUrl, "public/images/certificate/logo.png");
  const signatureBytes = await readOptionalPng(data.directorSignatureUrl, "public/images/certificate/signature.png");
  const backgroundBytes = await readOptionalPng(data.templateBackgroundUrl, "public/images/certificate/course-completion-bg.png");
  const logo = logoBytes ? await pdf.embedPng(logoBytes).catch(() => null) : null;
  const signature = signatureBytes ? await pdf.embedPng(signatureBytes).catch(() => null) : null;
  const background = backgroundBytes ? await pdf.embedPng(backgroundBytes).catch(() => null) : null;

  if (type === "COURSE" && templateId === "classic-emerald") {
    drawCourseCompletionLayout({
      page, body, display, script, arabic, arabicBold, logo, signature, background,
      studentName: data.studentName, courseTitle: data.courseTitle,
      programTitle: data.programTitle, certificateNo: data.certificateNo,
      issuedAt: data.issuedAt, certificateTitle: data.certificateTitle,
      congratulatoryMessage: data.congratulatoryMessage, verifyUrl: data.verifyUrl,
      organizationName: data.organizationName, tagline: data.tagline,
      signatoryTitle: data.signatoryTitle, signatoryOrg: data.signatoryOrg,
    });
    return pdf.save();
  }

  page.drawRectangle({ x: 0, y: 0, width: w, height: h, color: theme.background });
  if (templateId === "classic-emerald") {
    // Restrained eight-point geometric rosettes create a watermark, not visual noise.
    for (let x = 58; x < w - 45; x += 58) for (let y = 72; y < h - 55; y += 58) {
      page.drawLine({ start: { x: x - 4, y }, end: { x: x + 4, y }, thickness: 0.45, color: theme.secondary, opacity: 0.10 });
      page.drawLine({ start: { x, y: y - 4 }, end: { x, y: y + 4 }, thickness: 0.45, color: theme.secondary, opacity: 0.10 });
      page.drawLine({ start: { x: x - 3, y: y - 3 }, end: { x: x + 3, y: y + 3 }, thickness: 0.35, color: theme.secondary, opacity: 0.08 });
      page.drawLine({ start: { x: x - 3, y: y + 3 }, end: { x: x + 3, y: y - 3 }, thickness: 0.35, color: theme.secondary, opacity: 0.08 });
    }
  }
  if (templateId === "obsidian-gold") {
    page.drawCircle({ x: 95, y: h - 115, size: 52, borderColor: theme.secondary, borderWidth: 1.2, opacity: 0.65 });
    if (logo) page.drawImage(logo, { x: 55, y: h - 155, width: 80, height: 80 });
    centered(page, "ASSURAWY", 95, h - 205, display, 10, C.white);
    centered(page, "ISLAMIC MEDIA", 95, h - 220, body, 7, theme.secondary);
  }
  drawBorder(page, templateId, w, h, theme.accent, theme.secondary);

  const contentLeft = templateId === "obsidian-gold" ? 215 : 52;
  const contentRight = w - 52;
  const center = (contentLeft + contentRight) / 2;
  const maxTextWidth = contentRight - contentLeft - 48;

  if (templateId !== "obsidian-gold") {
    centered(page, shapeArabic("بسم الله الرحمن الرحيم"), center, h - 48, arabic, 17, theme.secondary);
    centered(page, "In the name of Allah, the Most Gracious, the Most Merciful", center, h - 64, body, 8, C.muted);
    if (logo) page.drawImage(logo, { x: center - 27, y: h - 132, width: 54, height: 54 });
    centered(page, shapeArabic("أكاديمية القرآن الكريم"), center, h - 145, arabicBold, 16, theme.ink);
    centered(page, "ASSURAWY ISLAMIC MEDIA", center, h - 170, display, 21, theme.accent);
    centered(page, "QUR'AN ACADEMY  •  KNOWLEDGE. FAITH. TRANSFORMATION.", center, h - 186, body, 8, theme.secondary);
  } else {
    centered(page, shapeArabic("بسم الله الرحمن الرحيم"), center, h - 62, arabic, 15, theme.secondary);
    centered(page, "CERTIFICATE OF ACHIEVEMENT", center, h - 94, display, 9, theme.ink);
  }

  const dividerY = h - 202;
  page.drawLine({ start: { x: center - 125, y: dividerY }, end: { x: center - 9, y: dividerY }, thickness: 1, color: theme.secondary });
  page.drawCircle({ x: center, y: dividerY, size: 3.5, color: theme.secondary });
  page.drawLine({ start: { x: center + 9, y: dividerY }, end: { x: center + 125, y: dividerY }, thickness: 1, color: theme.secondary });

  centered(page, shapeArabic(data.arabicTitle || title.ar), center, h - 229, arabicBold, 20, theme.ink);
  const certificateTitle = data.certificateTitle || title.en;
  centered(page, shapeArabic(certificateTitle), center, h - 254, displayFontFor(certificateTitle), templateId === "minimal-editorial" ? 18 : 21, theme.ink);
  centered(page, "is hereby proudly presented to", center, h - 275, body, 10, C.muted);

  const name = data.studentName.trim();
  const renderedName = shapeArabic(name);
  const nameFont = displayFontFor(name);
  let nameSize = 32;
  while (nameFont.widthOfTextAtSize(renderedName, nameSize) > maxTextWidth && nameSize > 16) nameSize -= 1;
  centered(page, renderedName, center, h - 315, nameFont, nameSize, theme.accent);
  page.drawLine({ start: { x: center - Math.min(220, maxTextWidth/2), y: h - 326 }, end: { x: center + Math.min(220, maxTextWidth/2), y: h - 326 }, thickness: 1.1, color: theme.secondary });

  centered(page, title.lead, center, h - 350, body, 10, theme.ink);
  const program = data.programTitle?.trim() || data.courseTitle;
  let programSize = 15;
  while (display.widthOfTextAtSize(program, programSize) > maxTextWidth && programSize > 10) programSize -= 0.5;
  centered(page, shapeArabic(program), center, h - 374, displayFontFor(program), programSize + 0.5, theme.accent);

  let y = h - 394;
  for (const line of wrapText(data.congratulatoryMessage || DEFAULT_WISH, body, 8, Math.min(maxTextWidth, 520)).slice(0, 2)) {
    centered(page, shapeArabic(line), center, y, fontForText(line, body, arabic), 8, C.muted);
    y -= 12;
  }

  const hasScore = typeof data.totalScore === "number" && typeof data.maxScore === "number" && typeof data.overallPercentage === "number" && data.maxScore > 0;
  {
    const tableW = 500, tableH = 30, tx = center - tableW / 2, ty = 132;
    page.drawRectangle({ x: tx, y: ty, width: tableW, height: tableH, color: rgb(0.94, 0.93, 0.89), borderColor: theme.secondary, borderWidth: 1 });
    const rank = data.scoreRank && data.scoreCohortSize ? `Rank: ${data.scoreRank}/${data.scoreCohortSize}` : "Rank: N/A";
    const scoreText = hasScore ? `Score: ${data.totalScore}/${data.maxScore}` : "Score: N/A";
    const resultText = hasScore ? `Result: ${data.overallPercentage}%` : "Result: N/A";
    [scoreText, resultText, rank].forEach((v, i) => centered(page, v, tx + tableW * (i + 0.5) / 3, ty + 11, body, 8.5, theme.ink));
    const remarks = data.scoreRemarks || (hasScore ? (data.overallPercentage! >= 90 ? "Outstanding performance" : data.overallPercentage! >= 80 ? "Excellent performance" : data.overallPercentage! >= 70 ? "Very good performance" : data.overallPercentage! >= 60 ? "Good effort — keep improving" : "Course completed — keep learning") : "Assessment result not recorded for this certificate.");
    centered(page, `Academic Remark: ${remarks}`, center, 119, body, 8, theme.accent);
  }

  const date = data.issuedAt.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  centered(page, `Issued on ${date}`, center, hasScore ? 104 : 116, body, 8, theme.secondary);
  centered(page, shapeArabic(data.duaText || "رَبِّ زِدْنِي عِلْمًا"), center, hasScore ? 88 : 98, arabic, 15, theme.ink);
  centered(page, "My Lord, increase me in knowledge.", center, hasScore ? 76 : 85, body, 7, theme.secondary);

  const sigY = 58;
  const left = contentLeft + 28, right = contentRight - 28;
  const sigCenterLeft = left + 95, sigCenterRight = right - 95;
  page.drawLine({ start: { x: sigCenterLeft - 78, y: sigY }, end: { x: sigCenterLeft + 78, y: sigY }, thickness: 0.8, color: theme.accent });
  centered(page, data.headOfAcademicsName || "Head of Academic Affairs", sigCenterLeft, sigY - 13, body, 7.5, theme.ink);
  centered(page, "Assurawy Islamic Media", sigCenterLeft, sigY - 25, body, 6.5, theme.secondary);
  if (signature) {
    // PNG alpha is preserved by pdf-lib; no background panel is drawn behind the signature.
    page.drawImage(signature, { x: sigCenterRight - 56, y: sigY + 3, width: 112, height: 40 });
  }
  page.drawLine({ start: { x: sigCenterRight - 78, y: sigY }, end: { x: sigCenterRight + 78, y: sigY }, thickness: 0.8, color: theme.accent });
  centered(page, data.directorName || "Director", sigCenterRight, sigY - 13, body, 7.5, theme.ink);
  centered(page, "Assurawy Islamic Media", sigCenterRight, sigY - 25, body, 6.5, theme.secondary);

  if (templateId === "classic-emerald" || templateId === "ivory-crest") {
    page.drawCircle({ x: center, y: sigY + 3, size: 23, color: theme.secondary });
    page.drawCircle({ x: center, y: sigY + 3, size: 18, borderColor: C.ivory, borderWidth: 1.2 });
    centered(page, "AIM", center, sigY, display, 8, C.ivory);
  }
  if (templateId === "andalusian-arch") {
    page.drawCircle({ x: center, y: sigY + 3, size: 21, borderColor: theme.secondary, borderWidth: 1.4 });
    centered(page, "AIM", center, sigY, display, 8, theme.accent);
  }

  const verifyUrl = data.verifyUrl || `https://assurawy.org/verify/${encodeURIComponent(data.certificateNo)}`;
  page.drawLine({ start: { x: contentLeft + 20, y: 43 }, end: { x: contentRight - 20, y: 43 }, thickness: 0.55, color: theme.secondary });
  page.drawText(`Certificate No: ${data.certificateNo}`, { x: contentLeft + 22, y: 30, font: body, size: 6.5, color: theme.ink });
  const verifyText = `Verify: ${verifyUrl}`;
  const verifySize = fitFontSize(verifyText, body, contentRight - contentLeft - 44, 6.2, 4.5);
  centered(page, verifyText, center, 18, body, verifySize, theme.secondary);
  if (templateId === "obsidian-gold") drawQrPlaceholder(page, 72, 42, 46, theme.secondary);
  centered(page, "© Assurawy Islamic Media  •  Knowledge. Faith. Transformation.", center, 7, body, 5.5, C.muted);
  return pdf.save();
}
