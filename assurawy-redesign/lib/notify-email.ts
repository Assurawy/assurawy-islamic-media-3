import { sendNotificationEmail } from "@/lib/email";

/**
 * Shared HTML email templates for the same events already wired up to
 * WhatsApp in lib/whatsapp.ts. Kept intentionally simple (inline styles,
 * no external assets) since email clients render HTML/CSS inconsistently.
 * Every function fails soft — a notification failure should never break
 * enrollment, certificate issuance, or payment fulfillment.
 */

const FOOTER = `
  <br>
  <p style="color:#666;font-size:13px;">Assurawy Islamic Media Team</p>
`;

export async function emailEnrollmentConfirmation(
  to: string,
  studentName: string,
  courseTitle: string
) {
  await sendNotificationEmail({
    to,
    subject: `You're enrolled: ${courseTitle}`,
    html: `
      <div style="font-family: sans-serif; line-height: 1.6; color: #333;">
        <h2>You're enrolled, ${studentName}! 📚</h2>
        <p>You've successfully enrolled in <b>${courseTitle}</b>.</p>
        <p>Log in to your dashboard any time to start learning.</p>
        ${FOOTER}
      </div>
    `,
  }).catch(() => {});
}

export async function emailCertificateIssued(
  to: string,
  studentName: string,
  courseTitle: string,
  certificateNo: string
) {
  await sendNotificationEmail({
    to,
    subject: `Certificate issued: ${courseTitle}`,
    html: `
      <div style="font-family: sans-serif; line-height: 1.6; color: #333;">
        <h2>Congratulations, ${studentName}! 🎓</h2>
        <p>You've completed <b>${courseTitle}</b> and your certificate has been issued.</p>
        <p>Certificate No: <b>${certificateNo}</b></p>
        <p>Log in to your dashboard to view or download it.</p>
        ${FOOTER}
      </div>
    `,
  }).catch(() => {});
}

export async function emailPaymentSuccess(
  to: string,
  studentName: string,
  courseTitle: string
) {
  await sendNotificationEmail({
    to,
    subject: `Payment received: ${courseTitle}`,
    html: `
      <div style="font-family: sans-serif; line-height: 1.6; color: #333;">
        <h2>Payment received, ${studentName} ✅</h2>
        <p>Your payment for <b>${courseTitle}</b> was successful and you're now enrolled.</p>
        ${FOOTER}
      </div>
    `,
  }).catch(() => {});
}
