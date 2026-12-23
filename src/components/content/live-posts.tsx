// src/components/content/live-posts.tsx
// Which articles are published, for client menus (guide cards, the Resources menu).
// Filled in by the public layout from the cached post list.
"use client";

import { createContext, type ReactNode, useContext } from "react";
import type { LivePosts } from "@/config/menu-features";

const Posts = createContext<LivePosts>({ covers: {}, latest: [] });

export function LivePostsProvider({
  posts,
  children,
}: {
  posts: LivePosts;
  children: ReactNode;
}) {
  return <Posts value={posts}>{children}</Posts>;
}

export const useLivePosts = () => useContext(Posts);
