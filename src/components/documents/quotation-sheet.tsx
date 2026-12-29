// src/components/documents/quotation-sheet.tsx
// The quotation or invoice as a page, laid out like the PDF: shown to staff on the document's
// page and to the customer on their link. Server component.

import Link from "next/link";
import { formatPrice } from "@/lib/catalog/format";
import { type PrintDoc, quotationPrintDoc } from "@/lib/documents/pdf/priced";
import {
  addressee,
  DEFAULT_ORIGIN,
  qtyShort,
  splitLines,
} from "@/lib/documents/text";
import { cloudinaryLoader, isCloudinaryUrl } from "@/lib/images/cloudinary-url";
import type { QuotationDoc } from "@/lib/quotations/document";
import { formatPercent, takaInWords } from "@/lib/quotations/totals";
import {
  Highlight,
  MetaStrip,
  Parties,
  PoStrip,
  type Ribbon,
  SheetFrame,
  SheetSection,
  SignBlock,
  sheetHead,
  sheetLabel,
} from "./sheet-parts";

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

/** Highlights, what it includes, model and brand, other details: each only if filled. */
function ItemDetails({ item }: { item: Item }) {
  const highlights = splitLines(item.highlights);
  const includes = splitLines(item.inTheBox);
  const bullets = (list: string[]) => (
    <ul className="list-disc pl-4">
      {list.map((l, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: lines are positional
        <li key={i}>{l}</li>
      ))}
    </ul>
  );
  return (
    <div className="mt-1 space-y-1.5 text-xs text-muted-foreground">
      {highlights.length ? bullets(highlights) : null}
      {includes.length ? (
        <div>
          <p className="font-semibold text-foreground">Includes</p>
          {bullets(includes)}
        </div>
      ) : null}
      {item.model || item.brand ? (
        <p className="font-semibold text-foreground">
          {item.model ? (
            <span className="block">Model No: {item.model}</span>
          ) : null}
          {item.brand ? (
            <span className="block">Brand: {item.brand}</span>
          ) : null}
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
  const { attentionName, attentionRole, contactName } = addressee(
    q.to,
    q.attention,
  );
  const signer = q.signer;

  return (
    <SheetFrame
      kind={q.kind}
      number={q.number}
      seller={q.seller}
      ribbon={ribbon}
      className={className}
    >
      <MetaStrip cells={q.dates} />
      <Parties
        label={q.forLabel}
        to={q.to}
        contactName={contactName}
        signer={signer}
        seller={q.seller}
      />
      {attentionName || q.subject ? (
        <Highlight
          label="Kind Attention"
          title={attentionName}
          text={attentionRole}
          aside={
            q.subject
              ? {
                  label: q.kind === "Credit Note" ? "Reason" : "Subject",
                  title: q.subject,
                }
              : null
          }
        />
      ) : null}

      <PoStrip po={q.po} />

      <div className="mt-6 overflow-x-auto">
        <table className="w-full min-w-[38rem] text-left">
          <thead className={sheetHead}>
            <tr>
              <th scope="col" className="w-10">
                #
              </th>
              <th scope="col">Item &amp; description</th>
              <th scope="col" className="w-24 text-center">
                Country of origin
              </th>
              <th scope="col" className="text-center">
                Qty
              </th>
              <th scope="col" className="text-right">
                Unit price
              </th>
              <th scope="col" className="text-right">
                Amount
              </th>
            </tr>
          </thead>
          <tbody>
            {q.items.map((item, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: lines are positional
              <tr key={i} className="border-b align-top">
                <td className="px-3 py-3 text-muted-foreground tabular-nums">
                  {String(i + 1).padStart(2, "0")}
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
                <td className="px-3 py-3 text-center">
                  {item.origin?.trim() || DEFAULT_ORIGIN}
                </td>
                <td className="px-3 py-3 text-center tabular-nums">
                  {item.quantity ? qtyShort(item.quantity) : "—"}
                  {item.unit && item.quantity ? (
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
                  {item.quantity ? formatPrice(item.unitPrice) : "—"}
                </td>
                <td className="px-3 py-3 text-right font-semibold whitespace-nowrap tabular-nums">
                  {formatPrice(item.lineTotal)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-5 grid gap-5 @xl:grid-cols-[minmax(0,1fr)_18rem]">
        <div>
          <p className={sheetLabel}>Amount in words</p>
          <p className="mt-1 italic">{takaInWords(q.total)}</p>
          <p className="mt-2 text-xs text-muted-foreground">
            {q.items.length} item{q.items.length === 1 ? "" : "s"} ·{" "}
            {qtyShort(itemCount)} unit{itemCount === 1 ? "" : "s"}
          </p>
        </div>
        <dl className="space-y-1">
          {charges.map(([name, value]) => (
            <div key={name} className="flex justify-between gap-4 px-3">
              <dt className="text-muted-foreground">{name}</dt>
              <dd className="tabular-nums">{value}</dd>
            </div>
          ))}
          <div className="mt-2 flex items-center justify-between gap-4 rounded-md bg-primary px-3 py-2.5 font-semibold text-primary-foreground">
            <dt className="text-xs tracking-wider uppercase">
              {q.kind === "Credit Note" ? "Total credit" : "Grand total"}
            </dt>
            <dd className="text-lg tabular-nums">{formatPrice(q.total)}</dd>
          </div>
          {q.paid !== undefined ? (
            <>
              {q.credited ? (
                <div className="flex justify-between gap-4 px-3 pt-1">
                  <dt className="text-muted-foreground">Credit notes</dt>
                  <dd className="tabular-nums">−{formatPrice(q.credited)}</dd>
                </div>
              ) : null}
              <div className="flex justify-between gap-4 px-3 pt-1">
                <dt className="text-muted-foreground">Payment made</dt>
                <dd className="tabular-nums">−{formatPrice(q.paid)}</dd>
              </div>
              <div className="flex items-center justify-between gap-4 rounded-md border border-primary px-3 py-2 font-semibold text-primary">
                <dt className="text-xs tracking-wider uppercase">
                  Balance due
                </dt>
                <dd className="text-lg tabular-nums">
                  {formatPrice(
                    Math.max(0, q.total - (q.credited ?? 0) - q.paid),
                  )}
                </dd>
              </div>
            </>
          ) : null}
        </dl>
      </div>

      {quick.length ? (
        <dl className="mt-7 grid gap-3 border-y py-3.5 @xl:flex @xl:gap-0">
          {quick.map(([name, value]) => (
            <div
              key={name}
              className="min-w-0 @xl:flex-1 @xl:border-l @xl:px-4 @xl:first:border-l-0 @xl:first:pl-0"
            >
              <dt className={sheetLabel}>{name}</dt>
              <dd className="mt-0.5">{value}</dd>
            </div>
          ))}
        </dl>
      ) : null}

      {q.notes ? (
        <SheetSection title="Notes">
          <p className="whitespace-pre-line">{q.notes}</p>
        </SheetSection>
      ) : null}

      {q.terms ? (
        <SheetSection title="Terms &amp; conditions">
          <div className="text-[13px]">
            <Terms text={q.terms} />
          </div>
        </SheetSection>
      ) : null}

      {q.closing ? (
        <p className="mt-7 text-muted-foreground">{q.closing}</p>
      ) : null}
      <div className="mt-7">
        <SignBlock
          lead={
            q.kind === "Quotation"
              ? "With best regards,"
              : `For ${q.seller.name},`
          }
          signer={signer}
          name={signer?.name ?? "Sales team"}
          lines={[
            signer?.designation,
            q.kind === "Quotation" ? q.seller.name : "Authorised signature",
          ]}
        />
      </div>
    </SheetFrame>
  );
}
