// tests/website/posts-solutions.test.ts
// Blog posts and solution areas: saving, publishing, dates and links between pages.
import { tags } from "next/cache";
import {
  joinServiceLine,
  splitServiceLine,
} from "@/config/menus/solutions-menu";
import {
  deletePost,
  savePost,
  showPost,
} from "@/lib/admin/website/post-actions";
import { getPostForEdit, listPosts } from "@/lib/admin/website/posts";
import {
  deleteSolution,
  saveSolution,
  showSolution,
} from "@/lib/admin/website/solution-actions";
import {
  getSolutionForEdit,
  listSolutions,
} from "@/lib/admin/website/solutions";
import { who } from "@/lib/auth/session";
import { destroyed } from "@/lib/images/cloudinary";
import { prisma } from "@/lib/prisma";

const g: any = {
  get who() {
    return who;
  },
  set who(v: any) {
    Object.assign(who, v);
  },
  get tags() {
    return [...(tags as any)];
  },
  gone: destroyed,
};

import { check, form as fd, save, test } from "../helpers";

const strip = ({ updatedAt: _a, updatedById: _b, ...r }: any) =>
  JSON.stringify(r, Object.keys(r).sort().length ? undefined : undefined);
const go = async (action: Promise<unknown>): Promise<any> => {
  const r = await save(action);
  return r.to
    ? { thrown: `REDIRECT ${r.to}` }
    : r.error === "NOT ADMIN"
      ? { thrown: r.error }
      : r;
};
test(async () => {
  // lists
  const posts = await listPosts();
  const sol = await listSolutions();
  check("21 articles", posts.rows.length === 21);
  // Counted here, as links go when a product is no longer sold
  const linkless = (
    await prisma.post.findMany({ select: { slug: true, body: true } })
  )
    .filter((p) => !JSON.stringify(p.body).includes('"/product/'))
    .map((p) => p.slug);
  const lacking = posts.rows.filter((r) => r.gaps.length);
  check(
    "those without product links are pointed out",
    lacking.every(
      (r) => r.gaps.map((x) => x.label).join() === "Product links",
    ) &&
      lacking
        .map((r) => r.slug)
        .sort()
        .join() === linkless.sort().join(),
    [lacking.map((r) => [r.slug, r.gaps]), linkless],
  );
  check(
    "newest first",
    posts.rows.every(
      (r, i, a) => !i || a[i - 1].publishedAt! >= r.publishedAt!,
    ),
  );
  check(
    "11 solutions, 1 lacks instruments",
    sol.rows.length === 11 &&
      sol.rows.filter((r) => r.gaps.length).length === 1 &&
      sol.rows.find((r) => r.gaps.length)?.gaps[0].label === "Instruments",
    sol.rows.filter((r) => r.gaps.length),
  );
  // saving without changing anything
  const formOf = (p: any) => ({
    id: p.id,
    title: p.title,
    slug: p.slug,
    excerpt: p.excerpt,
    category: p.category,
    author: p.author,
    tags: p.tags.join(", "),
    coverImage: p.coverImage,
    publishedAt: p.publishedAt,
    body: JSON.stringify(p.body),
    updatedAt: p.updatedAt.toISOString(),
    intent: "save",
  });
  const same = async (before: any, after: any) =>
    strip(before) === strip(after);
  // A sentence can be stored in pieces that look the same; a save makes them one
  const joined = (n: any): any => {
    if (!n.content) return n;
    const content: any[] = [];
    for (const c of n.content.map(joined)) {
      const last = content.at(-1);
      if (
        c.type === "text" &&
        last?.type === "text" &&
        JSON.stringify(c.marks) === JSON.stringify(last.marks)
      )
        content[content.length - 1] = { ...last, text: last.text + c.text };
      else content.push(c);
    }
    return { ...n, content };
  };
  const whole = (p: any) => ({ ...p, body: joined(p.body) });
  let kept = 0;
  const dates: string[] = [];
  for (const { id } of posts.rows) {
    const b: any = await prisma.post.findUnique({ where: { id } });
    const r = await go(savePost({}, fd(formOf(await getPostForEdit(id)))));
    const a: any = await prisma.post.findUnique({ where: { id } });
    const { publishedAt: x, ...bb } = b;
    const { publishedAt: y, ...aa } = a;
    if (r.ok && r.saved === "updated" && (await same(whole(bb), aa))) kept++;
    else check(`unchanged ${b.slug}`, false, r);
    if (x.toISOString().slice(0, 10) !== y.toISOString().slice(0, 10))
      dates.push(b.slug);
  }
  check("articles unchanged", kept === 21, kept);
  check("dates unchanged", !dates.length, dates);
  const sForm = (s: any) => ({
    id: s.id,
    name: s.name,
    slug: s.slug,
    icon: s.icon,
    summary: s.summary,
    intro: JSON.stringify(s.intro),
    services: s.services
      .map(splitServiceLine)
      .map((j: any) => joinServiceLine(j.name, j.text))
      .join("\n"),
    outcomes: s.outcomes.join("\n"),
    productCategories: [...s.productCategories].reverse(),
    coreService: s.coreService,
    highlightCategory: s.highlightCategory,
    highlightText: s.highlightText,
    storyPost: s.storyPost,
    coverImage: s.coverImage,
    updatedAt: s.updatedAt.toISOString(),
    intent: "save",
  });
  kept = 0;
  for (const { id } of sol.rows) {
    const b = await prisma.solution.findUnique({ where: { id } });
    const r = await go(
      saveSolution({}, fd(sForm(await getSolutionForEdit(id)))),
    );
    const a = await prisma.solution.findUnique({ where: { id } });
    if (r.ok && (await same(b, a))) kept++;
    else check(`unchanged ${b?.slug}`, false, [r, strip(b).slice(0, 100)]);
  }
  check("solutions unchanged, instruments in their order", kept === 11, kept);
  check("no photo deleted", g.gone.length === 0, g.gone);
  // someone else saved in between
  const one: any = await getPostForEdit(posts.rows[0].id);
  const first = await go(
    savePost({}, fd({ ...formOf(one), title: "First change here" })),
  );
  const second = await go(
    savePost({}, fd({ ...formOf(one), title: "Second change here" })),
  );
  check(
    "second save is stopped",
    first.ok &&
      /Someone else/.test(second.error ?? "") &&
      (await prisma.post.findUnique({ where: { id: one.id } }))?.title ===
        "First change here",
    second,
  );
  check(
    "next save with the new time works",
    (await go(savePost({}, fd({ ...formOf(one), updatedAt: first.updatedAt }))))
      .ok,
  );
  // a new article, from draft to website
  g.who.role = "STAFF";
  const doc = (t: string) =>
    JSON.stringify({
      type: "doc",
      content: t
        ? [{ type: "paragraph", content: [{ type: "text", text: t }] }]
        : [],
    });
  const blank = {
    title: "Testing a new article",
    slug: "",
    excerpt: "",
    category: "Quality",
    author: "SIRC Engineering",
    tags: "a, b, a",
    coverImage: "",
    publishedAt: "",
    body: doc(""),
  };
  const p1 = await go(savePost({}, fd({ ...blank, intent: "publish" })));
  check(
    "can't publish without summary and text",
    p1.fieldErrors?.excerpt && p1.fieldErrors?.body && p1.error,
    p1,
  );
  const p2 = await go(savePost({}, fd({ ...blank, intent: "save" })));
  check(
    "draft saved",
    /^REDIRECT \/admin\/posts\/.*created=1/.test(p2.thrown ?? ""),
    p2,
  );
  const nw = await prisma.post.findUniqueOrThrow({
    where: { slug: "testing-a-new-article" },
  });
  check(
    "draft, tags once",
    nw.status === "DRAFT" && !nw.publishedAt && nw.tags.join() === "a,b",
    nw,
  );
  const listed = (await listPosts()).rows[0];
  check(
    "draft first, says what's missing",
    listed.id === nw.id &&
      listed.gaps.map((x) => x.label).join() === "Summary,Text,Cover photo",
    listed,
  );
  const p3 = await go(showPost(nw.id, true));
  check("list refuses an unfinished one", /summary/.test(p3.error ?? ""), p3);
  const p4 = await go(
    savePost(
      {},
      fd({
        ...blank,
        id: nw.id,
        slug: nw.slug,
        excerpt: "A summary that is long enough.",
        body: doc("Hello"),
        intent: "publish",
      }),
    ),
  );
  const n2 = await prisma.post.findUniqueOrThrow({ where: { id: nw.id } });
  check(
    "published with a date",
    p4.saved === "published" && n2.status === "PUBLISHED" && n2.publishedAt,
    p4,
  );
  await showPost(nw.id, false);
  const n3 = await prisma.post.findUniqueOrThrow({ where: { id: nw.id } });
  await showPost(nw.id, true);
  const n4 = await prisma.post.findUniqueOrThrow({ where: { id: nw.id } });
  check(
    "off and on again, same date",
    n3.status === "DRAFT" &&
      n4.status === "PUBLISHED" &&
      +n4.publishedAt! === +n2.publishedAt!,
  );
  const p5 = await go(
    savePost(
      {},
      fd({ ...blank, title: "Another one here", slug: "battery-testing" }),
    ),
  );
  check("address taken", p5.fieldErrors?.slug && p5.error, p5);
  check(
    "staff can't delete",
    (await go(deletePost(nw.id, true))).thrown === "NOT ADMIN" &&
      (await go(deleteSolution(sol.rows[0].id, true))).thrown === "NOT ADMIN",
  );
  // solutions
  const s1 = await go(
    saveSolution(
      {},
      fd({
        name: "Motor testing",
        summary: "",
        intro: doc(""),
        services: "",
        outcomes: "",
        coverImage: "",
        intent: "publish",
      }),
    ),
  );
  check(
    "can't publish without summary and jobs",
    s1.fieldErrors?.summary && s1.fieldErrors?.services,
    s1,
  );
  const s2 = await go(
    saveSolution(
      {},
      fd({
        name: "Motor testing",
        summary: "",
        intro: doc(""),
        services: joinServiceLine("Surge test: fast", "finds weak turns"),
        outcomes: "",
        coverImage: "",
        productCategories: ["electrical", "nope"],
        intent: "save",
      }),
    ),
  );
  const sn = await prisma.solution.findUniqueOrThrow({
    where: { slug: "motor-testing" },
  });
  check(
    "new area last, colon kept out of the name",
    /created=1/.test(s2.thrown ?? "") &&
      sn.sortOrder > 10 &&
      splitServiceLine(sn.services[0]).name === "Surge test - fast" &&
      sn.productCategories.join() === "electrical",
    [s2, sn.services, sn.productCategories],
  );
  check("list refuses unfinished", (await go(showSolution(sn.id, true))).error);
  const el: any = await getSolutionForEdit(sol.rows[0].id);
  const linked = await prisma.industry.count({
    where: { solutions: { has: el.slug } },
  });
  const s3 = await go(
    saveSolution({}, fd({ ...sForm(el), slug: "electrical-tests" })),
  );
  check(
    "links follow a new address",
    s3.ok &&
      linked > 0 &&
      (await prisma.industry.count({
        where: { solutions: { has: "electrical-tests" } },
      })) === linked,
    [s3, linked],
  );
  g.who.role = "ADMIN";
  const cover =
    "https://res.cloudinary.com/x/image/upload/v1/sirc/blog/t/1.jpg";
  await prisma.post.update({
    where: { id: nw.id },
    data: { coverImage: cover },
  });
  const d1 = await go(deletePost(nw.id, true));
  const d2 = await go(deleteSolution(sn.id));
  check(
    "deleted from the list stays, from its page goes back",
    !d1.thrown &&
      !d1.error &&
      d2.thrown === "REDIRECT /admin/solutions?deleted=1" &&
      !(await prisma.post.findUnique({ where: { id: nw.id } })),
    [d1, d2],
  );
  check(
    "its photo is deleted too",
    destroyed.includes("sirc/blog/t/1"),
    destroyed,
  );
  check(
    "the website is refreshed",
    g.tags.includes("posts") &&
      g.tags.includes("solutions") &&
      g.tags.includes("industries"),
  );
});
