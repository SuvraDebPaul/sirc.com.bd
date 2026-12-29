// src/app/(public)/blog/category/[slug]/page.tsx
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TopicPage, topicMetadata } from "@/components/content/topic-page";
import { getTopic, topicsToMake } from "@/lib/content/posts";

type Props = PageProps<"/blog/category/[slug]">;

// The whole page is in the first HTML, with a real 404 for unknown addresses. Without this,
// Next.js answers 200 with a placeholder and sends the content after it.
export const ensureStatic = "navigation";
export const instant = false;

export const generateStaticParams = () => topicsToMake("category");

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  return topicMetadata("category", slug, await getTopic("category", slug));
}

export default async function BlogCategoryPage({ params }: Props) {
  const { slug } = await params;
  const topic = await getTopic("category", slug);
  if (!topic) notFound();
  return <TopicPage kind="category" slug={slug} topic={topic} />;
}
