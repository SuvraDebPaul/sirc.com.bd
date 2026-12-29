// src/components/admin/website/writer/settings-panel.tsx
// Everything about an article besides its title and text, in a panel beside them: what's still
// missing, the cover, the summary, the category and tags, the author, the date and the address.
// Its other half is for the block that's being worked on.
"use client";

import { X } from "lucide-react";
import type { ReactNode } from "react";
import { AreaField, TextField } from "@/components/admin/shared/forms/fields";
import { StillMissing } from "@/components/admin/shared/forms/form-layout";
import { TagInput } from "@/components/admin/shared/forms/tag-input";
import { heroCard } from "@/components/admin/shared/styles";
import type { Gap } from "@/lib/content/gaps";
import { TOPIC_MAX, type TopicKind } from "@/lib/content/topics";
import { cn } from "@/lib/utils";
import {
  AddressField,
  ChoiceField,
  type useContentForm,
} from "../content-form";
import { CoverPhoto } from "../cover-photo";
import type { About } from "./use-article";

/** The settings of the article, or of the block that's being worked on. */
export type Tab = "article" | "block";
const TABS = [
  { id: "article", label: "Article" },
  { id: "block", label: "Block" },
] as const;

const several = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;

export function SettingsPanel({
  c,
  tab,
  onTab,
  block,
  about,
  onAbout,
  names,
  gaps,
  className,
  onClose,
}: {
  c: ReturnType<typeof useContentForm>;
  tab: Tab;
  onTab: (tab: Tab) => void;
  /** The settings of the block. */
  block: ReactNode;
  about: About;
  onAbout: (change: Partial<About>) => void;
  /** Categories and tags in use already. */
  names: Record<TopicKind, string[]>;
  gaps: Gap[];
  className?: string;
  onClose: () => void;
}) {
  const { id, errors, facts } = c;
  return (
    <aside aria-label="Article settings" className={className}>
      <div className="mb-5 flex items-center gap-2">
        <div
          role="tablist"
          aria-label="Settings"
          className="grid flex-1 grid-cols-2 gap-1 rounded-xl bg-foreground/[0.06] p-1"
        >
          {TABS.map((t) => (
            <button
              key={t.id}
              id={id(`${t.id}-tab`)}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              aria-controls={id(t.id)}
              onClick={() => onTab(t.id)}
              className={cn(
                "h-8 rounded-lg text-[13px] font-medium text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60",
                tab === t.id && "bg-background text-foreground shadow-xs",
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          aria-label="Close settings"
          onClick={onClose}
          className="grid size-9 place-items-center rounded-lg outline-none hover:bg-muted focus-visible:ring-4 focus-visible:ring-primary/15 xl:hidden"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      </div>

      {tab === "block" ? (
        <div id={id("block")} role="tabpanel" aria-labelledby={id("block-tab")}>
          {block}
        </div>
      ) : null}
      {/* Stays there while it's out of sight: a save sends its boxes */}
      <div
        id={id("article")}
        role="tabpanel"
        aria-labelledby={id("article-tab")}
        hidden={tab !== "article"}
      >
        <div className={cn(heroCard, "mb-5 p-4")}>
          <p className="font-heading text-lg font-semibold">
            {!c.page ? "New article" : c.published ? "On the website" : "Draft"}
          </p>
          <p className="mt-0.5 text-[13px] text-foreground/75">
            {c.published
              ? "Changes show as soon as you save."
              : "Only staff see it until you publish it."}
          </p>
          {facts.written ? (
            <p className="mt-2 text-[13px] text-foreground/75">
              {[
                `${facts.minutes} min read`,
                facts.photos.length && several(facts.photos.length, "photo"),
                facts.products && several(facts.products, "product link"),
                facts.questions && several(facts.questions, "question"),
              ]
                .filter(Boolean)
                .join(", ")}
            </p>
          ) : null}
          <div className="mt-3 space-y-2 border-t pt-3 text-[13px]">
            <StillMissing
              id={id}
              gaps={gaps}
              // On small screens the panel lies over the text
              onGo={(field) => {
                if (field === "body" && matchMedia("(width < 80rem)").matches)
                  onClose();
              }}
            />
          </div>
        </div>

        <div className="space-y-5">
          <Part id={id("coverImage")} title="Cover photo">
            <CoverPhoto
              value={c.cover}
              error={errors.coverImage}
              hint="On the blog list, at the top of the article and in shared links. Landscape, about 1600 × 900."
              getTicket={c.getTicket}
              onChange={c.setCover}
              onUploaded={c.uploaded}
            />
          </Part>
          <AreaField
            id={id("excerpt")}
            label="Summary"
            error={errors.excerpt}
            hint={`For the blog list, Google and shared links. ${c.summary.length} of 300 characters.`}
            name="excerpt"
            value={c.summary}
            onText={(text) => c.setSummary(text)}
            rows={4}
            maxLength={300}
          />
          <ChoiceField
            c={c}
            field="category"
            label="Category"
            options={names.category}
            value={about.category}
            onChange={(category) => onAbout({ category })}
            add="New category"
            example="Calibration"
            none="Choose one"
          />
          <TagInput
            id={id("tags")}
            name="tags"
            label="Tags"
            error={errors.tags}
            hint="Press Enter after each one."
            value={about.tags}
            known={names.tag}
            max={12}
            maxLength={TOPIC_MAX.tag}
            onChange={(tags) => onAbout({ tags })}
          />
          <TextField
            id={id("author")}
            label="Author"
            error={errors.author}
            name="author"
            value={about.author}
            onText={(author) => onAbout({ author })}
            maxLength={80}
            autoComplete="off"
          />
          <TextField
            id={id("publishedAt")}
            label="Date shown"
            error={errors.publishedAt}
            hint="Leave empty for the day it's published."
            name="publishedAt"
            type="date"
            value={about.publishedAt}
            onText={(publishedAt) => onAbout({ publishedAt })}
          />
          <AddressField
            c={c}
            base="/blog/"
            max={100}
            warning="Changing it breaks links people have shared."
          />
        </div>
      </div>
    </aside>
  );
}

const Part = ({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: ReactNode;
}) => (
  <div id={id} className="space-y-1.5">
    <p className="text-sm font-medium">{title}</p>
    {children}
  </div>
);
