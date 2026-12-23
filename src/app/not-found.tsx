// src/app/not-found.tsx
// An address that matches no page at all. Shown inside the shop's own header and footer,
// so a visitor from an old link can carry on.
import type { Metadata } from "next";
import PublicLayout from "./(public)/layout";
import NotFound from "./(public)/not-found";

export const metadata: Metadata = { title: "Page not found" };

export default function UnknownAddress() {
  return (
    <PublicLayout>
      <NotFound />
    </PublicLayout>
  );
}
