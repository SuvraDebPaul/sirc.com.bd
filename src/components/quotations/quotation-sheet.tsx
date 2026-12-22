// src/components/quotations/quotation-sheet.tsx
// The quotation as a page, laid out like the PDF: shown to staff on the quotation's page and
// to the customer on their link. Server component.
import Link from "next/link";
import { formatPrice } from "@/lib/catalog/format";
import { cloudinaryLoader, isCloudinaryUrl } from "@/lib/images/cloudinary-url";
import type { QuotationDoc } from "@/lib/quotations/document";
import { type PrintDoc, quotationPrintDoc } from "@/lib/quotations/pdf";
import { formatPercent, takaInWords } from "@/lib/quotations/totals";
import { cn } from "@/lib/utils";

const label =
  "text-[11px] font-semibold tracking-wider text-muted-foreground uppercase";

/** Terms text: a short line ending in ":" is a heading, the rest are paragraphs. */
function Terms({ text }: { text: string }) {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  return (
    <div className="space-y-1">
      {lines.map((line, i) =>
        /:$/.test(line) && line.length <= 80 ? (
          // biome-ignore lint/suspicious/noArrayIndexKey: lines are positional
          <p key={i} className="pt-1.5 font-semibold">
            {line}
          </p>
        ) : (
          // biome-ignore lint/suspicious/noArrayIndexKey: lines are positional
          <p key={i}>{line}</p>
        ),
      )}
    </div>
  );
}

type Item = QuotationDoc["items"][number];

const split = (text: string | null) =>
  (text ?? "")
    .split(/\r?\n/)
    .map((l) => l.replace(/^[\s•\-–*]+/, "").trim())
    .filter(Boolean);

/** Highlights, in the box, model, brand, origin, other details: each only if filled. */
function ItemDetails({ item }: { item: Item }) {
  const lists: [string, string[]][] = [
    ["Highlights", split(item.highlights)],
    ["In the box", split(item.inTheBox)],
  ];
  const facts = (
    [
      ["Model No", item.model],
      ["Brand", item.brand],
      ["Country of origin", item.origin],
    ] as [string, string | null][]
  ).filter(([, v]) => v);
  return (
    <div className="mt-1 space-y-1.5 text-xs text-muted-foreground">
      {lists
        .filter(([, l]) => l.length)
        .map(([name, list]) => (
          <div key={name}>
            <p className="font-semibold text-foreground">{name}</p>
            <ul className="list-disc pl-4">
              {list.map((l, i) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: lines are positional
                <li key={i}>{l}</li>
              ))}
            </ul>
          </div>
        ))}
      {facts.length ? (
        <p>
          {facts.map(([name, value]) => (
            <span key={name} className="block">
              {name}: <span className="text-foreground">{value}</span>
            </span>
          ))}
        </p>
      ) : null}
      {item.details ? (
        <p className="whitespace-pre-line">{item.details}</p>
      ) : null}
    </div>
  );
}

export function QuotationSheet({
  q,
  ...rest
}: {
  q: QuotationDoc;
  linkProducts?: boolean;
  className?: string;
  ribbon?: Ribbon;
}) {
  return <DocumentSheet q={quotationPrintDoc(q)} {...rest} />;
}

/** Corner ribbon, like Zoho's "Overdue" / "Paid" / "Draft" stamp. */
type Ribbon = {
  label: string;
  tone: "green" | "red" | "gray" | "blue" | "amber";
};

const ribbonTone: Record<Ribbon["tone"], string> = {
  green: "bg-emerald-600",
  red: "bg-red-600",
  gray: "bg-zinc-500",
  blue: "bg-sky-600",
  amber: "bg-amber-500",
};

