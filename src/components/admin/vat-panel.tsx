// src/components/admin/vat-panel.tsx
// The VAT form of an invoice (Mushak 6.3) or credit note (Mushak 6.7), or how to issue it.
import { Landmark } from "lucide-react";
import Link from "next/link";
import { formatDateTime } from "@/lib/admin/format";
import type { vatFormFor } from "@/lib/admin/vat";
import { btn } from "./styles";
import { Panel } from "./ui";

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
    <Panel title={`VAT form (${name})`} icon={Landmark}>
      {form ? (
        <div className="space-y-3 text-sm">
          <p>
            Number <span className="font-mono">{form.number}</span>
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
