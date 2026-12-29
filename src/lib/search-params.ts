// src/lib/search-params.ts

/** One value from the address: the first when it's there more than once. */
export const one = (v: string | string[] | undefined) =>
  Array.isArray(v) ? v[0] : v;

/** Whether an id from the address can be a record's: anything else is "not found". */
export const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
