// src/components/catalog/spotlights.tsx
// "Popular jobs" showcase: a picture, one line on what the instruments are for, and three
// of them from different brands with a small photo and price.
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { subcategoryHref } from "@/config/catalog-menu";
import { categoryPicture } from "@/config/showcase";
import { getCategoryPicks } from "@/lib/catalog/data";
import { formatPrice } from "@/lib/catalog/format";
import type { CategoryNode } from "@/lib/catalog/types";
import { thumbUrl } from "@/lib/images/cloudinary-url";
import { cn } from "@/lib/utils";
import { productHref } from "./product-card";
import { pictureGround, ShowcasePicture } from "./showcase-picture";

const SPOTLIGHTS = [
  {
    top: "temperature-meters",
    sub: "thermal-imaging-cameras",
    title: "Find the hot joint",
    text: "Thermal cameras show a loose connection or a failing bearing while the plant is still running.",
  },
  {
    top: "insulation-resistance-battery",
    sub: "insulation-resistance-testers",
    title: "Prove the insulation",
    text: "Insulation testers for motors, cables and transformers, from 50 V up to high-voltage work.",
  },
  {
    top: "power-energy",
    sub: "power-quality-analyzers",
    title: "See what the supply is doing",
    text: "Power quality analysers record harmonics, dips and imbalance over days, not one moment.",
  },
];

/**
 * On a phone, big cards run sideways (swipe) instead of making the page very long.
 * The margins are the Container's own (1/24 of the screen each side), as percentages.
 */
export const phoneRow =
  "max-sm:-mx-[4.545%] max-sm:snap-x max-sm:snap-mandatory max-sm:scroll-px-[4.167%] max-sm:auto-cols-[84%] max-sm:grid-flow-col max-sm:grid-cols-none max-sm:overflow-x-auto max-sm:[scrollbar-width:none] max-sm:px-[4.167%] max-sm:pb-2 max-sm:[&>li]:snap-start";

export async function Spotlights({ tree }: { tree: CategoryNode[] }) {
  const cards = (
    await Promise.all(
      SPOTLIGHTS.map(async (s) => {
        const sub = tree
          .find((c) => c.slug === s.top)
          ?.children.find((c) => c.slug === s.sub);
        // Left out when the category was renamed, hidden or emptied in the back office
        if (!sub) return null;
        return { ...s, sub, picks: await getCategoryPicks(s.top, s.sub) };
      }),
    )
  ).filter((c) => c !== null);

  return (
    <ul className={cn("grid gap-5 lg:grid-cols-3", phoneRow)}>
      {cards.map((c) => {
        const href = subcategoryHref(c.top, c.sub.slug);
        return (
          <li
            key={c.sub.slug}
            className="flex flex-col overflow-hidden rounded-2xl border bg-card"
          >
            <div className={cn("aspect-[16/9] p-4 sm:p-5", pictureGround)}>
              <ShowcasePicture
                picture={categoryPicture(c.top)}
                photo={c.sub.photo}
                sizes="(min-width: 1024px) 400px, 100vw"
              />
            </div>
            <div className="flex flex-1 flex-col border-t p-5 sm:p-6">
              <h3 className="font-heading text-xl font-semibold tracking-tight text-foreground">
                {c.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                {c.text}
              </p>
              <ul className="mt-4 divide-y border-y">
                {c.picks.map((p) => (
                  <li key={p.slug}>
                    <Link
                      href={productHref(p.slug)}
                      prefetch={false}
                      className="group flex items-center gap-3 py-2.5"
                    >
                      {p.image ? (
                        // biome-ignore lint/performance/noImgElement: a small Cloudinary thumbnail
                        <img
                          src={thumbUrl(p.image, 56, 56)}
                          alt=""
                          width={56}
                          height={56}
                          loading="lazy"
                          decoding="async"
                          className="size-14 shrink-0 rounded-lg border bg-white object-contain p-1"
                        />
                      ) : null}
                      <span className="min-w-0 flex-1">
                        <span className="line-clamp-2 text-sm leading-snug font-medium text-foreground group-hover:text-primary">
                          {p.name}
                        </span>
                        <span className="mt-0.5 block text-xs text-muted-foreground tabular-nums">
                          {p.priceMode === "FIXED" && p.price
                            ? formatPrice(p.price)
                            : "Price on request"}
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
              <Link
                href={href}
                prefetch={false}
                className="group mt-auto inline-flex items-center gap-1 pt-5 text-sm font-semibold text-primary"
              >
                All {c.sub.count} {c.sub.name.toLowerCase()}
                <ArrowRight
                  className="size-4 transition-transform group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </Link>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
