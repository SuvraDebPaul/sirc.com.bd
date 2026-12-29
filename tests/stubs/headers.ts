// tests/stubs/headers.ts
// The visitor's request, as the forms read it.

export const headers = async () =>
  new Headers({ "x-forwarded-for": "127.0.0.1", "user-agent": "test" });

export const cookies = async () => ({
  get: () => undefined,
  set: () => {},
  delete: () => {},
});
