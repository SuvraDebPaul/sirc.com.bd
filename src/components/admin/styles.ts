// src/components/admin/styles.ts
// Class names shared by every back-office form and page, so inputs, buttons and cards
// look and behave the same everywhere. Plain strings: usable in server and client files.
import { cn } from "@/lib/utils";

/** Text inputs and selects. */
export const input =
  "h-10 w-full rounded-lg border border-input bg-background px-3 text-sm shadow-xs outline-none transition-[border-color,box-shadow] placeholder:text-muted-foreground/70 hover:border-foreground/25 focus-visible:border-primary/50 focus-visible:ring-4 focus-visible:ring-primary/10 aria-invalid:border-destructive aria-invalid:ring-destructive/10 disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground";

/** Multi-line text. */
export const area = cn(input, "h-auto resize-y py-2 leading-relaxed");

/** Secondary button. */
export const btn =
  "inline-flex h-9 items-center justify-center gap-2 rounded-lg border bg-background px-3 text-sm font-medium shadow-xs outline-none transition-[background-color,border-color,transform] hover:border-foreground/20 hover:bg-muted/60 focus-visible:ring-4 focus-visible:ring-primary/15 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-60";

/** Main action (save, publish, add). */
export const primary =
  "inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-primary px-5 text-sm font-medium text-primary-foreground shadow-[0_1px_2px_rgb(0_0_0/0.12),inset_0_1px_0_rgb(255_255_255/0.14)] outline-none transition-[background-color,transform] hover:bg-primary/90 focus-visible:ring-4 focus-visible:ring-primary/25 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-60";

/** Destructive confirm button. */
export const danger =
  "inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-destructive px-5 text-sm font-medium text-white shadow-[0_1px_2px_rgb(0_0_0/0.12),inset_0_1px_0_rgb(255_255_255/0.14)] outline-none transition-[background-color,transform] hover:bg-destructive/90 focus-visible:ring-4 focus-visible:ring-destructive/25 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50";

/** White content card. */
export const card = "rounded-2xl border bg-background shadow-xs";

/** Card of the new design: no line around it, a soft shadow lifts it off the page. */
export const panel =
  "rounded-[1.125rem] bg-background shadow-[0_1px_2px_rgb(45_15_12/0.06),0_10px_28px_-14px_rgb(45_15_12/0.14)] ring-1 ring-[rgb(45_15_12/0.05)]";

/** Card heading strip (title on the left, actions on the right). */
export const cardHeader =
  "flex items-center justify-between gap-3 border-b bg-muted/20 px-5 py-3.5";

/** Green confirmation line at the top of a page ("Product deleted."). */
export const successNotice =
  "mb-4 flex items-center gap-2.5 rounded-xl border border-emerald-600/20 bg-linear-to-r from-emerald-50 to-emerald-50/30 px-4 py-3 text-sm font-medium text-emerald-800 shadow-xs before:size-2 before:shrink-0 before:rounded-full before:bg-emerald-500 before:ring-4 before:ring-emerald-500/15";
