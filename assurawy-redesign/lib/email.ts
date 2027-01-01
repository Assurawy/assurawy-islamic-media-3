import nodemailer from 'nodemailer';

const transporter = nodemailer.createTransport({
  service: 'gmail', // ko host dinka
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS, // App password daga Gmail
  },
});

interface EmailOptions {
  to: string;
  subject: string;
  html: string;
  attachments?: any[];
}

export async function sendNotificationEmail({ to, subject, html, attachments }: EmailOptions) {
  try {
    await transporter.sendMail({
      from: `"Kwas da Karatu" <${process.env.EMAIL_USER}>`,
      to,
      subject,
      html,
      attachments,
    });
    console.log("An tura i-mel cikin nasara zuwa:", to);
  } catch (error) {
    console.error("Kuskure wajen tura i-mel:", error);
  }
}

/** Sends a password-reset email and throws on failure so reset tokens can be revoked. */
export async function sendPasswordResetEmail(to: string, resetUrl: string) {
  if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
    throw new Error("Password-reset email is not configured.");
  }
  await transporter.sendMail({
    from: `"Assurawy Islamic Media" <${process.env.EMAIL_USER}>`,
    to,
    subject: "Reset your Assurawy Islamic Media password",
    html: `
      <div style="font-family:Arial,sans-serif;line-height:1.6;color:#202938;max-width:560px;margin:auto">
        <h2>Password reset request</h2>
        <p>We received a request to reset the password for your Assurawy Islamic Media account.</p>
        <p><a href="${resetUrl}" style="display:inline-block;padding:12px 18px;background:#172554;color:#fff;text-decoration:none;border-radius:6px">Reset password</a></p>
        <p>This link expires in 30 minutes and can only be used once. If you did not request this, you can ignore this email.</p>
      </div>`,
  });
}
