// src/lib/documents/signer.ts
// The signature block on quotations, invoices and money receipts, built from the signing
// staff member's profile (Your account → Profile and Signature).
import "server-only";
import { formatPhone } from "@/lib/admin/format";
import { signatureImageUrl } from "@/lib/images/cloudinary-url";

export const signerSelect = {
  select: {
    name: true,
    designation: true,
    phone: true,
    officePhone: true,
    email: true,
    workEmail: true,
    signatureUrl: true,
    signOnDocuments: true,
  },
} as const;

export type DocSigner = {
  name: string;
  designation: string | null;
  phone: string | null;
  email: string | null;
  /** Trimmed PNG, only when they've chosen to sign documents. */
  signatureUrl: string | null;
};

type SignerRow = {
  name: string;
  designation: string | null;
  phone: string | null;
  officePhone: string | null;
  email: string | null;
  workEmail: string | null;
  signatureUrl: string | null;
  signOnDocuments: boolean;
};

export function toSigner(s: SignerRow | null | undefined): DocSigner | null {
  if (!s) return null;
  const phone = s.phone || s.officePhone;
  return {
    name: s.name,
    designation: s.designation,
    phone: phone ? formatPhone(phone) : null,
    email: s.workEmail || s.email,
    signatureUrl:
      s.signOnDocuments && s.signatureUrl
        ? signatureImageUrl(s.signatureUrl)
        : null,
  };
}
