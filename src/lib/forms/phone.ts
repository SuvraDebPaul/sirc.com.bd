// src/lib/forms/phone.ts
// Phone numbers as they are saved. On its own, with nothing else in it, because forms in the
// browser use it too.

/** Bangladeshi mobiles → +8801XXXXXXXXX; other countries must start with "+". */
export function normalisePhone(raw: string): string | null {
  const s = raw.replace(/[\s\-().]/g, "");
  const bd = s.match(/^(?:\+?88)?(01[3-9]\d{8})$/);
  if (bd) return `+88${bd[1]}`;
  if (/^\+\d{8,15}$/.test(s)) return s;
  return null;
}

/** +8801712345678 → 01712-345678 for display. */
export function formatPhone(phone: string) {
  const bd = phone.match(/^\+88(01\d{3})(\d{6})$/);
  return bd ? `${bd[1]}-${bd[2]}` : phone;
}
