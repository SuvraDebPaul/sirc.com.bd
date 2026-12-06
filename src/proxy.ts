// src/proxy.ts
// Optimistic gate for the back office: no session cookie, no admin page. This only checks
// that the cookie exists; every admin page and server action still verifies the session
// against the database (src/lib/auth/session.ts), so a forged cookie gets nowhere.
import { type NextRequest, NextResponse } from "next/server";

const SESSION_COOKIE = "sirc_staff"; // keep in sync with src/lib/auth/session.ts

export function proxy(request: NextRequest) {
  if (request.cookies.has(SESSION_COOKIE)) return NextResponse.next();

  const login = new URL("/login", request.url);
  const { pathname, search } = request.nextUrl;
  if (pathname !== "/admin") login.searchParams.set("next", pathname + search);
  return NextResponse.redirect(login);
}

export const config = {
  matcher: ["/admin", "/admin/:path*"],
};
