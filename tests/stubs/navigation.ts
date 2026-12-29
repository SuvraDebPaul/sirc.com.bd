// tests/stubs/navigation.ts
// Going to another page ends an action, so here it's an error that names the page.

export const redirect = (to: string) => {
  throw new Error(`REDIRECT ${to}`);
};
export const notFound = () => {
  throw new Error("NOT FOUND");
};
