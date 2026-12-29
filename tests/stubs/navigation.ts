// tests/stubs/navigation.ts
// Going to another page ends an action, so here it's an error that names the page.

export const redirect = (to: string) => {
  throw new Error(`REDIRECT ${to}`);
};
export const notFound = () => {
  throw new Error("NOT FOUND");
};
/** Lets those two through, like the real one. */
export const unstable_rethrow = (e: unknown) => {
  if (e instanceof Error && /^(REDIRECT |NOT FOUND$)/.test(e.message)) throw e;
};
/** An action of a website that has been published again since. */
export const unstable_isUnrecognizedActionError = (e: unknown) =>
  e instanceof Error && e.name === "UnrecognizedActionError";
