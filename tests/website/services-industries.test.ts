// tests/website/services-industries.test.ts
// Services and industries: saving, publishing, menu cards, and links that follow a new address.

import { tags } from "next/cache";
import { industryHighlight } from "@/config/menus/industries-menu";
import { saveCategory } from "@/lib/admin/catalogue/taxonomy-actions";
import {
  getIndustryForEdit,
  listIndustries,
} from "@/lib/admin/website/industries";
import {
  deleteIndustry,
  saveIndustry,
  showIndustry,
} from "@/lib/admin/website/industry-actions";
import {
  deleteService,
  saveService,
  showService,
} from "@/lib/admin/website/service-actions";
import { getServiceForEdit, listServices } from "@/lib/admin/website/services";
import { who } from "@/lib/auth/session";
import { getCatalogMenu } from "@/lib/catalog/menu";
import { getPublishedIndustries } from "@/lib/content/industries";
import { destroyed } from "@/lib/images/cloudinary";
import { prisma } from "@/lib/prisma";
import { check, form as fd, said, test } from "../helpers";

const caught = async (f: () => Promise<unknown>) =>
  String((await said(f())) ?? "");
test(async () => {
  const strip = ({ updatedAt, updatedById, ...r }: Record<string, unknown>) =>
    JSON.stringify(r);

  const serviceData = async (id: string) => {
    const s = await getServiceForEdit(id);
    if (!s) throw new Error("gone");
    return {
      id,
      title: s.title,
      slug: s.slug,
      icon: s.icon ?? "",
      summary: s.summary,
      overview: JSON.stringify(s.overview),
      scope: s.scope.join("\n"),
      deliverables: s.deliverables.join("\n"),
      process: JSON.stringify(s.process),
      faqs: JSON.stringify(s.faqs),
      productCategories: [...s.productCategories].sort(),
      solutions: [...s.solutions].sort(),
      coverImage: s.coverImage ?? "",
      updatedAt: s.updatedAt.toISOString(),
      intent: "save",
    } as Record<string, string | string[]>;
  };
  const industryData = async (id: string) => {
    const i = await getIndustryForEdit(id);
    if (!i) throw new Error("gone");
    return {
      id,
      name: i.name,
      slug: i.slug,
      icon: i.icon ?? "",
      summary: i.summary,
      intro: JSON.stringify(i.intro),
      needs: JSON.stringify(i.needs),
      products: i.products,
      solutions: [...i.solutions].sort(),
      services: [...i.services].sort(),
      highlightHref: i.highlightHref,
      highlightTitle: i.highlightTitle,
      highlightText: i.highlightText,
      storyPost: i.storyPost ?? "",
      coverImage: i.coverImage ?? "",
      updatedAt: i.updatedAt.toISOString(),
      intent: "save",
    } as Record<string, string | string[]>;
  };

  // 1. Saved unchanged, everything stays as it was
  const s0 = await prisma.service.findMany({ orderBy: { sortOrder: "asc" } });
  for (const s of s0) {
    const r = await saveService({}, fd(await serviceData(s.id)));
    check(`save ${s.slug}`, r.ok, r);
    const now = await prisma.service.findUniqueOrThrow({ where: { id: s.id } });
    check(`same ${s.slug}`, strip(now) === strip(s));
  }
  const i0 = await prisma.industry.findMany({ orderBy: { sortOrder: "asc" } });
  for (const i of i0) {
    const r = await saveIndustry({}, fd(await industryData(i.id)));
    check(`save ${i.slug}`, r.ok, r);
    const now = await prisma.industry.findUniqueOrThrow({
      where: { id: i.id },
    });
    check(`same ${i.slug}`, strip(now) === strip(i), [strip(now), strip(i)]);
  }
  check("no photo deleted", destroyed.length === 0, destroyed);

  // 2. Lists
  const ls = await listServices();
  const li = await listIndustries();
  check("lists", ls.rows.length === s0.length && li.rows.length === i0.length);
  check(
    "order",
    ls.rows.every((r, n) => r.id === s0[n].id) &&
      li.rows.every((r, n) => r.id === i0[n].id),
  );

  // 3. The order of instruments is the order sent
  const one = i0[0];
  const d = await industryData(one.id);
  const turned = [...one.products].reverse();
  let r = await saveIndustry(
    {},
    fd({ ...d, products: [...turned, "no/such-thing", turned[0]] }),
  );
  check(
    "order kept, unknown dropped",
    r.ok &&
      JSON.stringify(
        (await prisma.industry.findUniqueOrThrow({ where: { id: one.id } }))
          .products,
      ) === JSON.stringify(turned),
  );

  // 4. Someone else saved in between
  r = await saveIndustry({}, fd(d));
  check(
    "second person stopped (industry)",
    !r.ok && /Someone else/.test(r.error ?? ""),
    r,
  );
  const sd = await serviceData(s0[0].id);
  await saveService({}, fd(sd));
  r = await saveService({}, fd(sd));
  check(
    "second person stopped (service)",
    !r.ok && /Someone else/.test(r.error ?? ""),
    r,
  );

  // 5. New ones: draft, then what publishing needs
  const msg = await caught(() =>
    saveService(
      {},
      fd({
        title: "Test service",
        summary: "",
        overview: "null",
        intent: "save",
      }),
    ),
  );
  check(
    "new service goes to its page",
    /REDIRECT \/admin\/services\/.+created=1/.test(msg),
    msg,
  );
  const ns = await prisma.service.findUniqueOrThrow({
    where: { slug: "test-service" },
  });
  check(
    "draft, last",
    ns.status === "DRAFT" &&
      ns.sortOrder > Math.max(...s0.map((s) => s.sortOrder)),
  );
  r = await saveService(
    {},
    fd({ ...(await serviceData(ns.id)), intent: "publish" }),
  );
  check(
    "publish needs summary + scope",
    r.fieldErrors?.summary && r.fieldErrors?.scope && r.error,
    r,
  );
  check(
    "list says why not",
    /summary/.test((await showService(ns.id, true)).error ?? ""),
  );
  r = await saveService(
    {},
    fd({
      ...(await serviceData(ns.id)),
      faqs: JSON.stringify([{ title: "Why?", body: "" }]),
    }),
  );
  check("question needs answer", r.fieldErrors?.faqs && r.error, r);
  r = await saveService(
    {},
    fd({
      ...(await serviceData(ns.id)),
      process: JSON.stringify([{ title: "", body: "x" }]),
    }),
  );
  check("step needs name", r.fieldErrors?.process && r.error, r);
  r = await saveService(
    {},
    fd({ ...(await serviceData(ns.id)), slug: s0[1].slug }),
  );
  check("address taken", r.fieldErrors?.slug && r.error, r);
  r = await saveService(
    {},
    fd({
      ...(await serviceData(ns.id)),
      summary: "A long enough summary here.",
      scope: "One\nTwo\n\nOne",
      process: JSON.stringify([
        { title: "A", body: "" },
        { title: "", body: "" },
      ]),
      intent: "publish",
    }),
  );
  const pub = await prisma.service.findUniqueOrThrow({ where: { id: ns.id } });
  check(
    "published, blanks dropped",
    r.saved === "published" &&
      pub.scope.length === 2 &&
      (pub.process as unknown[]).length === 1,
    r,
  );
  check(
    "off and on",
    !(await showService(ns.id, false)).error &&
      !(await showService(ns.id, true)).error,
  );
  const m2 = await caught(() =>
    saveIndustry(
      {},
      fd({ name: "Test industry", summary: "", intro: "null", intent: "save" }),
    ),
  );
  check(
    "new industry",
    /REDIRECT \/admin\/industries\/.+created=1/.test(m2),
    m2,
  );
  const ni = await prisma.industry.findUniqueOrThrow({
    where: { slug: "test-industry" },
  });
  r = await saveIndustry(
    {},
    fd({ ...(await industryData(ni.id)), intent: "publish" }),
  );
  check(
    "publish needs summary + needs",
    r.fieldErrors?.summary && r.fieldErrors?.needs,
    r,
  );
  check(
    "list says why not (industry)",
    (await showIndustry(ni.id, true)).error,
  );

  // 6. Menu card: sub-category, service off the website, address of a service changes
  const fire = await prisma.industry.findUniqueOrThrow({
    where: { slug: "firefighting" },
  });
  check(
    "sub-category card survives a save",
    fire.highlightHref ===
      "/category/temperature-meters/thermal-imaging-cameras" &&
      fire.highlightTitle !== "",
    fire.highlightHref,
  );
  r = await saveIndustry(
    {},
    fd({
      ...(await industryData(ni.id)),
      highlightHref: `/services/test-service`,
      highlightTitle: "",
      summary: "A long enough summary here.",
      needs: JSON.stringify([{ title: "Need", body: "" }]),
      services: ["test-service"],
      intent: "publish",
    }),
  );
  check(
    "card named after its page",
    r.ok &&
      (await prisma.industry.findUniqueOrThrow({ where: { id: ni.id } }))
        .highlightTitle === "Test service",
    r,
  );
  const cat = await getCatalogMenu();
  const pubSol = await prisma.solution.findMany({
    where: { status: "PUBLISHED" },
    select: { slug: true },
  });
  const cardOf = async (slug: string) => {
    const i = (await getPublishedIndustries()).find((x) => x.slug === slug);
    if (!i) throw new Error("none");
    return industryHighlight(i, cat, pubSol).href;
  };
  check(
    "card leads to the service",
    (await cardOf("test-industry")) === "/services/test-service",
  );
  await showService(ns.id, false);
  check(
    "card falls back when it's off",
    (await cardOf("test-industry")) === "/services/calibration",
  );
  await showService(ns.id, true);
  check(
    "fire card on site",
    (await cardOf("firefighting")) === fire.highlightHref,
  );
  tags.clear();
  r = await saveService(
    {},
    fd({ ...(await serviceData(ns.id)), slug: "test-service-2" }),
  );
  const after = await prisma.industry.findUniqueOrThrow({
    where: { id: ni.id },
  });
  check(
    "links follow the service",
    after.services[0] === "test-service-2" &&
      after.highlightHref === "/services/test-service-2" &&
      ["services", "industries", "solutions"].every((t) => tags.has(t)),
    after,
  );

  // 7. A category's address changes: every link moves along
  const refs = async () =>
    JSON.stringify([
      await prisma.industry.findMany({
        orderBy: { id: "asc" },
        select: { products: true, highlightHref: true },
      }),
      await prisma.solution.findMany({
        orderBy: { id: "asc" },
        select: { productCategories: true, highlightCategory: true },
      }),
      await prisma.service.findMany({
        orderBy: { id: "asc" },
        select: { productCategories: true },
      }),
      await prisma.fieldActivity.findMany({
        orderBy: { id: "asc" },
        select: { relatedHref: true },
      }),
    ]);
  const start = await refs();
  const top = await prisma.category.findUniqueOrThrow({
    where: { slug: "temperature-meters" },
  });
  const catForm = (c: typeof top, slug: string, parentId = c.parentId ?? "") =>
    fd({
      id: c.id,
      name: c.name,
      slug,
      parentId,
      description: c.description ?? "",
      icon: c.icon ?? "",
      isActive: c.isActive ? "on" : "",
    });
  let t = await saveCategory({}, catForm(top, "heat-meters"));
  const mid = await refs();
  check(
    "main category moved",
    t.ok &&
      !mid.includes("temperature-meters") &&
      mid === start.replaceAll("temperature-meters", "heat-meters"),
    t,
  );
  check("pages refreshed", tags.has("solutions") && tags.has("activities"));
  const now = await getPublishedIndustries();
  check(
    "site has the new links",
    now.some((i) => i.products.some((p) => p.startsWith("heat-meters/"))),
  );
  t = await saveCategory({}, catForm({ ...top }, "temperature-meters"));
  check("and back again", t.ok && (await refs()) === start, t);
  const sub = await prisma.category.findUniqueOrThrow({
    where: { slug: "thermal-imaging-cameras" },
  });
  const other = await prisma.category.findUniqueOrThrow({
    where: { slug: "electrical" },
  });
  t = await saveCategory({}, catForm(sub, "thermal-cameras", other.id));
  const moved = await refs();
  check(
    "sub-category in another category",
    t.ok &&
      moved ===
        start.replaceAll(
          "temperature-meters/thermal-imaging-cameras",
          "electrical/thermal-cameras",
        ),
    t,
  );
  tags.clear();
  t = await saveCategory(
    {},
    catForm(
      { ...sub, name: "Thermal cameras", parentId: other.id },
      "thermal-cameras",
    ),
  );
  check(
    "only the name: no links touched",
    t.ok && !tags.has("solutions") && (await refs()) === moved,
    t,
  );

  // 8. Deleting
  who.role = "STAFF";
  check(
    "staff can't delete",
    (await caught(() => deleteService(ns.id, true))) === "NOT ADMIN" &&
      (await caught(() => deleteIndustry(ni.id, true))) === "NOT ADMIN",
  );
  check(
    "staff can save",
    (await saveService({}, fd(await serviceData(ns.id)))).ok,
  );
  who.role = "ADMIN";
  check("delete from the list", !(await deleteService(ns.id, true)).error);
  check(
    "delete on its page",
    /REDIRECT \/admin\/industries\?deleted=1/.test(
      await caught(() => deleteIndustry(ni.id)),
    ),
  );
  check(
    "all others still there",
    (await prisma.service.count()) === s0.length &&
      (await prisma.industry.count()) === i0.length,
  );
  check("no photo deleted at the end", destroyed.length === 0, destroyed);
});
