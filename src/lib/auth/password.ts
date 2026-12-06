// src/lib/auth/password.ts
// Password hashing with Node's built-in scrypt (no native modules, works on Vercel).
// Stored format: scrypt$N$r$p$saltB64$hashB64, so the cost can be raised later
// without breaking existing hashes.
import { randomBytes, randomInt, scrypt, timingSafeEqual } from "node:crypto";

const N = 16384;
const R = 8;
const P = 1;
const KEY_LENGTH = 64;

export const MIN_PASSWORD_LENGTH = 10;

function derive(
  password: string,
  salt: Buffer,
  n: number,
  r: number,
  p: number,
) {
  return new Promise<Buffer>((resolve, reject) => {
    scrypt(
      password.normalize("NFKC"),
      salt,
      KEY_LENGTH,
      { N: n, r, p, maxmem: 128 * n * r * 2 },
      (err, key) => (err ? reject(err) : resolve(key)),
    );
  });
}

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  const key = await derive(password, salt, N, R, P);
  return [
    "scrypt",
    N,
    R,
    P,
    salt.toString("base64"),
    key.toString("base64"),
  ].join("$");
}

export async function verifyPassword(password: string, stored: string) {
  const [scheme, n, r, p, salt, hash] = stored.split("$");
  if (scheme !== "scrypt" || !salt || !hash) return false;
  const expected = Buffer.from(hash, "base64");
  const key = await derive(
    password,
    Buffer.from(salt, "base64"),
    Number(n),
    Number(r),
    Number(p),
  );
  return key.length === expected.length && timingSafeEqual(key, expected);
}

/** Hash checked when the email is unknown, so both paths take the same time. */
let dummyHash: Promise<string> | undefined;
export const timingDummy = () => {
  dummyHash ??= hashPassword(randomBytes(12).toString("hex"));
  return dummyHash;
};

/** Letters and digits that can't be mistaken for each other when read aloud or copied. */
const TEMP_ALPHABET = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/**
 * A one-time password an admin passes on, e.g. "k7Fq-29xM-Hb4t" (about 70 bits).
 * The person is asked to replace it when they first sign in.
 */
export function generateTempPassword() {
  const group = () =>
    Array.from(
      { length: 4 },
      () => TEMP_ALPHABET[randomInt(TEMP_ALPHABET.length)],
    ).join("");
  return [group(), group(), group()].join("-");
}
