// src/lib/auth/identity.ts
// What staff sign in with: a username, an email, or either. Both are stored lower-case,
// so "SuvraDebPaul" and "suvradebpaul" are the same account.
// Shared by the sign-in action, the staff forms and scripts/create-staff.ts.

/** 3 to 30 characters: letters, numbers, dots, dashes and underscores; no "@". */
export const USERNAME_PATTERN = /^[a-z0-9][a-z0-9._-]{2,29}$/;

export const USERNAME_HINT =
  "3 to 30 letters or numbers; dots, dashes and underscores are fine.";

export const normalizeUsername = (value: string) => value.trim().toLowerCase();

/** What someone typed into "Username or email", as a lookup. */
export function signInLookup(input: string) {
  const value = input.trim().toLowerCase();
  return value.includes("@") ? { email: value } : { username: value };
}

/** How to show an account: the username if it has one, otherwise the email. */
export const signInName = (s: {
  username: string | null;
  email: string | null;
}) => s.username ?? s.email ?? "";
