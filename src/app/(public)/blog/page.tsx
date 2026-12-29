// src/app/(public)/blog/page.tsx

import type { Metadata } from "next";
import { CatalogHero } from "@/components/catalog/catalog-hero";
import { HeroPicture } from "@/components/catalog/showcase-picture";
import { PostList } from "@/components/content/post-list";
import { Container } from "@/components/layout/container";
import { ListJsonLd } from "@/components/seo/json-ld";
import { pagePicture } from "@/config/showcase";
import { getPublishedPosts } from "@/lib/content/posts";
import { topicsOf } from "@/lib/content/topics";
import { openGraph } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Test, measurement & calibration guides",
  description:
    "Practical guides from SIRC Engineering, Bangladesh: choosing test instruments, earth and insulation testing, calibration, thermography and power quality.",
  alternates: { canonical: "/blog" },
  openGraph: openGraph({ url: "/blog" }),
};

export default async function BlogPage() {
  const posts = await getPublishedPosts();
  return (
    <>
      <ListJsonLd
        type="Blog"
        name="SIRC Engineering blog"
        path="/blog"
        items={posts.map((p) => ({ name: p.title, href: `/blog/${p.slug}` }))}
      />
      <CatalogHero
        crumbs={[{ label: "Blog" }]}
        eyebrow="Resources"
        title="Blog"
        description="Practical notes from the field and the lab: how to choose, use and keep instruments you can trust."
        image={
          <HeroPicture
            picture={pagePicture("blog")}
            alt="Multimeter, clamp meter and earth tester"
          />
        }
        chipsLabel="Categories"
        chips={topicsOf("category", posts).map((c) => ({
          label: c.name,
          href: `/blog/category/${c.slug}`,
          count: c.count,
        }))}
      />
      <Container className="py-12 lg:py-16">
        {posts.length === 0 ? (
          <p className="text-muted-foreground">
            New articles are on their way. Check back soon.
          </p>
        ) : null}
        <PostList posts={posts} />
      </Container>
    </>
  );
}
