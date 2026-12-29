// src/components/admin/accounts/vat-panel.tsx
// The VAT form of an invoice (Mushak 6.3) or credit note (Mushak 6.7), or how to issue it.
import Link from "next/link";
import { Panel } from "@/components/admin/shared/page/panel";
import { btn } from "@/components/admin/shared/styles";
import type { vatFormFor } from "@/lib/admin/accounts/vat";
import { formatDateTime } from "@/lib/admin/shared/format";

export function VatPanel({
  form,
  kind,
  id,
}: {
  form: Awaited<ReturnType<typeof vatFormFor>>;
  kind: "INVOICE" | "CREDIT";
  id: string;
}) {
  const name = kind === "INVOICE" ? "Mushak 6.3" : "Mushak 6.7";
  return (
    <Panel title={`VAT form (${name})`}>
      {form ? (
        <div className="space-y-3 text-sm">
          <p>
            Number{" "}
            <span className="font-semibold tabular-nums">{form.number}</span>
            <span className="block text-xs text-muted-foreground">
              Issued {formatDateTime(form.issuedAt)}
            </span>
          </p>
          <Link href={`/admin/vat/${form.id}`} className={btn}>
            Open and print
          </Link>
        </div>
      ) : (
        <div className="space-y-3 text-sm">
          <p className="text-muted-foreground">
            {kind === "INVOICE"
              ? "Not issued yet. Issue it when the goods go out: the invoice can't be changed after that."
              : "The invoice has a Mushak 6.3, so this credit note needs a Mushak 6.7."}
          </p>
          <Link
            href={`/admin/vat/new?${kind === "INVOICE" ? "invoice" : "credit"}=${id}`}
            className={btn}
          >
            Issue {name}
          </Link>
        </div>
      )}
    </Panel>
  );
}
