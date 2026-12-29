// src/components/admin/website/page-words.ts
// How the lists and forms say whether something is shown: pages are on the website or a
// draft, slides are on the home page or hidden.

/** What a save did. */
type Saved = "draft" | "published" | "unpublished" | "updated";

export type PageWords = {
  on: string;
  off: string;
  /** Several of them, as a tab. */
  offs: string;
  /** Under their number, and in its place when there are none. */
  waiting: string;
  none: string;
  /** Link to where it shows. */
  see: string;
  show: string;
  hide: string;
  /** Before suggesting `hide` instead of deleting. */
  only: string;
  /** On the form's card while it isn't shown. */
  note: string;
  saveOff: string;
  saveOn: string;
  saved: Record<Saved, string>;
};

export const siteWords: PageWords = {
  on: "On the website",
  off: "Draft",
  offs: "Drafts",
  waiting: "Not on the website yet",
  none: "Nothing waiting",
  see: "See on the website",
  show: "Put on the website",
  hide: "Take off the website",
  only: "Only want it off the website?",
  note: "Only staff see it until you publish it.",
  saveOff: "Save draft",
  saveOn: "Save and publish",
  saved: {
    draft: "Draft saved",
    published: "Published",
    unpublished: "Off the website, kept as a draft",
    updated: "Saved, and on the website now",
  },
};

export const homeWords: PageWords = {
  on: "On the home page",
  off: "Hidden",
  offs: "Hidden",
  waiting: "Kept here for later",
  none: "All slides are shown",
  see: "See the home page",
  show: "Show on the home page",
  hide: "Hide from the home page",
  only: "Only want it off the home page?",
  note: "Customers don't see it until you show it.",
  saveOff: "Save, keep hidden",
  saveOn: "Save and show",
  saved: {
    draft: "Saved, still hidden",
    published: "Saved, and on the home page now",
    unpublished: "Hidden from the home page",
    updated: "Saved, and on the home page now",
  },
};

/** Policies have no drafts. */
export const policyWords: PageWords = {
  ...siteWords,
  off: "Not written yet",
  note: "The link to it at the bottom of the website leads nowhere until it's written.",
};
