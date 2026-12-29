// tests/website/activities-gallery.test.ts
// Field work and photo albums: saving, publishing, order, links and photos left over.

import { tags } from "next/cache";
import {
  activityFormOptions,
  getActivityForEdit,
  listActivities,
} from "@/lib/admin/website/activities";
import * as A from "@/lib/admin/website/activity-actions";
import {
  renameCategoryLinks,
  renameServiceLinks,
  renameSolutionLinks,
} from "@/lib/admin/website/content-links";
import { moveContent } from "@/lib/admin/website/content-order-actions";
import { getAlbumForEdit, listAlbums } from "@/lib/admin/website/gallery";
import * as G from "@/lib/admin/website/gallery-actions";
import { who } from "@/lib/auth/session";
import { destroyed } from "@/lib/images/cloudinary";
import { prisma } from "@/lib/prisma";
import { form as fd, said as go, is, test } from "../helpers";

const strip = ({
  updatedAt: _u,
  updatedById: _b,
  ...r
}: Record<string, unknown>) => r;
const text = (t: string, ...img: string[]) =>
  JSON.stringify({
    type: "doc",
    content: [
      { type: "paragraph", content: [{ type: "text", text: t }] },
      ...img.map((src) => ({ type: "image", attrs: { src, alt: "" } })),
    ],
  });
const pic = (k: string, n: string) =>
  `https://res.cloudinary.com/x/image/upload/v1/sirc/${k}/${n}.webp`;
