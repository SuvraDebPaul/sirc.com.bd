// src/components/admin/po-panel.tsx
// The customer's purchase order on a quotation or sales order page. Server component.
import { Banknote, ClipboardCheck, FileText } from "lucide-react";
import Link from "next/link";
import { type PoRef, poFileHref } from "@/lib/customer-po/po";
import { formatDay } from "@/lib/quotations/dates";
import { DeletePo, PoEditButton } from "./po-forms";
import { btn, primary } from "./styles";
import { DetailList, Panel } from "./ui";

export function PoPanel({
  quotationId,
  po,
  canDelete,
}: {
  quotationId: string;
  po: PoRef | null;
  /** Admins only. */
  canDelete: boolean;
}) {
  if (!po)
    return (
      <Panel
        id="po"
        title="Customer PO"
        icon={ClipboardCheck}
        className="print:hidden"
        description="This was ordered without a purchase order."
      >
        <PoEditButton quotationId={quotationId} po={null} />
      </Panel>
    );
  return (
    <Panel
      id="po"
      title="Customer PO"
      icon={ClipboardCheck}
      className="print:hidden"
    >
      <DetailList
        items={[
          {
            label: "PO number",
            value: <span className="font-mono text-[13px]">{po.number}</span>,
          },
          { label: "PO date", value: formatDay(po.date) },
        ]}
      />
      {po.fileName ? (
        <a
          href={poFileHref(po.id)}
          target="_blank"
          rel="noopener"
          title={po.fileName}
          className={`${primary} mt-4 w-full`}
        >
          <FileText className="size-4" aria-hidden="true" />
          Open their PO
        </a>
      ) : (
        <p className="mt-4 rounded-lg border border-amber-500/30 bg-amber-50 px-3 py-2 text-xs text-amber-900">
          No copy uploaded yet. Use Edit to add the PDF or a photo.
        </p>
      )}
      <div className="mt-2 flex flex-wrap gap-2">
        <PoEditButton quotationId={quotationId} po={po} />
        <Link href={`/admin/payments/new?po=${po.id}`} className={btn}>
          <Banknote className="size-4" aria-hidden="true" />
          Record advance
        </Link>
        {canDelete ? <DeletePo id={po.id} number={po.number} /> : null}
      </div>
    </Panel>
  );
}

/** The PO as a row in a "Details" list: its number, date and a link to the file. */
export const poDetail = (po: PoRef | null) => ({
  label: "Customer PO",
  value: po ? (
    <>
      <span className="font-mono text-[13px]">{po.number}</span>
      <span className="block text-xs font-normal text-muted-foreground">
        Dated {formatDay(po.date)}
        {po.fileName ? (
          <>
            {" · "}
            <a
              href={poFileHref(po.id)}
              target="_blank"
              rel="noopener"
              className="text-primary hover:underline"
            >
              open the file
            </a>
          </>
        ) : null}
      </span>
    </>
  ) : null,
});
