// tests/website/slides-policies.test.ts
// Home page slides and the policies: limits, order, photos and the text of each policy.

import { tags } from "next/cache";
import * as L from "@/lib/admin/website/legal";
import { savePolicy } from "@/lib/admin/website/legal-actions";
import * as A from "@/lib/admin/website/slide-actions";
import * as S from "@/lib/admin/website/slides";
import { who } from "@/lib/auth/session";
import { getHeroSlides } from "@/lib/catalog/hero";
import { modelSlots } from "@/lib/catalog/hero-slots";
import { getLegalDoc } from "@/lib/content/legal";
import { destroyed } from "@/lib/images/cloudinary";
import { prisma } from "@/lib/prisma";
import { form as fields, is, said, test } from "../helpers";

const caught = (f: () => Promise<unknown>) => said(f());
const form = (o: Record<string, unknown>) =>
  fields(
    Object.fromEntries(
      Object.entries(o)
        .filter(([, v]) => v !== undefined && v !== null)
        .map(([k, v]) => [k, String(v)]),
    ),
  );
type Slide = NonNullable<Awaited<ReturnType<typeof S.getSlideForEdit>>>;
const slideForm = (s: Slide, more: Record<string, unknown> = {}) =>
  form({
    id: s.id,
    title: s.title,
    text: s.text,
    tagline: s.tagline,
    priceMin: s.priceMin ?? "",
    priceMax: s.priceMax ?? "",
    coverImage: s.coverImage,
    linkHref: s.linkHref,
    highlights: JSON.stringify(s.highlights),
    productIds: JSON.stringify(s.models.map((m) => m.id)),
    intent: "save",
    updatedAt: s.updatedAt.toISOString(),
    ...more,
  });
const raw = () =>
  prisma.heroSlide.findMany({
    orderBy: { position: "asc" },
    include: { products: { orderBy: { position: "asc" } } },
  });
const bare = (r: Awaited<ReturnType<typeof raw>>) =>
  r.map(({ updatedAt: _u, updatedById: _b, products, ...x }) => ({
    ...x,
    // A deleted product leaves a gap in the numbers until the slide is saved
    products: products.map((p, i) => ({ ...p, position: i + 1 })),
  }));

