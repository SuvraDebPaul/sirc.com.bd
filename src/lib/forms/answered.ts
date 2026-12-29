// src/lib/forms/answered.ts
// For saves asked for in the browser: when no answer comes back (no internet, a fault on the
// server, or the website was published again meanwhile) the form gets an error to show, like
// any other. Without this the whole page makes way for "This page didn't load".
import {
  unstable_isUnrecognizedActionError as isFromBefore,
  unstable_rethrow as passOn,
} from "next/navigation";

export function noAnswer(e: unknown): { error: string } {
  // Going to another page after a save travels as an error too
  passOn(e);
  if (isFromBefore(e))
    return {
      error:
        "The website was updated after you opened this page. Copy what you wrote, then reload the page.",
    };
  // What the browser throws when nothing could be sent or received
  if (e instanceof TypeError)
    return {
      error:
        "The server can't be reached. Check the internet connection and try again: what you typed is still here.",
    };
  const code = e instanceof Error && "digest" in e ? ` (code ${e.digest})` : "";
  return {
    error: `Something went wrong on the server. Try again in a moment: what you typed is still here.${code}`,
  };
}

/** For a catch around several steps: our own messages as they are, the rest like noAnswer. */
export const whatWentWrong = (e: unknown) =>
  e instanceof Error && e.constructor === Error && !("digest" in e)
    ? e.message
    : noAnswer(e).error;

type KeyOf<R> = R extends unknown ? keyof R : never;
/** Only an error: none of the other things the save can answer. */
type NoAnswer<R> = { error: string } & {
  [K in Exclude<KeyOf<R>, "error">]?: undefined;
};

/** The same save, which always answers. */
export const answered =
  <A extends unknown[], R>(save: (...args: A) => Promise<R>) =>
  (...args: A): Promise<R | NoAnswer<R>> =>
    save(...args).catch((e) => noAnswer(e) as NoAnswer<R>);
