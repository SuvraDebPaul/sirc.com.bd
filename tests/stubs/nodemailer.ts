// tests/stubs/nodemailer.ts
// Emails are kept here instead of sent.

type Mail = { to?: unknown; subject?: string; html?: string; text?: string };

export const sent: Mail[] = [];

export default {
  createTransport: () => ({
    sendMail: async (mail: Mail) => {
      sent.push(mail);
      return { messageId: String(sent.length) };
    },
  }),
};
