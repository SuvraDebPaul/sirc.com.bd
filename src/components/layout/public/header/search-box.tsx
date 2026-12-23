// src/components/layout/public/header/search-box.tsx
import { Search } from "lucide-react";
import Form from "next/form";
import { cn } from "@/lib/utils";

export function SearchBox({ className }: { className?: string }) {
  return (
    <Form
      action="/search"
      role="search"
      className={cn("relative flex", className)}
    >
      <label htmlFor="site-search" className="sr-only">
        Search products
      </label>
      <input
        id="site-search"
        name="q"
        type="search"
        autoComplete="off"
        placeholder="Search instruments, brands, models…"
        className="h-9 w-full rounded-full border bg-background pr-11 pl-4 text-sm text-foreground shadow-xs outline-none transition-colors hover:border-primary/30 [&::-webkit-search-cancel-button]:hidden placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
      />
      <button
        type="submit"
        aria-label="Search"
        className="absolute top-1 right-1 grid size-7 place-items-center rounded-full bg-primary text-primary-foreground outline-none transition-colors hover:bg-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <Search className="size-3.5" aria-hidden="true" />
      </button>
    </Form>
  );
}
