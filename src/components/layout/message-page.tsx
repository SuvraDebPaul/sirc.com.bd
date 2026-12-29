// src/components/layout/message-page.tsx
// A whole page with one message: address not found, something went wrong.
import type { ReactNode } from "react";
import { Container } from "./container";

export function MessagePage({
  eyebrow,
  title,
  children,
  search,
  actions,
}: {
  eyebrow: string;
  title: string;
  children: ReactNode;
  /** A search box between the text and the buttons. */
  search?: ReactNode;
  /** Buttons under the text. */
  actions: ReactNode;
}) {
  return (
    <Container className="flex flex-col items-center py-24 text-center lg:py-32">
      <p className="text-xs font-semibold tracking-[0.2em] text-primary uppercase">
        {eyebrow}
      </p>
      <h1 className="mt-2 font-heading text-3xl font-semibold tracking-tight sm:text-4xl">
        {title}
      </h1>
      <p className="mt-3 max-w-md text-muted-foreground">{children}</p>
      {search ? (
        <div className="mt-7 flex w-full justify-center">{search}</div>
      ) : null}
      <div className="mt-8 flex flex-wrap justify-center gap-3 [&>*]:h-11 [&>*]:rounded-full [&>*]:px-6">
        {actions}
      </div>
    </Container>
  );
}