test(async () => {
  const sumA = "What the job looks like, from arrival to report.";
  // Activities: saved as they are, nothing changes
  const aForm = (
    a: NonNullable<Awaited<ReturnType<typeof getActivityForEdit>>>,
    more = {},
  ) =>
    fd({
      id: a.id,
      title: a.title,
      slug: a.slug,
      kind: a.kind,
      summary: a.summary,
      body: JSON.stringify(a.body),
      relatedHref: a.relatedHref,
      coverImage: a.coverImage ?? "",
      updatedAt: a.updatedAt.toISOString(),
      intent: "save",
      ...more,
    });
  const before = await prisma.fieldActivity.findMany({
    orderBy: { sortOrder: "asc" },
  });
  is("4 activities", before.length, 4);
  for (const b of before) {
    const a = await getActivityForEdit(b.id);
    if (!a) throw new Error("gone");
    const r = await A.saveActivity({}, aForm(a));
    is(`${b.slug} saved`, [r.ok, r.saved, r.slug], [true, "updated", b.slug]);
    is(
      `${b.slug} unchanged`,
      strip(
        await prisma.fieldActivity.findUniqueOrThrow({ where: { id: b.id } }),
      ),
      strip(b),
    );
  }
  is("nothing deleted", destroyed, []);
  is(
    "tags",
    [tags.has("activities"), tags.has(`activity:${before[0].slug}`)],
    [true, true],
  );
  let { rows, me } = await listActivities();
  is(
    "list order",
    rows.map((r) => r.slug),
    before.map((b) => b.slug),
  );
  is(
    "all complete",
    rows.flatMap((r) => r.gaps),
    [],
  );
  is("me", me.role, "ADMIN");
  // Conflict
  const first = await getActivityForEdit(before[0].id);
  if (!first) throw new Error();
  await A.saveActivity({}, aForm(first, { summary: `${first.summary} More.` }));
  is(
    "second person stopped",
    /Someone else saved/.test(
      (await A.saveActivity({}, aForm(first))).error ?? "",
    ),
  );
  // Move doesn't count as an edit
  const open = await getActivityForEdit(before[0].id);
  if (!open) throw new Error();
  await moveContent("activities", before[0].id, "down");
  is(
    "moved",
    (await listActivities()).rows.map((r) => r.slug),
    [1, 0, 2, 3].map((i) => before[i].slug),
  );
  is(
    "numbers",
    (
      await prisma.fieldActivity.findMany({ orderBy: { sortOrder: "asc" } })
    ).map((r) => r.sortOrder),
    [1, 2, 3, 4],
  );
  is("save after a move", (await A.saveActivity({}, aForm(open))).ok);
  is(
    "place kept",
    (await prisma.fieldActivity.findUniqueOrThrow({ where: { id: open.id } }))
      .sortOrder,
    2,
  );
  await moveContent("activities", before[0].id, "up");
  await moveContent("activities", before[0].id, "up");
  is(
    "moved back, top stays",
    (await listActivities()).rows.map((r) => r.slug),
    before.map((b) => b.slug),
  );
  await moveContent("toString" as never, before[0].id, "up");
  await moveContent("activities", "nope", "up");
  for (const k of ["solutions", "services", "industries", "gallery"] as const) {
    const all = async () =>
      k === "solutions"
        ? prisma.solution.findMany({
            orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
          })
        : k === "services"
          ? prisma.service.findMany({
              orderBy: [{ sortOrder: "asc" }, { title: "asc" }],
            })
          : k === "industries"
            ? prisma.industry.findMany({
                orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
              })
            : prisma.galleryAlbum.findMany({
                orderBy: [{ sortOrder: "asc" }, { title: "asc" }],
              });
    const b = await all();
    const ids = b.map((x) => x.id);
    await moveContent(k, ids[1], "up");
    const m = await all();
    is(
      `${k} moved`,
      m.map((x) => x.id),
      [ids[1], ids[0], ...ids.slice(2)],
    );
    is(
      `${k} not edited`,
      m.map((x) => +x.updatedAt).sort(),
      b.map((x) => +x.updatedAt).sort(),
    );
    await moveContent(k, ids[1], "down");
    is(
      `${k} back`,
      (await all()).map((x) => x.id),
      ids,
    );
  }
  // New
  const n0 = {
    title: "Oil test",
    slug: "",
    kind: "",
    summary: "",
    body: text(""),
    relatedHref: "",
    coverImage: "",
  };
  is(
    "title needed",
    Object.keys(
      (await A.saveActivity({}, fd({ ...n0, title: "O" }))).fieldErrors ?? {},
    ),
    ["title"],
  );
  const pub = await A.saveActivity(
    {},
    fd({ ...n0, body: "null", intent: "publish" }),
  );
  is("not published empty", Object.keys(pub.fieldErrors ?? {}).sort(), [
    "body",
    "summary",
  ]);
  is(
    "address taken",
    Object.keys(
      (await A.saveActivity({}, fd({ ...n0, slug: before[1].slug })))
        .fieldErrors ?? {},
    ),
    ["slug"],
  );
  is(
    "unknown page",
    Object.keys(
      (await A.saveActivity({}, fd({ ...n0, relatedHref: "/services/nope" })))
        .fieldErrors ?? {},
    ),
    ["relatedHref"],
  );
  is(
    "a category isn't a page to lead to",
    Object.keys(
      (
        await A.saveActivity(
          {},
          fd({ ...n0, relatedHref: "/category/electrical" }),
        )
      ).fieldErrors ?? {},
    ),
    ["relatedHref"],
  );
  const p1 = pic("activities", "one"),
    p2 = pic("activities", "two"),
    c1 = pic("activities", "cover");
  const made = String(
    await go(
      A.saveActivity(
        {},
        fd({
          ...n0,
          kind: "Oil lab",
          body: text("Hello", p1, p2),
          coverImage: c1,
        }),
      ),
    ),
  );
  is(
    "goes to its page",
    /^REDIRECT \/admin\/activities\/[0-9a-f-]+\?created=1$/.test(made),
  );
  const id = made.split("/")[3].split("?")[0];
  is(
    "draft at the end",
    await prisma.fieldActivity.findUnique({
      where: { id },
      select: { status: true, sortOrder: true, slug: true, createdById: true },
    }),
    { status: "DRAFT", sortOrder: 5, slug: "oil-test", createdById: who.id },
  );
  ({ rows } = await listActivities());
  is(
    "what's missing",
    rows.at(-1)?.gaps.map((g) => g.label),
    ["Summary", "Learn more link"],
  );
  is(
    "can't show it yet",
    /summary/.test((await A.showActivity(id, true)).error ?? ""),
  );
  is("kind offered", (await activityFormOptions()).kinds.includes("Oil lab"));
  let a = await getActivityForEdit(id);
  if (!a) throw new Error();
  const opt = (await activityFormOptions()).targets;
  const svc = opt.find((t) => t.group === "Services"),
    sol = opt.find((t) => t.group === "Solution areas");
  if (!svc || !sol) throw new Error();
  const r2 = await A.saveActivity(
    {},
    aForm(a, {
      summary: sumA,
      relatedHref: svc.href,
      body: text("Hello", p2),
      coverImage: "",
      intent: "publish",
    }),
  );
  is("published", [r2.ok, r2.saved], [true, "published"]);
  is("photos taken out are deleted", destroyed.splice(0).sort(), [
    "sirc/activities/cover",
    "sirc/activities/one",
  ]);
  is("off", await A.showActivity(id, false), {});
  is("on", await A.showActivity(id, true), {});
  // Links follow
  await prisma.$transaction((tx) =>
    renameServiceLinks(tx, svc.href.split("/")[2], "renamed-service"),
  );
  is(
    "link follows a service",
    (await prisma.fieldActivity.findUniqueOrThrow({ where: { id } }))
      .relatedHref,
    "/services/renamed-service",
  );
  is(
    "deleted page counts as missing",
    (await listActivities()).rows.at(-1)?.gaps.map((g) => g.field),
    ["coverImage", "relatedHref"],
  );
  await prisma.fieldActivity.update({
    where: { id },
    data: { relatedHref: sol.href },
  });
  await prisma.$transaction((tx) =>
    renameSolutionLinks(tx, sol.href.split("/")[2], "renamed-solution"),
  );
  is(
    "link follows a solution",
    (await prisma.fieldActivity.findUniqueOrThrow({ where: { id } }))
      .relatedHref,
    "/solutions/renamed-solution",
  );
  await prisma.$transaction((tx) =>
    renameCategoryLinks(tx, "electrical", "electrical-x"),
  );
  // Old address refreshed too
  a = await getActivityForEdit(id);
  if (!a) throw new Error();
  tags.clear();
  is(
    "address changed",
    (await A.saveActivity({}, aForm(a, { slug: "Oil Tests", relatedHref: "" })))
      .slug,
    "oil-tests",
  );
  is(
    "both refreshed",
    ["activity:oil-test", "activity:oil-tests"].map((t) => tags.has(t)),
    [true, true],
  );
  // Staff
  who.role = "STAFF";
  is("staff can't delete", await go(A.deleteActivity(id, true)), "NOT ADMIN");
  is("staff can take it off", await A.showActivity(id, false), {});
  who.role = "ADMIN";
  is("deleted, stays", await A.deleteActivity(id, true), {});
  is("its photo goes", destroyed.splice(0), ["sirc/activities/two"]);
  is(
    "deleted from its page",
    await go(A.deleteActivity(before[3].id)),
    "REDIRECT /admin/activities?deleted=1",
  );
  is(
    "gone",
    [
      (await A.showActivity(id, true)).error,
      (await A.saveActivity({}, fd({ ...n0, id }))).error,
    ],
    ["This activity no longer exists.", "This activity no longer exists."],
  );
  destroyed.length = 0;

  // Albums
  const gForm = (
    x: NonNullable<Awaited<ReturnType<typeof getAlbumForEdit>>>,
    more = {},
  ) =>
    fd({
      id: x.id,
      title: x.title,
      slug: x.slug,
      summary: x.summary,
      photos: JSON.stringify(x.photos),
      updatedAt: x.updatedAt.toISOString(),
      intent: "save",
      ...more,
    });
  const al = await prisma.galleryAlbum.findMany({
    orderBy: { sortOrder: "asc" },
  });
  for (const b of al) {
    const x = await getAlbumForEdit(b.id);
    if (!x) throw new Error();
    is(`${b.slug} saved`, (await G.saveAlbum({}, gForm(x))).saved, "updated");
    is(
      `${b.slug} unchanged`,
      strip(
        await prisma.galleryAlbum.findUniqueOrThrow({ where: { id: b.id } }),
      ),
      strip(b),
    );
    is(
      "second person stopped",
      /Someone else/.test((await G.saveAlbum({}, gForm(x))).error ?? ""),
    );
  }
  is(
    "empty album not published",
    Object.keys(
      (
        await G.saveAlbum(
          {},
          fd({ title: "Site work", photos: "[]", intent: "publish" }),
        )
      ).fieldErrors ?? {},
    ),
    ["photos"],
  );
  is(
    "unreadable",
    !!(await G.saveAlbum({}, fd({ title: "Site work", photos: "{" }))).error,
  );
  is(
    "album address taken",
    Object.keys(
      (
        await G.saveAlbum(
          {},
          fd({ title: "Site work", slug: al[0].slug, photos: "[]" }),
        )
      ).fieldErrors ?? {},
    ),
    ["slug"],
  );
  const g1 = pic("gallery", "a"),
    g2 = pic("gallery", "b"),
    g3 = pic("gallery", "c");
  const gm = String(
    await go(
      G.saveAlbum(
        {},
        fd({
          title: "Site work",
          summary: "",
          photos: JSON.stringify([
            { url: g1, caption: "  One  thing " },
            { url: g2, caption: "" },
            { url: g1, caption: "again" },
            { url: "http://x/y.jpg", caption: "" },
          ]),
        }),
      ),
    ),
  );
  const gid = gm.split("/")[3].split("?")[0];
  let x = await getAlbumForEdit(gid);
  if (!x) throw new Error();
  is("clean photos", x.photos, [
    { url: g1, caption: "One thing" },
    { url: g2, caption: "" },
  ]);
  is(
    "album gaps",
    (await listAlbums()).rows.at(-1)?.gaps.map((g) => g.label),
    ["Captions", "Summary"],
  );
  is("shown", await G.showAlbum(gid, true), {});
  x = await getAlbumForEdit(gid);
  if (!x) throw new Error();
  is("status", x.status, "PUBLISHED");
  is(
    "order kept, new one last",
    (
      await G.saveAlbum(
        {},
        gForm(x, {
          photos: JSON.stringify([
            { url: g2, caption: "B" },
            { url: g3, caption: "C" },
          ]),
        }),
      )
    ).ok,
  );
  is(
    "in the order sent",
    (await getAlbumForEdit(gid))?.photos.map((p) => p.caption),
    ["B", "C"],
  );
  is("photo taken out is deleted", destroyed.splice(0), ["sirc/gallery/a"]);
  x = await getAlbumForEdit(gid);
  if (!x) throw new Error();
  is(
    "can't empty one that's on the website",
    Object.keys(
      (await G.saveAlbum({}, gForm(x, { photos: "[]" }))).fieldErrors ?? {},
    ),
    ["photos"],
  );
  is("nothing deleted by a refused save", destroyed, []);
  await G.discardAlbumImages([g2, pic("gallery", "never")]);
  is("only unused are discarded", destroyed.splice(0), ["sirc/gallery/never"]);
  is(
    "off and empty",
    (await G.saveAlbum({}, gForm(x, { photos: "[]", intent: "unpublish" })))
      .saved,
    "unpublished",
  );
  destroyed.length = 0;
  is(
    "can't show it empty",
    (await G.showAlbum(gid, true)).error,
    "Add at least one photo.",
  );
  await go(
    G.saveAlbum(
      {},
      fd({
        title: "Many",
        photos: JSON.stringify(
          Array.from({ length: 70 }, (_, i) => ({
            url: pic("gallery", `m${i}`),
            caption: "",
          })),
        ),
      }),
    ),
  );
  is(
    "60 kept",
    (
      (await prisma.galleryAlbum.findFirstOrThrow({ where: { title: "Many" } }))
        .photos as unknown[]
    ).length,
    60,
  );
  who.role = "STAFF";
  is(
    "staff can't delete an album",
    await go(G.deleteAlbum(gid, true)),
    "NOT ADMIN",
  );
  who.role = "ADMIN";
  is("album deleted", await G.deleteAlbum(gid, true), {});
  is(
    "album deleted from its page",
    await go(G.deleteAlbum(al[0].id)),
    "REDIRECT /admin/gallery?deleted=1",
  );
  is("links to other websites aren't deleted", destroyed, []);
});