test(async () => {
  const staff =
    await prisma.staff.findFirstOrThrow(); /* ---------------------------------------------------------- slides */
  const start = await raw();
  is("nine slides", start.length, 9);
  const list = await S.listSlides();
  is(
    "list in order",
    list.rows.map((r) => r.id),
    start.map((r) => r.id),
  );
  is(
    "nothing missing",
    list.rows.flatMap((r) => r.gaps),
    [],
  );
  const home = await getHeroSlides();
  is(
    "home page has them",
    home.map((h) => h.id),
    start.map((r) => r.id),
  );
  const pages = await S.slidePages();
  for (const h of home)
    is(
      `page count of ${h.title}`,
      pages.find((p) => p.href === h.href)?.count,
      h.total,
    );

  for (const s of start) {
    const edit = (await S.getSlideForEdit(s.id)) as Slide;
    const r = await A.saveSlide({}, slideForm(edit));
    is(`${s.title} saves`, [r.ok, r.saved], [true, "updated"]);
  }
  is("saved unchanged stays identical", bare(await raw()), bare(start));
  is("no photo deleted", destroyed, []);
  is("home page refreshed", [...(tags as any)].includes("hero"));

  const [a, b, c] = start;
  const first = (await S.getSlideForEdit(a.id)) as Slide;
  is("place", first.place, { index: 0, total: 9 });
  is("editor's name", first.updatedBy, staff.name);
  const r1 = await A.saveSlide({}, slideForm(first, { title: "Multimeters" }));
  is(
    "second person is told",
    (
      await A.saveSlide({}, slideForm(first, { title: "Mine" }))
    ).error?.startsWith("Someone else saved"),
  );
  const r2 = await A.saveSlide(
    {},
    slideForm(first, { title: first.title, updatedAt: r1.updatedAt }),
  );
  is("goes on after its own save", r2.ok);

  // Moving isn't editing
  const opened = (await S.getSlideForEdit(a.id)) as Slide;
  await A.moveSlide(a.id, "down");
  is(
    "moved down",
    (await raw()).slice(0, 3).map((s) => s.id),
    [b.id, a.id, c.id],
  );
  is(
    "places stay 1 to 9",
    (await raw()).map((s) => s.position),
    [1, 2, 3, 4, 5, 6, 7, 8, 9],
  );
  is("a move is no edit", (await A.saveSlide({}, slideForm(opened))).ok);
  await A.moveSlide(a.id, "up");
  await A.moveSlide(a.id, "up");
  await A.moveSlide(start[8].id, "down");
  is(
    "ends stay where they are",
    (await raw()).map((s) => s.id),
    start.map((s) => s.id),
  );
  await Promise.all([
    A.moveSlide(b.id, "down"),
    A.moveSlide(start[5].id, "up"),
    A.moveSlide(c.id, "down"),
  ]);
  is(
    "three at once keep nine places",
    (await raw()).map((s) => s.position),
    [1, 2, 3, 4, 5, 6, 7, 8, 9],
  );

  // Hide, show
  is("hide", await A.showSlide(a.id, false), {});
  is(
    "not on the home page",
    (await getHeroSlides()).some((h) => h.id === a.id),
    false,
  );
  is(
    "place of a hidden one",
    ((await S.getSlideForEdit(a.id)) as Slide).place.total,
    9,
  );
  let hid = (await S.getSlideForEdit(a.id)) as Slide;
  is("status hidden", hid.status, "DRAFT");
  is(
    "stays hidden on save",
    (await A.saveSlide({}, slideForm(hid))).saved,
    "draft",
  );
  hid = (await S.getSlideForEdit(a.id)) as Slide;
  const empty = await A.saveSlide(
    {},
    slideForm(hid, { coverImage: "", text: "", tagline: "" }),
  );
  is("a hidden one may lack things", [empty.ok, empty.saved], [true, "draft"]);
  is("a photo that isn't ours is left alone", destroyed.length, 0);
  is(
    "list tells what's missing",
    (await S.listSlides()).rows
      .find((r) => r.id === a.id)
      ?.gaps.map((g) => g.label),
    ["Photo", "Text", "Line above the title"],
  );
  is(
    "can't show it from the list",
    (await A.showSlide(a.id, true)).error,
    "Add a photo of the range.",
  );
  hid = (await S.getSlideForEdit(a.id)) as Slide;
  const no = await A.saveSlide({}, slideForm(hid, { intent: "publish" }));
  is(
    "nor from the form",
    [no.ok, no.fieldErrors],
    [
      undefined,
      {
        coverImage: "Add a photo of the range",
        text: "Write a sentence or two about this range",
      },
    ],
  );
  const yes = await A.saveSlide(
    {},
    slideForm(hid, {
      intent: "publish",
      coverImage: first.coverImage,
      text: first.text,
      tagline: first.tagline,
    }),
  );
  is("shown once filled in", yes.saved, "published");
  hid = (await S.getSlideForEdit(a.id)) as Slide;
  is(
    "hide from the form",
    (await A.saveSlide({}, slideForm(hid, { intent: "unpublish" }))).saved,
    "unpublished",
  );
  await A.showSlide(a.id, true);

  // Fields
  const now = (await S.getSlideForEdit(a.id)) as Slide;
  const err = async (m: Record<string, unknown>) =>
    (await A.saveSlide({}, slideForm(now, m))).fieldErrors;
  is("short title", Object.keys((await err({ title: "ab" })) ?? {}), ["title"]);
  is(
    "only a high price",
    Object.keys((await err({ priceMin: "", priceMax: "500" })) ?? {}),
    ["priceMin"],
  );
  is(
    "high below low",
    Object.keys((await err({ priceMin: "500", priceMax: "400" })) ?? {}),
    ["priceMax"],
  );
  is(
    "price with decimals",
    Object.keys((await err({ priceMin: "10.5" })) ?? {}),
    ["priceMin"],
  );
  is(
    "unsafe photo link",
    Object.keys((await err({ coverImage: "http://x.y/z.png" })) ?? {}),
    ["coverImage"],
  );
  is(
    "page elsewhere",
    Object.keys((await err({ linkHref: "https://x.y" })) ?? {}),
    ["linkHref"],
  );
  is(
    "page elsewhere, short",
    Object.keys((await err({ linkHref: "//x.y" })) ?? {}),
    ["linkHref"],
  );
  is(
    "half a highlight",
    (
      await err({
        highlights: JSON.stringify([{ label: "Safety", value: "" }]),
      })
    )?.highlights,
    "Give each highlight a value",
  );
  is(
    "seven highlights",
    (
      await err({
        highlights: JSON.stringify(Array(7).fill({ label: "a", value: "b" })),
      })
    )?.highlights,
    "A slide has room for 6 highlights",
  );
  is("unreadable list", Object.keys((await err({ productIds: "{" })) ?? {}), [
    "productIds",
  ]);
  is(
    "nothing saved by those",
    (await prisma.heroSlide.findUniqueOrThrow({ where: { id: a.id } }))
      .updatedAt,
    now.updatedAt,
  );
  const ids = now.models.map((m) => m.id);
  const other = await prisma.product
    .findFirstOrThrow({
      where: { status: { not: "ACTIVE" }, id: { notIn: ids } },
    })
    .catch(() => null);
  const order = [
    ids[2],
    ids[0],
    ids[2],
    "01a2bdac-0000-7000-8000-000000000000",
    ...(other ? [other.id] : []),
  ];
  const r3 = await A.saveSlide(
    {},
    slideForm(now, {
      productIds: JSON.stringify(order),
      priceMin: "12,500",
      priceMax: "৳ 30,000",
      highlights: JSON.stringify([
        { label: "Safety", value: "CAT IV", icon: "voltage" },
      ]),
    }),
  );
  is("saves models and prices", r3.ok);
  const after = (await S.getSlideForEdit(a.id)) as Slide;
  is(
    "order kept, once each, unknown left out",
    after.models.map((m) => m.id),
    [ids[2], ids[0], ...(other ? [other.id] : [])],
  );
  is("prices", [after.priceMin, after.priceMax], [12500, 30000]);
  is("icon kept", after.highlights, [
    { label: "Safety", value: "CAT IV", icon: "voltage" },
  ]);
  is(
    "unpublished left off the home page",
    (await getHeroSlides()).find((h) => h.id === a.id)?.models.length,
    2,
  );

  // Full
  await A.saveSlideLimit("9");
  const blank = {
    title: "New range",
    text: "",
    tagline: "",
    priceMin: "",
    priceMax: "",
    coverImage: "",
    linkHref: "",
    highlights: "[]",
    productIds: "[]",
    intent: "save",
  };
  const tenth = await A.saveSlide(
    {},
    form({
      ...blank,
      text: "A line of text about it",
      coverImage: a.coverImage,
      intent: "publish",
    }),
  );
  is("a tenth isn't shown", !tenth.ok && Boolean(tenth.error), true);

  // Delete: admins only
  who.role = "STAFF";
  is(
    "staff can't delete",
    await caught(() => A.deleteSlide(b.id, true)),
    "NOT ADMIN",
  );
  is(
    "staff can edit",
    (await A.saveSlide({}, slideForm((await S.getSlideForEdit(b.id)) as Slide)))
      .ok,
  );
  who.role = "ADMIN";
  const n0 = await prisma.product.count();
  const d0 = destroyed.length;
  const gone = (await raw())[3];
  const times = new Map(
    (await raw()).map((s) => [s.id, s.updatedAt.toISOString()]),
  );
  is("delete from the list", await A.deleteSlide(gone.id, true), {});
  is(
    "places close up",
    (await raw()).map((s) => s.position),
    [1, 2, 3, 4, 5, 6, 7, 8],
  );
  is(
    "others don't count as edited",
    (await raw()).every((s) => times.get(s.id) === s.updatedAt.toISOString()),
  );
  is("products stay", await prisma.product.count(), n0);
  is("no photo of others deleted", destroyed.length, d0);
  is(
    "gone already",
    (await A.deleteSlide(gone.id, true)).error,
    "This slide no longer exists.",
  );
  is(
    "delete on its page goes back",
    await caught(() => A.deleteSlide(start[8].id)),
    "REDIRECT /admin/featured?deleted=1",
  );

  // Add
  const at = await caught(() => A.saveSlide({}, form(blank)));
  is(
    "added hidden",
    /^REDIRECT \/admin\/featured\/[0-9a-f-]{36}\?created=1$/.test(at),
    true,
  );
  const all = await raw();
  is(
    "at the end, hidden",
    [all.at(-1)?.title, all.at(-1)?.position, all.at(-1)?.active],
    ["New range", 8, false],
  );
  is(
    "can't add one shown without a photo",
    Object.keys(
      (await A.saveSlide({}, form({ ...blank, intent: "publish" })))
        .fieldErrors ?? {},
    ),
    ["coverImage", "text"],
  );
  // A gap in the places
  await prisma.heroSlide.update({
    where: { id: all[7].id },
    data: { position: 9 },
  });
  await caught(() =>
    A.saveSlide({}, form({ ...blank, title: "Fills the gap" })),
  );
  is(
    "goes after the last one",
    (await raw()).map((s) => s.position),
    [1, 2, 3, 4, 5, 6, 7, 9, 10],
  );

  // Uploads
  const shared = (await raw())[0].image;
  const d1 = destroyed.length;
  await A.discardSlideImages([
    shared,
    "https://res.cloudinary.com/x/image/upload/v1/sirc/hero/never-used.png",
    "https://res.cloudinary.com/x/image/upload/v1/sirc/products/a.png",
    "https://else.where/a.png",
  ]);
  is("only the unused upload goes", destroyed.slice(d1), [
    "sirc/hero/never-used",
  ]);

  // Finder
  const onPage = await A.findSlideModels(
    "",
    "/category/electrical/clamp-meters",
  );
  is(
    "page first",
    [onPage.models.length, onPage.more, onPage.models.every((m) => m.live)],
    [30, true, true],
  );
  is(
    "nothing without a page",
    (await A.findSlideModels("", "")).models.length,
    0,
  );
  is(
    "nothing for another page",
    (await A.findSlideModels("", "/about")).models.length,
    0,
  );
  const hits = await A.findSlideModels(
    "fluke 87",
    "/category/electrical/clamp-meters",
  );
  is(
    "search finds",
    hits.models.some((m) => m.label.includes("87")),
  );

  // Same rule as the slider had
  const old = (m: number, t: number, href: string, h: number) => {
    const cap = h > 0 && m > 0 ? 8 : 12;
    const rest =
      m > cap || (t > m && href !== "" && !href.startsWith("/product/"));
    const room = Math.min(m, rest ? cap - 1 : cap);
    return rest && room > cap / 2 && room % 2 === 0 ? room - 1 : room;
  };
  let same = true;
  for (let m = 0; m <= 41; m++)
    for (const t of [0, m, m + 5])
      for (const href of ["", "/category/a", "/product/x"])
        for (const h of [0, 3])
          if (
            modelSlots({ models: m, total: t, href, highlights: h }).shown !==
            old(m, t, href, h)
          )
            same = false;
  is("room for models as before", same);

  /* -------------------------------------------------------- policies */
  const legal = () => prisma.legalPage.findMany({ orderBy: { slug: "asc" } });
  const l0 = await legal();
  is(
    "three, in order of the links",
    (await L.listPolicies()).map((p) => [p.slug, p.day]),
    [
      ["privacy", "2026-12-06"],
      ["terms", "2026-12-06"],
      ["returns", "2026-12-06"],
    ],
  );
  type P = Awaited<ReturnType<typeof L.getPolicyForEdit>>;
  const pf = (p: P, m: Record<string, unknown> = {}) =>
    form({
      id: p.slug,
      title: p.title,
      summary: p.summary,
      body: JSON.stringify(p.body),
      updatedAt: p.version,
      ...m,
    });
  const strip = (r: typeof l0) => r.map(({ updatedById: _b, ...x }) => x);
  for (const slug of ["privacy", "terms", "returns"] as const)
    is(
      `${slug} saves`,
      (
        await savePolicy(
          {},
          pf(await L.getPolicyForEdit(slug), { date: "keep" }),
        )
      ).saved,
      "updated",
    );
  is(
    "saved unchanged with its date stays identical",
    strip(await legal()),
    strip(l0),
  );
  is(
    "its page refreshed",
    ["legal:privacy", "legal:terms", "legal:returns"].every((t) =>
      [...(tags as any)].includes(t),
    ),
  );
  const p1 = await L.getPolicyForEdit("terms");
  const s1 = await savePolicy({}, pf(p1, { date: "keep", title: "Terms" }));
  is(
    "small fix keeps the date",
    (await getLegalDoc("terms"))?.updated,
    "2026-12-06",
  );
  is(
    "second person is told, even then",
    (await savePolicy({}, pf(p1, { title: "Mine" }))).error?.startsWith(
      "Someone else saved",
    ),
  );
  is(
    "goes on after its own save",
    (await savePolicy({}, pf(p1, { updatedAt: s1.updatedAt }))).ok,
  );
  const p2 = await L.getPolicyForEdit("terms");
  is(
    "today by default",
    [p2.day, (await getLegalDoc("terms"))?.updated],
    [p2.today, p2.today],
  );
  is(
    "short summary",
    Object.keys(
      (await savePolicy({}, pf(p2, { summary: "Short" }))).fieldErrors ?? {},
    ),
    ["summary"],
  );
  is(
    "no text",
    (await savePolicy({}, pf(p2, { body: '{"type":"doc","content":[]}' })))
      .fieldErrors?.body,
    "The policy text can't be empty",
  );
  is(
    "unknown one",
    (await savePolicy({}, pf(p2, { id: "cookies" }))).error,
    "This policy doesn't exist.",
  );
  who.role = "STAFF";
  is(
    "staff can't save",
    await caught(() => savePolicy({}, pf(p2))),
    "NOT ADMIN",
  );
  is("or open", await caught(() => L.getPolicyForEdit("terms")), "NOT ADMIN");
  is("or list", await caught(() => L.listPolicies()), "NOT ADMIN");
  who.role = "ADMIN";
  await prisma.legalPage.delete({ where: { slug: "returns" } });
  const p3 = await L.getPolicyForEdit("returns");
  is(
    "not written yet",
    [p3.title, p3.day, p3.version],
    ["Returns & refunds", null, "new"],
  );
  is(
    "written for the first time",
    (
      await savePolicy(
        {},
        pf(p3, {
          summary: "What to do if an order arrives damaged.",
          body: JSON.stringify(p1.body),
        }),
      )
    ).saved,
    "published",
  );
  await prisma.legalPage.update({
    where: { slug: "returns" },
    data: { updatedAt: new Date("2026-12-30T20:30:00Z") },
  });
  is(
    "date as in Bangladesh, after midnight too",
    (await getLegalDoc("returns"))?.updated,
    "2026-12-31",
  );
});
