// src/lib/mail/send.ts
// Sends email through any SMTP service (Gmail/Google Workspace, Zoho, Brevo, cPanel mail…),
// set up with the SMTP_* and MAIL_FROM environment variables. Without them nothing is sent
// and callers carry on: email is a convenience on top of the back office, never required.
import "server-only";
import nodemailer, { type Transporter } from "nodemailer";

export type MailAttachment = {
  filename: string;
  content: Buffer;
  contentType?: string;
};

export type Mail = {
  to: string | string[];
  subject: string;
  html: string;
  text: string;
  replyTo?: string;
  attachments?: MailAttachment[];
};

export type MailResult = { ok: true } | { ok: false; error: string };

/** True when the server has what it needs to send. */
export const mailConfigured = () =>
  Boolean(process.env.SMTP_HOST && process.env.MAIL_FROM);

let transport: Transporter | null = null;

function getTransport() {
  if (transport) return transport;
  const port = Number(process.env.SMTP_PORT) || 587;
  transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    // 465 is TLS from the start; 587 and 25 upgrade with STARTTLS
    secure: port === 465,
    auth: process.env.SMTP_USER
      ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD }
      : undefined,
    // Keep a slow mail server from holding up a request
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000,
  });
  return transport;
}

export async function sendMail(mail: Mail): Promise<MailResult> {
  if (!mailConfigured()) return { ok: false, error: "Email isn't set up." };
  const to = Array.isArray(mail.to) ? mail.to : [mail.to];
  if (!to.length) return { ok: false, error: "No recipient." };
  try {
    await getTransport().sendMail({
      from: process.env.MAIL_FROM,
      to,
      replyTo: mail.replyTo,
      subject: mail.subject,
      html: mail.html,
      text: mail.text,
      attachments: mail.attachments,
    });
    return { ok: true };
  } catch (e) {
    console.error("[mail] send failed:", (e as Error).message);
    return { ok: false, error: "The email couldn't be sent." };
  }
}
