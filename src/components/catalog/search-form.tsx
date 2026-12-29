// src/components/catalog/search-form.tsx
// The large search box of the catalogue, search and "not found" pages. (The small one in the
// header is layout/header/search-box.tsx.)
import { Search } from "lucide-react";
import Form from "next/form";
import { cn } from "@/lib/utils";

export function SearchForm({
  defaultValue,
  placeholder = "Model, brand or instrument type",
  className,
}: {
  /** What was searched for. */
  defaultValue?: string;
  placeholder?: string;
  className?: string;
}) {
  return (
    <Form
      action="/search"
      role="search"
      className={cn("flex max-w-xl gap-2", className)}
    >
      <label className="relative flex-1">
        <span className="sr-only">Search the catalogue</span>
        <Search
          className="pointer-events-none absolute top-1/2 left-4 size-4.5 -translate-y-1/2 text-muted-foreground"
          aria-hidden="true"
        />
        <input
          key={defaultValue}
          type="search"
          name="q"
          defaultValue={defaultValue}
          placeholder={placeholder}
          className="h-12 w-full rounded-full border bg-background pr-4 pl-11 text-[15px] shadow-sm outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
        />
      </label>
      <button
        type="submit"
        className="h-12 rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground shadow-md shadow-primary/20 transition-colors hover:bg-primary/90"
      >
        Search
      </button>
    </Form>
  );
}
