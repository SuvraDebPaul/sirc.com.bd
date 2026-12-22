// src/lib/mail/templates.ts
// The branded email layout and small building blocks. Table layout and inline styles,
// because that is what email apps (Gmail, Outlook) render reliably. Every value that came
// from a form goes through esc().
import "server-only";
import { siteConfig } from "@/config/site";
import type { SiteSettings } from "@/lib/settings";

const BRAND = "#962926";
const INK = "#1f2328";
const MUTED = "#667085";
const LINE = "#e6e8eb";

export const esc = (s: string | null | undefined) =>
  (s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

/** Line breaks kept, everything else escaped. */
export const escLines = (s: string | null | undefined) =>
  esc(s).replace(/\r?\n/g, "<br>");

export const absoluteUrl = (path: string) =>
  new URL(path, siteConfig.url).toString();

export function paragraph(html: string) {
  return `<p style="margin:0 0 14px;font-size:15px;line-height:1.6;color:${INK}">${html}</p>`;
}

export function heading(text: string) {
  return `<h1 style="margin:0 0 12px;font-size:21px;line-height:1.3;color:${INK};font-weight:700">${esc(text)}</h1>`;
}

export function button(label: string, href: string) {
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:22px 0"><tr><td style="border-radius:8px;background:${BRAND}"><a href="${esc(href)}" style="display:inline-block;padding:12px 22px;font-size:15px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:8px">${esc(label)}</a></td></tr></table>`;
}

/** Two-column facts box: [["Order", "SO-…"], …]. Values are escaped. */
export function facts(rows: [string, string | null | undefined][]) {
  const body = rows
    .filter(([, v]) => v)
    .map(
      ([k, v]) =>
        `<tr><td style="padding:7px 12px 7px 0;font-size:14px;color:${MUTED};vertical-align:top;white-space:nowrap">${esc(k)}</td><td style="padding:7px 0;font-size:14px;color:${INK};font-weight:600">${escLines(v)}</td></tr>`,
    )
    .join("");
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:6px 0 18px;width:100%;border-top:1px solid ${LINE};border-bottom:1px solid ${LINE}">${body}</table>`;
}

/** Item lines with an optional amount column, then total rows in bold. */
export function itemsTable(
  items: { name: string; detail?: string | null; amount?: string }[],
  totals: [string, string][] = [],
) {
  const rows = items
    .map(
      (i) =>
        `<tr><td style="padding:10px 0;border-bottom:1px solid ${LINE};font-size:14px;color:${INK}">${esc(i.name)}${i.detail ? `<div style="font-size:12px;color:${MUTED};margin-top:2px">${esc(i.detail)}</div>` : ""}</td><td style="padding:10px 0 10px 12px;border-bottom:1px solid ${LINE};font-size:14px;color:${INK};text-align:right;white-space:nowrap">${esc(i.amount ?? "")}</td></tr>`,
    )
    .join("");
  const sums = totals
    .map(
      ([k, v], idx) =>
        `<tr><td style="padding:${idx ? 4 : 10}px 0 4px;font-size:14px;color:${idx === totals.length - 1 ? INK : MUTED};text-align:right;${idx === totals.length - 1 ? "font-weight:700" : ""}">${esc(k)}</td><td style="padding:${idx ? 4 : 10}px 0 4px 12px;font-size:14px;color:${INK};text-align:right;white-space:nowrap;${idx === totals.length - 1 ? "font-weight:700" : ""}">${esc(v)}</td></tr>`,
    )
    .join("");
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;margin:4px 0 18px">${rows}${sums}</table>`;
}

/** The whole email: brand bar, white card with the content, contact footer. */
export function layout({
  preheader,
  body,
  settings,
  forStaff = false,
}: {
  /** Preview line shown next to the subject in the inbox. */
  preheader: string;
  body: string;
  settings: SiteSettings;
  /** Staff alerts get a quieter footer. */
  forStaff?: boolean;
}) {
  const { contact, company } = settings;
  const name = company.legalName || siteConfig.name;
  const footer = forStaff
    ? `Sent by the ${esc(name)} website to the alert addresses in Settings.`
    : `${esc(name)} · ${esc(contact.address)}<br>${esc(contact.phoneDisplay)} · <a href="mailto:${esc(contact.email)}" style="color:${MUTED}">${esc(contact.email)}</a> · <a href="${esc(siteConfig.url)}" style="color:${MUTED}">${esc(new URL(siteConfig.url).host)}</a>`;
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"></head>
<body style="margin:0;padding:0;background:#f4f5f7;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f5f7;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px">
<tr><td style="padding:0 4px 14px"><a href="${esc(siteConfig.url)}" style="font-size:16px;font-weight:700;color:${BRAND};text-decoration:none;letter-spacing:0.02em">${esc(name.toUpperCase())}</a></td></tr>
<tr><td style="background:#ffffff;border:1px solid ${LINE};border-top:4px solid ${BRAND};border-radius:10px;padding:28px 28px 14px">${body}</td></tr>
<tr><td style="padding:16px 4px;font-size:12px;line-height:1.6;color:${MUTED}">${footer}</td></tr>
</table></td></tr></table></body></html>`;
}

/** Plain-text version: the same facts without markup. */
export const textLines = (lines: (string | null | undefined | false)[]) =>
  lines.filter((l) => l !== null && l !== undefined && l !== false).join("\n");
