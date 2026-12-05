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
        className="h-9 w-full rounded-md border bg-background pr-10 pl-3 text-sm outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
      />
      <button
        type="submit"
        aria-label="Search"
        className="absolute inset-y-0 right-0 grid w-9 place-items-center text-muted-foreground hover:text-foreground"
      >
        <Search className="size-4" aria-hidden="true" />
      </button>
    </Form>
  );
}
