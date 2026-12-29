// src/lib/content/safe-urls.ts
// Which links and photos may be stored in a page's text.

/** Links may go to web pages, email, phone or pages on this site. */
export const isSafeHref = (href: unknown): href is string =>
  typeof href === "string" &&
  href.length <= 500 &&
  (/^https?:\/\/\S+$/i.test(href) ||
    /^(mailto|tel):\S+$/i.test(href) ||
    /^\/(?!\/)\S*$/.test(href) ||
    /^#[\w-]+$/.test(href));

export const isImageSrc = (src: unknown): src is string =>
  typeof src === "string" && src.length <= 500 && /^https:\/\/\S+$/i.test(src);
