// tests/stubs/cache.ts
// Next.js caching, switched off. `tags` keeps what a save asked to refresh, and `labelsOf`
// tells which labels a read has.
import { AsyncLocalStorage } from "node:async_hooks";

export const tags = new Set<string>();

const reading = new AsyncLocalStorage<Set<string>>();
export async function labelsOf<T>(work: () => Promise<T>) {
  const labels = new Set<string>();
  return { result: await reading.run(labels, work), labels };
}

export const updateTag = (tag: string) => {
  tags.add(tag);
};
export const revalidateTag = updateTag;
export const revalidatePath = () => {};
export const refresh = () => {};
export const io = async () => {};
export const cacheLife = () => {};
export const cacheTag = (...labels: string[]) => {
  for (const label of labels) reading.getStore()?.add(label);
};
