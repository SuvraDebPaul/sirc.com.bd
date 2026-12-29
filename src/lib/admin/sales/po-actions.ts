// src/lib/admin/sales/po-actions.ts
// Customer purchase orders: add one to a quotation that's already an order, correct it,
// or (admins) remove it. The usual way in is "Receive PO" on a quotation, which records the
// PO and creates the sales order together (convertQuotationToOrder).
"use server";

import { refresh } from "next/cache";
import type { AdminActionState } from "@/lib/admin/shared/actions";
import { logActivity } from "@/lib/admin/shared/activity-log";
import type { DocSaveState } from "@/lib/admin/shared/document-input";
import { requireAdmin, requireStaff } from "@/lib/auth/session";
import { idSchema } from "@/lib/forms/fields";
import {
  createPrivateTicket,
  destroyPrivateFile,
  type UploadTicket,
} from "@/lib/images/cloudinary";
import { prisma } from "@/lib/prisma";
import { poNumberTaken, readPoForm } from "./po-input";

/** A signed upload for one PO copy, stored privately. */
export async function getPoTicket(): Promise<UploadTicket | { error: string }> {
  await requireStaff();
  return (
    createPrivateTicket({ folder: "purchaseOrders", name: "po" }) ?? {
      error:
        "Uploads aren't set up yet. Add the Cloudinary keys to the environment.",
    }
  );
}

/** Adds the PO to an ordered quotation, or changes its number, date or file. */
export async function savePurchaseOrder(
  _prev: DocSaveState,
  formData: FormData,
): Promise<DocSaveState> {
  const staff = await requireStaff();
  const quotationId = String(formData.get("quotationId") ?? "");
  if (!idSchema.safeParse(quotationId).success)
    return { error: "Invalid request." };
  const parsed = readPoForm(formData);
  if (!("po" in parsed)) return parsed;
  const { po } = parsed;

  const q = await prisma.quotation.findUnique({
    where: { id: quotationId },
    select: {
      number: true,
      customerId: true,
      orderId: true,
      customerPo: true,
    },
  });
  if (!q) return { error: "This quotation no longer exists." };
  const before = q.customerPo;
  if (!before && !q.orderId)
    return { error: "Use Receive PO on the quotation: it creates the order." };
  const taken = await poNumberTaken(q.customerId, po.number, quotationId);
  if (taken) return taken;

  await prisma.customerPo.upsert({
    where: { quotationId },
    create: {
      ...po,
      quotationId,
      customerId: q.customerId,
      receivedById: staff.id,
    },
    update: po,
  });
  // A replaced copy is deleted once the new one is saved
  if (
    before?.filePublicId &&
    po.filePublicId &&
    before.filePublicId !== po.filePublicId
  )
    await destroyPrivateFile(before.filePublicId);

  const detail = !before
    ? `Purchase order ${po.number} received`
    : before.number !== po.number
      ? `Purchase order ${before.number} corrected to ${po.number}`
      : `Purchase order ${po.number} updated${po.filePublicId ? " (new file)" : ""}`;
  await logActivity("QUOTATION", quotationId, staff.id, "edited", detail);
  if (q.orderId)
    await logActivity("ORDER", q.orderId, staff.id, "edited", detail);
  if (!before)
    await logActivity(
      "CUSTOMER",
      q.customerId,
      staff.id,
      "order",
      `${detail} against ${q.number}`,
    );
  refresh();
  return { ok: true };
}

/** Admins only: takes the PO and its file off the deal. The order itself stays. */
export async function deletePurchaseOrder(
  id: string,
): Promise<AdminActionState> {
  const staff = await requireAdmin();
  if (!idSchema.safeParse(id).success) return { error: "Invalid request." };
  const po = await prisma.customerPo.findUnique({
    where: { id },
    select: {
      number: true,
      filePublicId: true,
      quotationId: true,
      quotation: { select: { orderId: true } },
    },
  });
  if (!po) return { error: "This purchase order no longer exists." };
  await prisma.customerPo.delete({ where: { id } });
  if (po.filePublicId) await destroyPrivateFile(po.filePublicId);
  const detail = `Purchase order ${po.number} removed`;
  await logActivity("QUOTATION", po.quotationId, staff.id, "edited", detail);
  if (po.quotation.orderId)
    await logActivity(
      "ORDER",
      po.quotation.orderId,
      staff.id,
      "edited",
      detail,
    );
  refresh();
  return { ok: true };
}
