// src/components/seo/article-json-ld.tsx
// A blog article as search engines and AI assistants read it.
import { absoluteUrl } from "@/config/site";
import type { PostDetail } from "@/lib/content/posts";
import { JsonLd, ORGANIZATION_REF } from "./json-ld";

export function ArticleJsonLd({ post }: { post: PostDetail }) {
  const url = absoluteUrl(`/blog/${post.slug}`);
  const organization = {
    ...ORGANIZATION_REF,
    logo: { "@type": "ImageObject", url: absoluteUrl("/logo.png") },
  };
  return (
    <JsonLd
      data={{
        "@type": "BlogPosting",
        headline: post.title,
        description: post.excerpt,
        datePublished: post.publishedAt,
        dateModified: post.updatedAt,
        image: post.coverImage,
        articleSection: post.category,
        keywords: post.tags,
        timeRequired: `PT${post.readMinutes}M`,
        inLanguage: "en",
        url,
        mainEntityOfPage: url,
        author: organization,
        publisher: organization,
      }}
    />
  );
}
