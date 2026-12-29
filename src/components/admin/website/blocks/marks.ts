// src/components/admin/website/blocks/marks.ts
// How words in an article can look besides bold and italic: small and low or high, coloured, or
// marked. The colours are fixed (lib/content/blocks.ts), so every article keeps the same look.
import { Mark } from "@tiptap/react";
import { colourLook, highlightLook } from "@/components/content/blocks/look";
import { COLOURS, HIGHLIGHTS } from "@/lib/content/blocks";

/** H₂O and m²: a word is one or the other. */
const script = (name: "subscript" | "superscript", tag: string, key: string) =>
  Mark.create({
    name,
    excludes: "subscript superscript",
    parseHTML: () => [
      { tag },
      // Google Docs says it like this
      {
        style: "vertical-align",
        getAttrs: (value) => (value === tag ? null : false),
      },
    ],
    renderHTML: () => [tag, 0],
    addKeyboardShortcuts() {
      return { [key]: () => this.editor.commands.toggleMark(name) };
    },
  });

const toned = <T extends string>(
  name: "colour" | "highlight",
  tones: readonly T[],
  look: Record<T, string>,
  priority: number,
) =>
  Mark.create({
    name,
    priority,
    addAttributes: () => ({
      tone: {
        default: tones[0],
        rendered: false,
        parseHTML: (el: HTMLElement) =>
          tones.find((t) => t === el.dataset.tone) ?? tones[0],
      },
    }),
    parseHTML: () => [{ tag: `span[data-mark="${name}"]` }],
    renderHTML: ({ mark }) => [
      "span",
      {
        "data-mark": name,
        "data-tone": mark.attrs.tone,
        class: look[mark.attrs.tone as T],
      },
      0,
    ],
  });

export const articleMarks = [
  script("subscript", "sub", "Mod-,"),
  script("superscript", "sup", "Mod-."),
  toned("highlight", HIGHLIGHTS, highlightLook, 60),
  // The innermost, or bold words would keep their own colour
  toned("colour", COLOURS, colourLook, 50),
];
