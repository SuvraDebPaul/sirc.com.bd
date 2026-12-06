// src/app/(public)/services/page.tsx
// Services and solution areas share one overview page.
import { permanentRedirect } from "next/navigation";

export default function ServicesIndex() {
  permanentRedirect("/solutions");
}
