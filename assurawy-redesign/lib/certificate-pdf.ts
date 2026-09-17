import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import fs from "fs/promises";
import path from "path";

type CertificateData = {
  studentName: string;
  courseTitle: string;
  certificateNo: string;
  issuedAt: Date;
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

// ===============================
// PDF
// ===============================

export async function generateCertificatePdf(
  data: CertificateData
): Promise<Uint8Array> {

  const pdf = await PDFDocument.create();
  const page = pdf.addPage([842, 595]);
  const { width, height } = page.getSize();

  const titleFont = await pdf.embedFont(StandardFonts.TimesRomanBold);
  const bodyFont = await pdf.embedFont(StandardFonts.TimesRoman);
  const italicFont = await pdf.embedFont(StandardFonts.TimesRomanItalic);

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

  function drawCentered(text: string, y: number, font: any, size: number, color = TEXT) {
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
  // BISMILLAH
  // ===============================
  drawCentered("In the name of Allah, the Most Gracious, the Most Merciful", height - 52, italicFont, 10, GOLD);

  // ===============================
  // LOGO + BRAND
  // ===============================
  if (logo) {
    page.drawImage(logo, { x: center - 32, y: height - 128, width: 64, height: 64 });
  }

  drawCentered("ASSURAWY ISLAMIC MEDIA", height - 148, titleFont, 21, EMERALD);
  drawCentered("Qur'an Academy — Designing Da'wah with Excellence", height - 167, italicFont, 10.5, GOLD);

  // Ornamental divider with center diamond
  page.drawLine({ start: { x: center - 130, y: height - 180 }, end: { x: center - 12, y: height - 180 }, thickness: 1, color: GOLD });
  page.drawLine({ start: { x: center + 12, y: height - 180 }, end: { x: center + 130, y: height - 180 }, thickness: 1, color: GOLD });
  page.drawCircle({ x: center, y: height - 180, size: 4, color: GOLD });

  // ===============================
  // TITLE
  // ===============================
  drawCentered("CERTIFICATE OF COMPLETION", height - 215, titleFont, 27, EMERALD_DARK);
  drawCentered("is hereby proudly presented to", height - 238, italicFont, 12, MUTED);

  // ===============================
  // STUDENT NAME
  // ===============================
  drawCentered(data.studentName.toUpperCase(), height - 275, titleFont, 25, EMERALD);
  page.drawLine({
    start: { x: 220, y: height - 284 }, end: { x: width - 220, y: height - 284 },
    thickness: 1, color: GOLD,
  });

  drawCentered("for successfully completing the course of study", height - 308, bodyFont, 12, TEXT);
  drawCentered(data.courseTitle, height - 335, titleFont, 17, EMERALD);

  // ===============================
  // RESULTS TABLE (only when score data exists)
  // ===============================
  let afterTableY = height - 335;

  if (
    typeof data.totalScore === "number" &&
    typeof data.maxScore === "number" &&
    typeof data.overallPercentage === "number" &&
    data.maxScore > 0
  ) {
    const tableTop = height - 360;
    const tableHeight = 46;
    const tableWidth = 480;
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
      x: tableX, y: tableY + tableHeight - 18, width: tableWidth, height: 18,
      color: EMERALD,
    });

    const headers = ["Total Score", "Overall %", "Grade"];
    let colX = tableX;
    for (let i = 0; i < headers.length; i++) {
      const w = bodyFont.widthOfTextAtSize(headers[i], 9);
      page.drawText(headers[i], {
        x: colX + colWidths[i] / 2 - w / 2,
        y: tableY + tableHeight - 13,
        font: titleFont, size: 9, color: WHITE,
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
      const w = titleFont.widthOfTextAtSize(values[i], 11);
      page.drawText(values[i], {
        x: colX + colWidths[i] / 2 - w / 2,
        y: tableY + 9,
        font: titleFont, size: 11, color: EMERALD_DARK,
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
  drawCentered(`Issued on ${issued}`, afterTableY - 20, italicFont, 10.5, GOLD);

  // ===============================
  // DUAL SIGNATURES (university-diploma style)
  // ===============================
  const sigY = 95;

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
  page: any,
  text: string,
  xStart: number,
  xEnd: number,
  y: number,
  font: any,
  size: number,
  color: any
) {
  const w = font.widthOfTextAtSize(text, size);
  const mid = (xStart + xEnd) / 2;
  page.drawText(text, { x: mid - w / 2, y, font, size, color });
}
