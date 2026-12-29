// scripts/icon-sprite.ts
// Draws every category icon (src/config/category-icons.ts) into one picture file,
// public/images/category-icons.svg, which the website's menus and product cards take their
// icons from. Run it after adding an icon to that list:
//
//   pnpm icons:build
import { writeFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { CATEGORY_ICONS } from "../src/config/category-icons";

const symbols = Object.entries(CATEGORY_ICONS).map(([name, Icon]) => {
  const drawing = renderToStaticMarkup(createElement(Icon))
    .replace(/^<svg[^>]*>|<\/svg>$/g, "")
    // Every tag closed the short way
    .replace(/><\/\w+>/g, "/>");
  return `<symbol id="${name}" viewBox="0 0 24 24">${drawing}</symbol>`;
});

const file = "public/images/category-icons.svg";
writeFileSync(
  file,
  `<svg xmlns="http://www.w3.org/2000/svg">\n${symbols.join("\n")}\n</svg>\n`,
);
console.log(`${file}: ${symbols.length} icons`);
