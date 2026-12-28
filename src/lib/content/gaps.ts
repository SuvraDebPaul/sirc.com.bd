// src/lib/content/gaps.ts
// What an article, solution area, service, industry, activity, album, slide or policy still
// lacks. The
// lists, the forms and the saves all ask here, so they agree on what's missing and on what a
// published page can't do without.

export type Gap = {
  /** "Cover photo" */
  label: string;
  /** The form field it's filled in at. */
  field: string;
  /** Said when the page can't be published without it. */
  must?: string;
};

const unless = (ok: unknown, gap: Gap) => (ok ? [] : [gap]);

export const postGaps = (p: {
  summary: string;
  text: boolean;
  cover: unknown;
  productLinks: unknown;
}): Gap[] => [
  ...unless(p.summary.trim().length >= 20, {
    label: "Summary",
    field: "excerpt",
    must: "Write a one or two sentence summary (20+ characters)",
  }),
  ...unless(p.text, {
    label: "Text",
    field: "body",
    must: "Write the article before publishing",
  }),
  ...unless(p.cover, { label: "Cover photo", field: "coverImage" }),
  // Readers go on to the shop through them. They only count once there's a text.
  ...unless(p.productLinks || !p.text, {
    label: "Product links",
    field: "body",
  }),
];

const summaryGap: Gap = {
  label: "Summary",
  field: "summary",
  must: "Write a one-sentence summary (20+ characters)",
};

export const solutionGaps = (s: {
  summary: string;
  text: boolean;
  jobs: number;
  outcomes: number;
  cover: unknown;
  instruments: number;
  guide: unknown;
}): Gap[] => [
  ...unless(s.summary.trim().length >= 20, summaryGap),
  ...unless(s.text, { label: "Introduction", field: "intro" }),
  ...unless(s.jobs, {
    label: "What we do",
    field: "services",
    must: "List at least one service under What we do",
  }),
  ...unless(s.outcomes, { label: "What you receive", field: "outcomes" }),
  ...unless(s.cover, { label: "Cover photo", field: "coverImage" }),
  ...unless(s.instruments, {
    label: "Instruments",
    field: "productCategories",
  }),
  ...unless(s.guide, { label: "Guide article", field: "storyPost" }),
];

export const serviceGaps = (s: {
  summary: string;
  text: boolean;
  scope: number;
  receives: number;
  steps: number;
  questions: number;
  cover: unknown;
  instruments: number;
  areas: number;
}): Gap[] => [
  ...unless(s.summary.trim().length >= 20, summaryGap),
  ...unless(s.scope, {
    label: "Scope",
    field: "scope",
    must: "Write at least one point under Scope",
  }),
  ...unless(s.receives, { label: "What you receive", field: "deliverables" }),
  ...unless(s.steps, { label: "How it works", field: "process" }),
  ...unless(s.questions, { label: "Questions", field: "faqs" }),
  ...unless(s.text, { label: "Overview", field: "overview" }),
  ...unless(s.cover, { label: "Cover photo", field: "coverImage" }),
  ...unless(s.instruments, {
    label: "Instruments",
    field: "productCategories",
  }),
  ...unless(s.areas, { label: "Solution areas", field: "solutions" }),
];

export const industryGaps = (i: {
  summary: string;
  text: boolean;
  needs: number;
  instruments: number;
  areas: number;
  services: number;
  cover: unknown;
  guide: unknown;
}): Gap[] => [
  ...unless(i.summary.trim().length >= 20, summaryGap),
  ...unless(i.needs, {
    label: "Where we help",
    field: "needs",
    must: "Add at least one card under Where we help",
  }),
  ...unless(i.instruments, { label: "Instruments", field: "products" }),
  ...unless(i.text, { label: "Introduction", field: "intro" }),
  ...unless(i.cover, { label: "Cover photo", field: "coverImage" }),
  ...unless(i.areas, { label: "Solution areas", field: "solutions" }),
  ...unless(i.services, { label: "Services", field: "services" }),
  ...unless(i.guide, { label: "Guide article", field: "storyPost" }),
];

export const activityGaps = (a: {
  summary: string;
  text: boolean;
  kind: string;
  cover: unknown;
  /** The service or solution area it leads to. */
  link: unknown;
}): Gap[] => [
  ...unless(a.summary.trim().length >= 20, summaryGap),
  ...unless(a.text, {
    label: "What the job involves",
    field: "body",
    must: "Write what the job involves",
  }),
  ...unless(a.cover, { label: "Cover photo", field: "coverImage" }),
  ...unless(a.kind.trim(), { label: "Kind of work", field: "kind" }),
  ...unless(a.link, { label: "Learn more link", field: "relatedHref" }),
];

export const albumGaps = (a: {
  summary: string;
  photos: number;
  /** Photos with a caption. */
  captions: number;
}): Gap[] => [
  ...unless(a.photos, {
    label: "Photos",
    field: "photos",
    must: "Add at least one photo",
  }),
  ...unless(a.captions >= a.photos, { label: "Captions", field: "photos" }),
  ...unless(a.summary.trim(), { label: "Summary", field: "summary" }),
];

export const slideGaps = (s: {
  text: string;
  tagline: string;
  photo: unknown;
  /** Published ones. */
  models: number;
  highlights: number;
  /** The page it opens. */
  link: unknown;
}): Gap[] => [
  ...unless(s.photo, {
    label: "Photo",
    field: "coverImage",
    must: "Add a photo of the range",
  }),
  ...unless(s.text.trim().length >= 10, {
    label: "Text",
    field: "text",
    must: "Write a sentence or two about this range",
  }),
  ...unless(s.tagline.trim(), {
    label: "Line above the title",
    field: "tagline",
  }),
  ...unless(s.models, { label: "Models", field: "productIds" }),
  ...unless(s.highlights, { label: "Highlights", field: "highlights" }),
  ...unless(s.link, { label: "Page it opens", field: "linkHref" }),
];

export const policyGaps = (p: { summary: string; text: boolean }): Gap[] => [
  ...unless(p.summary.trim().length >= 20, summaryGap),
  ...unless(p.text, {
    label: "Text",
    field: "body",
    must: "The policy text can't be empty",
  }),
];

/** What keeps it from being published: a message for each form field. */
export const blockers = (gaps: Gap[]) =>
  Object.fromEntries(gaps.flatMap((g) => (g.must ? [[g.field, g.must]] : [])));
