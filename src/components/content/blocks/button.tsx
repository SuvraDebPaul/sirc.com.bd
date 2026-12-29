// src/components/content/blocks/button.tsx
import { Button } from "@/components/ui/button";
import type { BlockAttrs } from "@/lib/content/blocks";
import { cn } from "@/lib/utils";
import { BlockLink } from "./block-link";

/** A button in an article. */
export function ButtonBlock({
  label,
  href,
  look,
  align,
  still,
}: BlockAttrs<"button"> & { still?: boolean }) {
  return (
    <div className={cn("flex", align === "center" && "justify-center")}>
      <Button
        asChild
        variant={look === "solid" ? "default" : "outline"}
        className={cn(
          "h-11 max-w-full rounded-full px-6 text-[15px]",
          // The brand's red, also in a dark section
          look === "solid" &&
            "dark:bg-[oklch(0.5_0.17_26.45)] dark:text-white dark:hover:bg-[oklch(0.56_0.19_26.45)]",
        )}
      >
        <BlockLink href={href} still={still}>
          <span className="truncate">{label}</span>
        </BlockLink>
      </Button>
    </div>
  );
}
