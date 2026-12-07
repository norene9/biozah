import { NextResponse, type NextRequest } from "next/server";
import { defaultLocale, isLocale, localeCookie, locales } from "@/lib/i18n/config";

const ONE_YEAR = 60 * 60 * 24 * 365;

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  // 1. Ensure every page URL carries a locale prefix (/ar, /fr, /en).
  //    The visitor's saved choice wins; otherwise Arabic, the store's main language.
  const hasLocale = locales.some(
    (locale) => pathname === `/${locale}` || pathname.startsWith(`/${locale}/`),
  );
  if (!hasLocale) {
    const saved = request.cookies.get(localeCookie)?.value;
    const target = isLocale(saved) ? saved : defaultLocale;
    return NextResponse.redirect(new URL(`/${target}${pathname === "/" ? "" : pathname}${search}`, request.url));
  }

  // 2. Admin guard — strip the locale prefix before checking
  const segments = pathname.split("/"); // ["", "ar", "admin", ...]
  const locale = segments[1];
  const pathAfterLocale = "/" + segments.slice(2).join("/");

  const isAdminRoute =
    pathAfterLocale.startsWith("/admin") && !pathAfterLocale.startsWith("/admin/login");
  if (isAdminRoute && !request.cookies.has("biozah-admin-session")) {
    return NextResponse.redirect(new URL(`/${locale}/admin/login`, request.url));
  }

  // 3. Remember the language in the URL so later unprefixed links keep it.
  const response = NextResponse.next();
  if (request.cookies.get(localeCookie)?.value !== locale) {
    response.cookies.set(localeCookie, locale, { path: "/", maxAge: ONE_YEAR, sameSite: "lax" });
  }
  return response;
}

export const config = {
  // Skip API routes, Next internals, and static files (anything with an extension)
  matcher: ["/((?!api|_next|.*\\..*).*)"],
};
