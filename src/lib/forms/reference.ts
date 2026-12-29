// src/lib/forms/reference.ts
// Reference numbers for what customers send in, and the secret part of their links.
import "server-only";
import { randomBytes, randomInt } from "node:crypto";

const REF_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"; // no 0/O, 1/I

/**
 * Short, readable references: SQ-261206-7KQ4 (quote requests), SO-261206-7KQ4 (orders),
 * QT-261206-7KQ4 (quotations).
 */
export function newReference(prefix: "SQ" | "SO" | "QT") {
  const d = new Date();
  const ymd = `${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
  const tail = Array.from(
    { length: 4 },
    () => REF_ALPHABET[randomInt(REF_ALPHABET.length)],
  ).join("");
  return `${prefix}-${ymd}-${tail}`;
}

/** In the link to a quotation or invoice: can't be guessed. */
export const newToken = () => randomBytes(18).toString("base64url");
