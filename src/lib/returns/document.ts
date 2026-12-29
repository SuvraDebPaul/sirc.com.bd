// src/lib/returns/document.ts
// A credit note as its page and PDF show it. Ours to a customer prints in the same layout as
// the invoice it's against; a supplier's is only our record of theirs.

import { docFileName } from "@/lib/documents/house";
import type { PrintDoc } from "@/lib/documents/pdf/priced";
import "server-only";
import { dayOf, formatDay } from "@/lib/dates";
import { signerSelect, toSigner } from "@/lib/documents/signer";
import { loadInvoiceDoc } from "@/lib/invoices/document";
import { prisma } from "@/lib/prisma";

export async function creditNotePrintDoc(id: string): Promise<PrintDoc | null> {
  const note = await prisma.creditNote.findUnique({
    where: { id },
    include: {
      createdBy: signerSelect,
      items: {
        orderBy: { position: "asc" },
        include: {
          invoiceItem: {
            select: {
              model: true,
              brand: true,
              origin: true,
              unitPrice: true,
              taxable: true,
            },
          },
        },
      },
    },
  });
  if (note?.kind !== "CUSTOMER" || !note.invoiceId) return null;
  const inv = await loadInvoiceDoc({ id: note.invoiceId });
  if (!inv) return null;
  const lines = note.items.filter((i) => i.invoiceItem);
  // Delivery and other charges credited, and the invoice's own rounding
  const besides = note.items
    .filter((i) => !i.invoiceItem)
    .map((i) => Number(i.amount));
  return {
    ...inv,
    number: note.number,
    kind: "Credit Note",
    forLabel: "Credit To",
    attention: null,
    subject: note.reason,
    dates: [
      ["Credit Note Date :", formatDay(note.date)],
      ["Against Invoice :", inv.number],
      ["Invoice Date :", formatDay(dayOf(inv.invoiceDate))],
    ],
    items: lines.map((i) => {
      const amount = Number(i.amount);
      return {
        name: i.name,
        imageUrl: null,
        highlights: null,
        inTheBox: null,
        model: i.invoiceItem?.model ?? null,
        brand: i.invoiceItem?.brand ?? null,
        origin: i.invoiceItem?.origin ?? null,
        details:
          [
            i.quantity ? null : "Price corrected",
            i.serials && `Serial numbers: ${i.serials.split("\n").join(", ")}`,
          ]
            .filter(Boolean)
            .join("\n") || null,
        unit: i.unit,
        taxable: i.invoiceItem?.taxable ?? true,
        quantity: i.quantity,
        unitPrice: i.quantity ? amount / i.quantity : amount,
        lineTotal: amount,
        slug: null,
      };
    }),
    subtotal: lines.reduce((n, i) => n + Number(i.amount), 0),
    discount: 0,
    discountPercent: null,
    deliveryFee: besides.reduce((n, a) => n + Math.max(0, a), 0),
    adjustment: besides.reduce((n, a) => n + Math.min(0, a), 0),
    adjustmentLabel: inv.adjustmentLabel,
    vatAmount: Number(note.vatAmount),
    aitAmount: Number(note.aitAmount),
    total: Number(note.total),
    quick: [],
    notes: null,
    terms: null,
    signer: toSigner(note.createdBy) ?? inv.signer,
  };
}

/** "SIRC-Credit-Note-CN-0000001.pdf" */
export const creditNoteFileName = (number: string, pad = false) =>
  docFileName("Credit-Note", number, pad);
