// src/components/content/blocks/quotation.tsx
// The step from an article to a quotation: a few words and a button to the request form.
import { Button } from "@/components/ui/button";
import type { BlockAttrs } from "@/lib/content/blocks";
import { cn } from "@/lib/utils";
import { BlockLink } from "./block-link";

export const QuotationBlock = ({
  title,
  text,
  label,
  look,
  product,
  still,
}: BlockAttrs<"quotation"> & { still?: boolean }) => (
  <div className="@container">
    <div
      className={cn(
        "flex flex-col items-start gap-x-8 gap-y-5 rounded-2xl p-6 @lg:flex-row @lg:items-center @lg:justify-between @lg:p-8",
        // The same dark as the website's footer
        look === "dark" ? "dark bg-background" : "border bg-primary/[0.06]",
      )}
    >
      <div className="min-w-0">
        <p className="font-heading text-xl leading-snug font-semibold text-foreground">
          {title}
        </p>
        {text ? (
          <p className="mt-1.5 text-[15px] leading-relaxed text-muted-foreground">
            {text}
          </p>
        ) : null}
      </div>
      <Button
        asChild
        className={cn(
          "h-11 rounded-full px-6 text-[15px]",
          look === "dark" &&
            "bg-foreground text-background hover:bg-foreground/85",
        )}
      >
        <BlockLink
          href={
            product ? `/request-quote?product=${product}` : "/request-quote"
          }
          still={still}
        >
          {label || "Request a quotation"}
        </BlockLink>
      </Button>
    </div>
  </div>
);
