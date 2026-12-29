// src/app/(public)/blog/tag/[slug]/page.tsx
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TopicPage, topicMetadata } from "@/components/content/topic-page";
import { getTopic, topicsToMake } from "@/lib/content/posts";

type Props = PageProps<"/blog/tag/[slug]">;

// The whole page is in the first HTML, with a real 404 for unknown addresses. Without this,
// Next.js answers 200 with a placeholder and sends the content after it.
export const ensureStatic = "navigation";
export const instant = false;

export const generateStaticParams = () => topicsToMake("tag");

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  return topicMetadata("tag", slug, await getTopic("tag", slug));
}

export default async function BlogTagPage({ params }: Props) {
  const { slug } = await params;
  const topic = await getTopic("tag", slug);
  if (!topic) notFound();
  return <TopicPage kind="tag" slug={slug} topic={topic} />;
}
