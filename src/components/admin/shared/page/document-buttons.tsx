// src/components/admin/shared/page/document-buttons.tsx
// On a document's page: its two PDF versions, and the warning before it is sent.
import { Printer } from "lucide-react";
import Link from "next/link";
import { DEFAULT_ORIGIN, missingOrigin } from "@/lib/documents/text";
import { PdfIcon } from "../pdf-icon";
import { btn } from "../styles";

/** Before sending: names the lines that would print as made in Bangladesh by default. */
export function OriginWarning({
  items,
  editHref,
}: {
  items: { name: string; origin: string | null }[];
  /** Left out when the document can't be edited any more. */
  editHref?: string;
}) {
  const missing = missingOrigin(items);
  if (!missing.length) return null;
  return (
    <div className="mb-4 rounded-xl border border-amber-500/30 bg-amber-50 p-3 text-sm text-amber-900">
      <p className="font-semibold">Check the country of origin</p>
      <p className="mt-0.5">
        {missing.length === 1 ? "This item has" : "These items have"} none, so
        the customer will see {DEFAULT_ORIGIN} (Bangladesh):
      </p>
      <ul className="mt-1 list-disc pl-5">
        {missing.slice(0, 5).map((item, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: lines are positional
          <li key={i}>{item.name}</li>
        ))}
        {missing.length > 5 ? <li>and {missing.length - 5} more</li> : null}
      </ul>
      {editHref ? (
        <Link
          href={editHref}
          className="mt-1.5 inline-block font-semibold underline underline-offset-2"
        >
          Edit the items
        </Link>
      ) : null}
    </div>
  );
}

/**
 * The two versions every document has: a PDF with the letterhead, to send, and one without
 * it, to print on the pre-printed pad. `href` is the document's PDF route.
 */
export function PdfButtons({
  href,
  what,
  className = btn,
}: {
  href: string;
  /** The paper's name: "Invoice" gives Invoice PDF and PRINT Invoice. */
  what: string;
  className?: string;
}) {
  return (
    <>
      <a
        href={href}
        target="_blank"
        rel="noopener"
        className={className}
        title="With your letterhead, for sending or printing on plain paper"
      >
        <PdfIcon className="size-[18px]" />
        {what} PDF
      </a>
      <a
        href={`${href}?style=pad`}
        target="_blank"
        rel="noopener"
        className={className}
        title="No letterhead, for printing on your pre-printed pad"
      >
        <Printer className="size-4" aria-hidden="true" />
        PRINT {what}
      </a>
    </>
  );
}
