// src/components/admin/catalogue/product-tools.tsx
// The buttons at the top of a product: quote it, see it on the website, and a menu with its
// stock, a copy of it and (admins only) deleting it.
"use client";

import { ExternalLink } from "lucide-react";
import Link from "next/link";
import { useState, useTransition } from "react";
import { ActionMenu } from "@/components/admin/shared/action-menu";
import { DeleteDialog } from "@/components/admin/shared/delete-record";
import { Problem } from "@/components/admin/shared/problem";
import { btn } from "@/components/admin/shared/styles";
import {
  deleteProduct,
  duplicateProduct,
} from "@/lib/admin/catalogue/product-actions";
import { answered } from "@/lib/forms/answered";

export function ProductTools({
  id,
  name,
  slug,
  status,
  canDelete,
  onPapers,
  photos,
}: {
  id: string;
  name: string;
  slug: string;
  status: "ACTIVE" | "DRAFT" | "ARCHIVED";
  canDelete: boolean;
  /** It's on quotations or invoices, which keep their own copy. */
  onPapers: boolean;
  /** Photos deleted with it. */
  photos: number;
}) {
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  return (
    <>
      {status === "ARCHIVED" ? null : (
        <Link href={`/admin/quotations/new?product=${id}`} className={btn}>
          Make quotation
        </Link>
      )}
      {status === "ACTIVE" ? (
        <a
          href={`/product/${slug}`}
          target="_blank"
          rel="noopener noreferrer"
          className={btn}
        >
          See on the website
          <ExternalLink className="size-3.5 opacity-70" aria-hidden="true" />
        </a>
      ) : null}
      <ActionMenu
        label="More"
        plus={false}
        className={btn}
        items={[
          { label: "Stock and serial numbers", href: `/admin/stock/${id}` },
          {
            label: "Make a copy",
            disabled: pending,
            onSelect: () =>
              start(async () => {
                setError(undefined);
                // Goes to the copy; only comes back when something went wrong
                const res = await answered(duplicateProduct)(id);
                if (res?.error) setError(res.error);
              }),
          },
          ...(canDelete
            ? [
                {
                  label: "Delete product",
                  danger: true,
                  onSelect: () => setDeleting(true),
                },
              ]
            : []),
        ]}
      />
      <Problem className="w-full">{error}</Problem>
      {deleting ? (
        <DeleteDialog
          title="Delete product"
          onClose={() => setDeleting(false)}
          onDelete={() => deleteProduct(id)}
        >
          <div className="space-y-3 text-sm">
            <p>
              This permanently deletes <strong>{name}</strong>
              {photos
                ? ` and its ${photos === 1 ? "photo" : `${photos} photos`}`
                : ""}
              . It can&apos;t be undone.
            </p>
            {onPapers ? (
              <p className="text-muted-foreground">
                Quotations and invoices it&apos;s on keep their own copy of the
                name and price.
              </p>
            ) : null}
            {status === "ARCHIVED" ? null : (
              <p className="text-muted-foreground">
                Only want it off the website? Choose Archived under “On the
                website” instead. You can bring it back any time.
              </p>
            )}
          </div>
        </DeleteDialog>
      ) : null}
    </>
  );
}
