// src/app/(public)/quotation/[token]/actions.ts
// The customer accepts a quotation from its link. The link's random token is the only key,
// so this checks it, the status and the date, and never trusts anything else from the page.
"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { logActivity } from "@/lib/admin/shared/activity-log";
import { isExpired } from "@/lib/dates";
import { optionalText } from "@/lib/forms/fields";
import { alertQuotationAccepted, sendLater } from "@/lib/mail/alerts";
import { prisma } from "@/lib/prisma";

export type AcceptState = {
  ok?: boolean;
  error?: string;
  /** What was typed, when it has to be sent again. */
  note?: string;
};

const tokenSchema = z.string().regex(/^[A-Za-z0-9_-]{16,64}$/);

export async function acceptQuotation(
  _prev: AcceptState,
  formData: FormData,
): Promise<AcceptState> {
  const token = tokenSchema.safeParse(formData.get("token"));
  const note = optionalText(500).safeParse(String(formData.get("note") ?? ""));
  if (!token.success) return { error: "This link isn't valid." };
  if (!note.success) return { error: "Keep the note under 500 characters." };

  const q = await prisma.quotation.findUnique({
    where: { publicToken: token.data },
    select: {
      id: true,
      number: true,
      status: true,
      validUntil: true,
      customerId: true,
      quoteRequestId: true,
    },
  });
  if (!q || q.status === "DRAFT") return { error: "This link isn't valid." };
  if (q.status === "ACCEPTED" || q.status === "INVOICED") return { ok: true };
  if (q.status === "DECLINED")
    return {
      error: "This quotation was closed. Please contact us for a new one.",
    };
  if (isExpired(q.validUntil))
    return {
      error:
        "This quotation has expired. Please contact us and we'll send an updated price.",
    };

  // Only if it's still open (two clicks, two tabs)
  const { count } = await prisma.quotation.updateMany({
    where: { id: q.id, status: "SENT" },
    data: {
      status: "ACCEPTED",
      acceptedAt: new Date(),
      acceptNote: note.data ?? null,
    },
  });
  if (!count) return { ok: true };

  await logActivity(
    "QUOTATION",
    q.id,
    null,
    "accepted",
    note.data ? `Accepted online: “${note.data}”` : "Accepted online",
  );
  await logActivity(
    "CUSTOMER",
    q.customerId,
    null,
    "accepted",
    `Quotation ${q.number} online`,
  );
  if (q.quoteRequestId) {
    const lead = await prisma.quoteRequest.updateMany({
      where: {
        id: q.quoteRequestId,
        status: { in: ["NEW", "CONTACTED", "QUOTED"] },
      },
      data: { status: "WON" },
    });
    if (lead.count)
      await logActivity(
        "LEAD",
        q.quoteRequestId,
        null,
        "status",
        `Won: quotation ${q.number} accepted online`,
      );
  }
  sendLater(() => alertQuotationAccepted(q.id));
  refresh();
  return { ok: true };
}
