// src/app/(authentication)/login/page.tsx
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { siteConfig } from "@/config/site";
import { LoginForm } from "./login-form";

export const metadata: Metadata = {
  title: "Staff sign in",
  robots: { index: false, follow: false },
};

export default function LoginPage() {
  return (
    <main className="grid flex-1 place-items-center bg-muted/40 px-4 py-12">
      <div className="w-full max-w-sm">
        <Link
          href="/"
          className="mx-auto flex w-fit items-center gap-3"
          aria-label={`${siteConfig.name} home`}
        >
          <Image
            src="/logo.png"
            alt=""
            width={128}
            height={96}
            className="h-12 w-auto"
            loading="eager"
          />
        </Link>
        <div className="mt-6 rounded-2xl border bg-card p-6 shadow-sm sm:p-8">
          <h1 className="font-heading text-xl font-semibold">Staff sign in</h1>
          <p className="mt-1 mb-6 text-sm text-muted-foreground">
            Back office for {siteConfig.logoTitle}.
          </p>
          <Suspense fallback={<div className="h-56" />}>
            <LoginForm />
          </Suspense>
        </div>
        <p className="mt-6 text-center text-xs text-muted-foreground">
          Forgotten your password? Ask an administrator to reset it.
        </p>
      </div>
    </main>
  );
}
