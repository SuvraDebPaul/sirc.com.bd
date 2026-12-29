// src/lib/documents/pdf.tsx
// Every document SIRC sends, as an A4 PDF in one design: quotation, invoice, money receipt,
// delivery challan, purchase order, warranty certificate and the two repair papers. Two styles:
//   "letterhead": the uploaded letterhead artwork (or a built-in drawing) behind each page;
//   "pad": the same layout without it, for paper that has the letterhead already printed.
// The clear space at the top and bottom comes from Settings (pad margins) in both.
// Built with @react-pdf/renderer on the server. The PDF's built-in Helvetica has no ৳
// sign, so amounts read "BDT 153,500.00".
import "server-only";

export const partTitle = {
  PRODUCT: { text: "Warranty Certificate", size: 21 },
  REPAIR: { over: "Repair Service", text: "Warranty Certificate", size: 21 },
};
