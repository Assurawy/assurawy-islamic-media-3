import { PDFDocument, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import fs from "fs/promises";
import path from "path";
import { shapeArabic } from "./arabic-shape";

type CertificateType = "COURSE" | "LEVEL" | "PROGRAM";

type CertificateData = {
  studentName: string;
  courseTitle: string;
  certificateNo: string;
  issuedAt: Date;
  // COURSE | LEVEL | PROGRAM — only changes the title wording; layout is
  // shared across all three certificate kinds. Defaults to COURSE so
  // every existing call site keeps working unchanged.
  type?: CertificateType;
  // Score fields are optional — a certificate can still be generated for a
  // course with no quizzes at all, in which case the results table is
  // simply omitted rather than showing a fake or zeroed-out score.
  totalScore?: number;
  maxScore?: number;
  overallPercentage?: number;
};

// ===============================
// COLORS
// ===============================

const EMERALD = rgb(0.05, 0.28, 0.18);
const EMERALD_DARK = rgb(0.03, 0.18, 0.12);
const GOLD = rgb(0.79, 0.63, 0.27);
const LIGHT_GOLD = rgb(0.95, 0.88, 0.62);
const CREAM = rgb(0.985, 0.97, 0.93);
const TABLE_FILL = rgb(0.97, 0.94, 0.86);
const TEXT = rgb(0.12, 0.12, 0.12);
const MUTED = rgb(0.4, 0.4, 0.4);
const WHITE = rgb(1, 1, 1);

function gradeForPercentage(pct: number): string {
  if (pct >= 90) return "Excellent (Mumtaz)";
  if (pct >= 80) return "Very Good (Jayyid Jiddan)";
  if (pct >= 70) return "Good (Jayyid)";
  if (pct >= 60) return "Pass (Maqbul)";
  return "Completed";
}

const TITLE_BY_TYPE: Record<CertificateType, { en: string; ar: string; lead: string }> = {
  COURSE: {
    en: "CERTIFICATE OF COMPLETION",
    ar: "شهادة إتمام الدورة",
    lead: "for successfully completing the course of study",
  },
  LEVEL: {
    en: "CERTIFICATE OF LEVEL COMPLETION",
    ar: "شهادة إتمام المستوى",
    lead: "for successfully completing the level of study",
  },
  PROGRAM: {
    en: "CERTIFICATE OF PROGRAM COMPLETION",
    ar: "شهادة إتمام البرنامج",
    lead: "for successfully completing the program of study",
  },
};

// A short Arabic dua (supplication) for the graduate — shaped once at
// module load since it never changes. Deliberately written without
// harakat (diacritics): pdf-lib has no GPOS mark-attachment support, so
// combining diacritics would render in the wrong position.
const DUA_AR = shapeArabic("بارك الله فيك ونفع بك الإسلام والمسلمين");
const BISMILLAH_AR = shapeArabic("بسم الله الرحمن الرحيم");

// Hausa congratulatory line. Deliberately phrased without a gendered
// pronoun (Hausa distinguishes "ɗalibi"/"daliba" but this avoids that
// entirely) so the same template works for every graduate. An admin
// fluent in Hausa should feel free to adjust the wording below — it's
// a plain string constant.
const HAUSA_WISH =
  "Barka da kammala karatu! Allah Ya sa albarka a ilimin da aka samu, Ya sa amfani gare shi da al'umma baki daya.";

// ===============================
// PDF
// ===============================

export async function generateCertificatePdf(
  data: CertificateData
): Promise<Uint8Array> {
  const type = data.type ?? "COURSE";
  const titleInfo = TITLE_BY_TYPE[type];

  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  const page = pdf.addPage([842, 595]);
  const { width, height } = page.getSize();

  // DejaVu Sans is embedded (rather than pdf-lib's built-in WinAnsi
  // standard fonts) because it's the one thing on hand that covers
  // Latin + the Hausa "hooked" letters (ɓ ɗ ƙ ƴ) + the Arabic
  // Presentation Forms-B block the shaped dua/title need — and because
  // a student or course name in any of those scripts would otherwise
  // throw a WinAnsi encoding error when the PDF is generated (see the
  // try/catch in app/api/certificates/[id]/pdf/route.ts).
  const fontsDir = path.join(process.cwd(), "public/fonts");
  const [regularBytes, boldBytes] = await Promise.all([
    fs.readFile(path.join(fontsDir, "DejaVuSans.ttf")),
    fs.readFile(path.join(fontsDir, "DejaVuSans-Bold.ttf")),
  ]);
  const bodyFont = await pdf.embedFont(regularBytes, { subset: true });
  const titleFont = await pdf.embedFont(boldBytes, { subset: true });
  // No italic dua/Arabic use, so the regular weight doubles as the
  // "muted caption" font — DejaVu has no built-in slant to fake here
  // without an oblique metrics pass, and the weight contrast alone
  // reads fine at these sizes.
  const italicFont = bodyFont;

  // ===============================
  // LOAD LOGO
  // ===============================
  let logo: any = null;
  try {
    const logoBytes = await fs.readFile(
      path.join(process.cwd(), "public/images/certificate/logo.png")
    );
    logo = await pdf.embedPng(logoBytes);
  } catch (e) {
    console.log("Logo not found");
  }

  // ===============================
  // LOAD SIGNATURE
  // ===============================
  let signature: any = null;
  try {
    const signBytes = await fs.readFile(
      path.join(process.cwd(), "public/images/certificate/signature.png")
    );
    signature = await pdf.embedPng(signBytes);
  } catch (e) {
    console.log("Signature not found");
  }

  const center = width / 2;

  function drawCentered(
    text: string,
    y: number,
    font: PDFFont,
    size: number,
    color = TEXT
  ) {
    const w = font.widthOfTextAtSize(text, size);
    page.drawText(text, { x: center - w / 2, y, font, size, color });
  }

  // ===============================
  // BACKGROUND
  // ===============================
  page.drawRectangle({ x: 0, y: 0, width, height, color: CREAM });

  // Subtle Islamic geometric dot pattern
  for (let x = 25; x < width; x += 45) {
    for (let y = 25; y < height; y += 45) {
      page.drawCircle({ x, y, size: 7, borderColor: LIGHT_GOLD, borderWidth: 0.4, opacity: 0.2 });
    }
  }

  // ===============================
  // ORNATE DOUBLE BORDER (university-diploma style)
  // ===============================
  page.drawRectangle({
    x: 14, y: 14, width: width - 28, height: height - 28,
    borderColor: EMERALD, borderWidth: 5,
  });
  page.drawRectangle({
    x: 26, y: 26, width: width - 52, height: height - 52,
    borderColor: GOLD, borderWidth: 1.5,
  });
  page.drawRectangle({
    x: 32, y: 32, width: width - 64, height: height - 64,
    borderColor: GOLD, borderWidth: 0.5,
  });

  // An inner dotted rule just inside the gold double border (a cheap
  // stand-in for the extra geometric frame line seen on
  // Jamiatul-Islamiyya-style certificates).
  for (let x = 40; x < width - 40; x += 10) {
    page.drawLine({ start: { x, y: 40 }, end: { x: x + 4, y: 40 }, thickness: 0.75, color: GOLD });
    page.drawLine({ start: { x, y: height - 40 }, end: { x: x + 4, y: height - 40 }, thickness: 0.75, color: GOLD });
  }

  // Corner ornaments
  const cornerInset = 32;
  const cornerSize = 16;
  for (const [cx, cy] of [
    [cornerInset, cornerInset],
    [width - cornerInset, cornerInset],
    [cornerInset, height - cornerInset],
    [width - cornerInset, height - cornerInset],
  ]) {
    page.drawCircle({ x: cx, y: cy, size: cornerSize, borderColor: GOLD, borderWidth: 1.2 });
    page.drawCircle({ x: cx, y: cy, size: 3, color: GOLD });
  }

  // ===============================
  // BISMILLAH — Arabic, with the English translation beneath in small
  // print (Jamiatul-Islamiyya-style certificates lead with the Arabic
  // line first, not a translation-only line).
  // ===============================
  drawCentered(BISMILLAH_AR, height - 50, bodyFont, 13, GOLD);
  drawCentered("In the name of Allah, the Most Gracious, the Most Merciful", height - 65, italicFont, 8.5, MUTED);

  // ===============================
  // LOGO + BRAND (bilingual — Arabic institutional line above the
  // English name, mirroring the Jamiatul-Islamiyya masthead layout)
  // ===============================
  if (logo) {
    page.drawImage(logo, { x: center - 30, y: height - 152, width: 60, height: 60 });
  }

  drawCentered(shapeArabic("أكاديمية القرآن الكريم"), height - 100, bodyFont, 13, EMERALD_DARK);
  drawCentered("ASSURAWY ISLAMIC MEDIA", height - 165, titleFont, 20, EMERALD);
  drawCentered("Qur'an Academy — Designing Da'wah with Excellence", height - 182, italicFont, 10, GOLD);

  // Ornamental divider with center diamond
  page.drawLine({ start: { x: center - 130, y: height - 194 }, end: { x: center - 12, y: height - 194 }, thickness: 1, color: GOLD });
  page.drawLine({ start: { x: center + 12, y: height - 194 }, end: { x: center + 130, y: height - 194 }, thickness: 1, color: GOLD });
  page.drawCircle({ x: center, y: height - 194, size: 4, color: GOLD });

  // ===============================
  // TITLE — bilingual: Arabic first (in keeping with the reference
  // style), English underneath.
  // ===============================
  drawCentered(titleInfo.ar, height - 222, titleFont, 20, EMERALD_DARK);
  drawCentered(titleInfo.en, height - 244, titleFont, 20, EMERALD_DARK);
  drawCentered("is hereby proudly presented to", height - 262, italicFont, 11, MUTED);

  // ===============================
  // STUDENT NAME
  // ===============================
  drawCentered(data.studentName.toUpperCase(), height - 296, titleFont, 24, EMERALD);
  page.drawLine({
    start: { x: 220, y: height - 305 }, end: { x: width - 220, y: height - 305 },
    thickness: 1, color: GOLD,
  });

  drawCentered(titleInfo.lead, height - 326, bodyFont, 11.5, TEXT);
  drawCentered(data.courseTitle, height - 350, titleFont, 16, EMERALD);

  // ===============================
  // HAUSA WISHES — wrapped to fit the page width.
  // ===============================
  let cursorY = height - 372;
  for (const line of wrapText(HAUSA_WISH, italicFont, 9.5, 480)) {
    drawCentered(line, cursorY, italicFont, 9.5, MUTED);
    cursorY -= 12;
  }

  // ===============================
  // RESULTS TABLE (only when score data exists)
  // ===============================
  let afterTableY = cursorY - 6;

  if (
    typeof data.totalScore === "number" &&
    typeof data.maxScore === "number" &&
    typeof data.overallPercentage === "number" &&
    data.maxScore > 0
  ) {
    const tableTop = afterTableY;
    const tableHeight = 42;
    const tableWidth = 460;
    const tableX = center - tableWidth / 2;
    const tableY = tableTop - tableHeight;
    const colWidths = [tableWidth * 0.28, tableWidth * 0.28, tableWidth * 0.44];
    const grade = gradeForPercentage(data.overallPercentage);

    page.drawRectangle({
      x: tableX, y: tableY, width: tableWidth, height: tableHeight,
      color: TABLE_FILL, borderColor: GOLD, borderWidth: 1,
    });

    // Header row background
    page.drawRectangle({
      x: tableX, y: tableY + tableHeight - 16, width: tableWidth, height: 16,
      color: EMERALD,
    });

    const headers = ["Total Score", "Overall %", "Grade"];
    let colX = tableX;
    for (let i = 0; i < headers.length; i++) {
      const w = bodyFont.widthOfTextAtSize(headers[i], 8.5);
      page.drawText(headers[i], {
        x: colX + colWidths[i] / 2 - w / 2,
        y: tableY + tableHeight - 12,
        font: titleFont, size: 8.5, color: WHITE,
      });
      colX += colWidths[i];
    }

    const values = [
      `${data.totalScore} / ${data.maxScore}`,
      `${data.overallPercentage}%`,
      grade,
    ];
    colX = tableX;
    for (let i = 0; i < values.length; i++) {
      const w = titleFont.widthOfTextAtSize(values[i], 10.5);
      page.drawText(values[i], {
        x: colX + colWidths[i] / 2 - w / 2,
        y: tableY + 8,
        font: titleFont, size: 10.5, color: EMERALD_DARK,
      });
      colX += colWidths[i];
    }

    // Column separators
    page.drawLine({
      start: { x: tableX + colWidths[0], y: tableY }, end: { x: tableX + colWidths[0], y: tableY + tableHeight },
      thickness: 0.6, color: GOLD,
    });
    page.drawLine({
      start: { x: tableX + colWidths[0] + colWidths[1], y: tableY }, end: { x: tableX + colWidths[0] + colWidths[1], y: tableY + tableHeight },
      thickness: 0.6, color: GOLD,
    });

    afterTableY = tableY;
  }

  const issued = data.issuedAt.toLocaleDateString("en-US", { day: "numeric", month: "long", year: "numeric" });
  drawCentered(`Issued on ${issued}`, afterTableY - 16, italicFont, 10, GOLD);

  // ===============================
  // ARABIC DUA (prayer) — the specific line requested, placed just
  // above the signatures so it reads as the certificate's closing
  // blessing rather than crowding the results table.
  // ===============================
  drawCentered(DUA_AR, afterTableY - 34, bodyFont, 12, EMERALD_DARK);

  // ===============================
  // DUAL SIGNATURES (university-diploma style)
  // ===============================
  const sigY = 80;

  // Left signature — Head of Academic Affairs
  page.drawLine({ start: { x: 110, y: sigY }, end: { x: 290, y: sigY }, thickness: 1, color: EMERALD });
  drawTextAt(page, "Head of Academic Affairs", 110, 290, sigY - 16, bodyFont, 9.5, TEXT);
  drawTextAt(page, "Assurawy Islamic Media", 110, 290, sigY - 30, italicFont, 8.5, GOLD);

  // Right signature — Director
  if (signature) {
    page.drawImage(signature, { x: width - 300, y: sigY + 8, width: 130, height: 50 });
  }
  page.drawLine({ start: { x: width - 290, y: sigY }, end: { x: width - 110, y: sigY }, thickness: 1, color: EMERALD });
  drawTextAt(page, "Director", width - 290, width - 110, sigY - 16, bodyFont, 9.5, TEXT);
  drawTextAt(page, "Assurawy Islamic Media", width - 290, width - 110, sigY - 30, italicFont, 8.5, GOLD);

  // ===============================
  // GOLD SEAL
  // ===============================
  page.drawCircle({ x: center, y: sigY + 5, size: 34, color: GOLD });
  page.drawCircle({ x: center, y: sigY + 5, size: 27, borderColor: LIGHT_GOLD, borderWidth: 2 });
  drawCentered("AIM", sigY + 2, titleFont, 12, CREAM);

  // ===============================
  // CERTIFICATE ID + VERIFICATION
  // ===============================
  page.drawText(`Certificate No: ${data.certificateNo}`, {
    x: 45, y: 45, font: bodyFont, size: 10, color: TEXT,
  });
  const verifyText = "Verify at assurawy.com/verify";
  const verifyWidth = italicFont.widthOfTextAtSize(verifyText, 8.5);
  page.drawText(verifyText, {
    x: width - 45 - verifyWidth, y: 45, font: italicFont, size: 8.5, color: GOLD,
  });

  // ===============================
  // FOOTER
  // ===============================
  page.drawLine({ start: { x: 45, y: 58 }, end: { x: width - 45, y: 58 }, thickness: 0.6, color: GOLD });
  drawCentered("© Assurawy Islamic Media • Designing Da'wah with Excellence", 32, italicFont, 8, MUTED);

  return await pdf.save();
}

// Draws text centered within a given horizontal range (used for the two
// signature blocks, which aren't centered on the full page).
function drawTextAt(
  page: PDFPage,
  text: string,
  xStart: number,
  xEnd: number,
  y: number,
  font: PDFFont,
  size: number,
  color: any
) {
  const w = font.widthOfTextAtSize(text, size);
  const mid = (xStart + xEnd) / 2;
  page.drawText(text, { x: mid - w / 2, y, font, size, color });
}

// Greedy word-wrap for the Hausa wishes line, which is too long to fit
// on one row at a readable size. Only used for Latin-script text — do
// not reuse for the already-shaped/reversed Arabic strings above.
function wrapText(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const words = text.split(" ");
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, size) > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = candidate;
    }
  }
  if (current) lines.push(current);
  return lines;
}
