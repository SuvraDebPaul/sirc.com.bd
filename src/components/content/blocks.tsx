// src/components/content/blocks.tsx
// Renders the simple rich-text blocks used by posts and long-form pages. Server component.
import { toSlug } from "@/config/site";
import type { Block } from "@/content/blocks";

export function Blocks({ blocks }: { blocks: Block[] }) {
  return (
    <div className="space-y-5 text-[17px] leading-relaxed text-pretty text-foreground/85">
      {blocks.map((b, i) => {
        // Blocks have no ids; position is stable for static content
        const key = `${b.type}-${i}`;
        switch (b.type) {
          case "p":
            return <p key={key}>{b.text}</p>;
          case "h2":
            return (
              <h2
                key={key}
                id={toSlug(b.text)}
                className="scroll-mt-28 pt-4 font-heading text-2xl font-semibold tracking-tight text-foreground"
              >
                {b.text}
              </h2>
            );
          case "h3":
            return (
              <h3
                key={key}
                className="pt-2 font-heading text-lg font-semibold text-foreground"
              >
                {b.text}
              </h3>
            );
          case "ul":
          case "ol": {
            const List = b.type;
            return (
              <List
                key={key}
                className={`space-y-2 pl-6 marker:text-primary ${b.type === "ul" ? "list-disc" : "list-decimal"}`}
              >
                {b.items.map((item) => (
                  <li key={item} className="pl-1">
                    {item}
                  </li>
                ))}
              </List>
            );
          }
          case "quote":
            return (
              <blockquote
                key={key}
                className="border-l-4 border-primary bg-primary/5 py-3 pr-4 pl-5 font-heading text-lg font-medium text-foreground italic"
              >
                {b.text}
              </blockquote>
            );
          default:
            return null;
        }
      })}
    </div>
  );
}
