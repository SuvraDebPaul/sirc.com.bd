// src/content/blog.ts
// Blog post list (metadata only, small enough for the menus). Bodies live in blog-bodies.ts.
// To publish a post: add it here and its body in blog-bodies.ts. Menu cards that point at
// its slug start showing automatically; until then they fall back to a published guide.

export type Post = {
  slug: string;
  title: string;
  excerpt: string;
  category: string;
  author: string;
  /** YYYY-MM-DD */
  publishedAt: string;
  readMinutes: number;
  tags: string[];
};

export const posts: Post[] = [
  {
    slug: "how-often-should-instruments-be-calibrated",
    title: "How often should your instruments be calibrated?",
    excerpt:
      "Twelve months is a convention, not a rule. The right interval comes from drift, duty and what a wrong reading costs.",
    category: "Calibration",
    author: "SIRC Engineering",
    publishedAt: "2026-08-05",
    readMinutes: 6,
    tags: ["Calibration", "Intervals", "Drift", "Compliance"],
  },
  {
    slug: "reading-a-calibration-certificate",
    title: "How to read a calibration certificate",
    excerpt:
      "A pass stamp tells you almost nothing. Here is what to look for — and which omissions should worry you.",
    category: "Quality",
    author: "SIRC Engineering",
    publishedAt: "2026-07-24",
    readMinutes: 8,
    tags: ["Certificates", "Uncertainty", "Traceability", "Audit"],
  },
  {
    slug: "thermographic-survey-what-to-expect",
    title: "Thermographic surveys: what a good one looks like",
    excerpt:
      "A hot spot without a load figure is not a finding. What to ask for before you book a thermal survey.",
    category: "Inspection",
    author: "SIRC Engineering",
    publishedAt: "2026-07-09",
    readMinutes: 7,
    tags: ["Thermography", "Inspection", "Preventive maintenance"],
  },
];

export const getPost = (slug: string) => posts.find((p) => p.slug === slug);

/** Newest first. */
export const sortedPosts = () =>
  [...posts].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));

/** True for links to a published post (and for any non-blog link). */
export const isLiveLink = (href: string) =>
  !href.startsWith("/blog/") || Boolean(getPost(href.slice(6)));
