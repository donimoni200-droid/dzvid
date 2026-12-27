import createMiddleware from "next-intl/middleware";
import { NextResponse, type NextRequest } from "next/server";

import { routing } from "./i18n/routing";

const intlMiddleware = createMiddleware(routing);

/**
 * Locale routing + a cheap session-cookie gate for signed-in areas.
 * Deep role verification happens in the /creator /brand /admin layouts
 * (server-side auth()); this gate only avoids flashing protected pages to
 * anonymous visitors and to crawlers.
 *
 * Note: "/" is internally rewritten to the default locale (/ar) instead of a
 * redirect so the root URL serves the app directly with HTTP 200 (required
 * by the sandbox preview gateway). Canonical URLs always carry the /ar,
 * /fr or /en prefix for every other path.
 */

const PROTECTED_PREFIXES = [
  "/creator",
  "/brand",
  "/admin",
  "/messages",
  "/notifications",
];

export function middleware(req: NextRequest) {
  if (req.nextUrl.pathname === "/") {
    return NextResponse.rewrite(new URL(`/${routing.defaultLocale}`, req.url));
  }

  const segments = req.nextUrl.pathname.split("/").filter(Boolean);
  const maybeLocale = segments[0];
  const isLocale = (routing.locales as readonly string[]).includes(maybeLocale);
  const appPath = "/" + (isLocale ? segments.slice(1) : segments).join("/");
  const locale = isLocale ? maybeLocale : routing.defaultLocale;

  if (
    PROTECTED_PREFIXES.some(
      (p) => appPath === p || appPath.startsWith(`${p}/`),
    ) &&
    !req.cookies.has("authjs.session-token") &&
    !req.cookies.has("__Secure-authjs.session-token")
  ) {
    const loginUrl = new URL(`/${locale}/login`, req.url);
    loginUrl.searchParams.set("next", appPath);
    return NextResponse.redirect(loginUrl);
  }

  return intlMiddleware(req);
}

export const config = {
  // Skip API routes, Next internals and all static files.
  matcher: ["/((?!api|_next|_vercel|.*\\..*).*)"],
};