export function DocumentSheet({
  q,
  linkProducts = false,
  className,
  ribbon,
}: {
  q: PrintDoc;
  /** Link catalogue lines to their product pages (on the customer's page). */
  linkProducts?: boolean;
  className?: string;
  ribbon?: Ribbon;
}) {
  const charges: [string, string][] = [["Subtotal", formatPrice(q.subtotal)]];
  if (q.discount)
    charges.push([
      q.discountPercent
        ? `Discount ${formatPercent(q.discountPercent)}%`
        : "Discount",
      `−${formatPrice(q.discount)}`,
    ]);
  if (q.deliveryFee) charges.push(["Delivery", formatPrice(q.deliveryFee)]);
  if (q.vatPercent)
    charges.push([
      `VAT ${formatPercent(q.vatPercent)}%`,
      formatPrice(q.vatAmount),
    ]);
  if (q.aitPercent)
    charges.push([
      `AIT ${formatPercent(q.aitPercent)}%`,
      formatPrice(q.aitAmount),
    ]);
  if (q.adjustment)
    charges.push([
      q.adjustmentLabel || "Adjustment",
      `${q.adjustment < 0 ? "−" : ""}${formatPrice(Math.abs(q.adjustment))}`,
    ]);
  const quick = q.quick.filter(([, v]) => v);
  const itemCount = q.items.reduce((n, i) => n + i.quantity, 0);

  return (
    <article
      className={cn(
        "relative min-w-0 overflow-hidden rounded-2xl border bg-background p-5 text-sm shadow-xs sm:p-8",
        className,
      )}
    >
      {ribbon ? (
        <div
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute top-5 -left-9 w-36 -rotate-45 py-1 text-center text-[11px] font-semibold tracking-wider text-white uppercase shadow-sm",
            ribbonTone[ribbon.tone],
          )}
        >
          {ribbon.label}
        </div>
      ) : null}
      <header className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-primary pb-5">
        <div className="text-xs leading-relaxed text-muted-foreground">
          <p className="font-heading text-base font-semibold text-foreground">
            {q.seller.name}
          </p>
          <p>{q.seller.address}</p>
          <p>
            {q.seller.phone} · {q.seller.email}
          </p>
          {q.seller.tradeLicence ? (
            <p>Trade licence / BIN: {q.seller.tradeLicence}</p>
          ) : null}
        </div>
        <div className="sm:text-right">
          <p className="font-heading text-2xl font-light tracking-[0.08em]">
            {q.kind.toUpperCase()}
          </p>
          <p className="mt-0.5 font-mono text-[13px] font-semibold">
            # {q.number}
          </p>
        </div>
      </header>

      <div className="mt-5 grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto]">
        <div>
          <p className={label}>{q.forLabel}</p>
          <p className="mt-1 text-base font-semibold">
            {q.to.company || q.to.name}
          </p>
          {q.to.address ? (
            <p className="whitespace-pre-line">{q.to.address}</p>
          ) : null}
          {q.to.company && !q.attention ? <p>{q.to.name}</p> : null}
          <p className="text-muted-foreground">
            {[q.to.phone, q.to.email].filter(Boolean).join(" · ")}
          </p>
        </div>
        <dl className="grid grid-cols-2 content-start gap-x-6 gap-y-2 sm:grid-cols-1 sm:text-right">
          {q.dates.map(([name, value]) => (
            <div key={name}>
              <dt className="text-[11px] text-muted-foreground uppercase">
                {name.replace(/\s*:$/, "")}
              </dt>
              <dd className="font-semibold">{value}</dd>
            </div>
          ))}
        </dl>
      </div>

      {q.subject ? (
        <p className="mt-5">
          <span className="text-muted-foreground">Subject: </span>
          <span className="font-medium">{q.subject}</span>
        </p>
      ) : null}
      {q.attention ? (
        <p className={q.subject ? "mt-1.5" : "mt-5"}>
          <span className="text-muted-foreground">Kind attention: </span>
          {q.attention}
        </p>
      ) : null}

      <div className="mt-6 overflow-x-auto">
        <table className="w-full min-w-[34rem] text-left">
          <thead>
            <tr className="bg-[#3c3c3c] text-xs text-white">
              <th scope="col" className="w-8 rounded-l-md px-3 py-2">
                #
              </th>
              <th scope="col" className="px-3 py-2">
                Item &amp; description
              </th>
              <th scope="col" className="px-3 py-2 text-right">
                Qty
              </th>
              <th scope="col" className="px-3 py-2 text-right">
                Unit price
              </th>
              <th scope="col" className="rounded-r-md px-3 py-2 text-right">
                Total price
              </th>
            </tr>
          </thead>
          <tbody>
            {q.items.map((item, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: lines are positional
              <tr key={i} className="border-b align-top">
                <td className="px-3 py-3 text-muted-foreground tabular-nums">
                  {i + 1}
                </td>
                <td className="px-3 py-3">
                  <div className="flex gap-3">
                    {item.imageUrl ? (
                      // biome-ignore lint/performance/noImgElement: a fixed 48px Cloudinary thumbnail, already resized
                      <img
                        src={
                          isCloudinaryUrl(item.imageUrl)
                            ? cloudinaryLoader({
                                src: item.imageUrl,
                                width: 96,
                                quality: 75,
                              })
                            : item.imageUrl
                        }
                        alt=""
                        width={48}
                        height={48}
                        loading="lazy"
                        className="size-12 shrink-0 rounded-md border bg-white object-contain"
                      />
                    ) : null}
                    <div className="min-w-0">
                      {linkProducts && item.slug ? (
                        <Link
                          href={`/product/${item.slug}`}
                          className="font-semibold hover:text-primary hover:underline"
                        >
                          {item.name}
                        </Link>
                      ) : (
                        <span className="font-semibold">{item.name}</span>
                      )}
                      <ItemDetails item={item} />
                    </div>
                  </div>
                </td>
                <td className="px-3 py-3 text-right tabular-nums">
                  {item.quantity}
                  {item.unit ? (
                    <span className="block text-xs text-muted-foreground">
                      {item.unit}
                    </span>
                  ) : null}
                  {!item.taxable && (q.vatPercent || q.aitPercent) ? (
                    <span className="block text-[11px] text-muted-foreground">
                      No VAT/AIT
                    </span>
                  ) : null}
                </td>
                <td className="px-3 py-3 text-right whitespace-nowrap tabular-nums">
                  {formatPrice(item.unitPrice)}
                </td>
                <td className="px-3 py-3 text-right whitespace-nowrap tabular-nums">
                  {formatPrice(item.lineTotal)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-[minmax(0,1fr)_17rem]">
        <div className="space-y-3 sm:pt-1">
          <p className="text-muted-foreground">
            Items in total:{" "}
            <span className="text-foreground tabular-nums">{itemCount}</span>
          </p>
          <div>
            <p className={label}>Amount in words</p>
            <p className="mt-0.5 font-medium italic">{takaInWords(q.total)}</p>
          </div>
        </div>
        <dl className="space-y-1">
          {charges.map(([name, value]) => (
            <div key={name} className="flex justify-between gap-4 px-3">
              <dt className="text-muted-foreground">{name}</dt>
              <dd className="tabular-nums">{value}</dd>
            </div>
          ))}
          <div className="mt-1.5 flex justify-between gap-4 rounded-md bg-muted px-3 py-2 text-base font-semibold">
            <dt>Grand total</dt>
            <dd className="tabular-nums">{formatPrice(q.total)}</dd>
          </div>
          {q.paid !== undefined ? (
            <>
              <div className="flex justify-between gap-4 px-3 pt-1">
                <dt className="text-muted-foreground">Payment made</dt>
                <dd className="tabular-nums">−{formatPrice(q.paid)}</dd>
              </div>
              <div className="flex justify-between gap-4 rounded-md border border-primary/30 bg-primary/5 px-3 py-2 text-base font-semibold">
                <dt>Balance due</dt>
                <dd className="tabular-nums">
                  {formatPrice(Math.max(0, q.total - q.paid))}
                </dd>
              </div>
            </>
          ) : null}
        </dl>
      </div>

      {q.notes ? (
        <section className="mt-7">
          <h2 className="text-xs font-semibold tracking-wider text-primary uppercase">
            Notes
          </h2>
          <p className="mt-2 whitespace-pre-line">{q.notes}</p>
        </section>
      ) : null}

      {quick.length ? (
        <dl className="mt-6 grid grid-cols-[6.5rem_minmax(0,1fr)] gap-x-3 gap-y-1">
          {quick.map(([name, value]) => (
            <div key={name} className="contents">
              <dt className="text-muted-foreground">{name}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      ) : null}

      {q.terms ? (
        <section className="mt-7">
          <h2 className="text-xs font-semibold tracking-wider text-primary uppercase">
            Terms &amp; conditions
          </h2>
          <div className="mt-2 text-[13px] leading-relaxed">
            <Terms text={q.terms} />
          </div>
        </section>
      ) : null}

      <footer className="mt-8 border-t pt-5 text-sm">
        <p className="font-semibold">With best regards,</p>
        {q.signer?.signatureUrl ? (
          // biome-ignore lint/performance/noImgElement: Cloudinary-trimmed signature
          <img
            src={q.signer.signatureUrl}
            alt={`${q.signer.name}'s signature`}
            className="mt-2 h-12 w-auto max-w-48 object-contain object-left"
          />
        ) : null}
        <p className="mt-2 font-semibold">{q.signer?.name ?? "Sales team"}</p>
        {q.signer?.designation ? <p>{q.signer.designation}</p> : null}
        <p className="text-muted-foreground">
          {q.signer?.phone || q.seller.phone} ·{" "}
          {q.signer?.email || q.seller.email}
        </p>
        {q.closing ? (
          <p className="mt-3 text-muted-foreground">{q.closing}</p>
        ) : null}
      </footer>
    </article>
  );
}
