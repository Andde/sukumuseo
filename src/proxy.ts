import { NextRequest, NextResponse } from "next/server";
import {
  ACCESS_COOKIE,
  ADMIN_COOKIE,
  adminToken,
  getAccessCode,
  getAdminCode,
  isPublicPath,
} from "@/lib/access";

// Two gates. 1) The whole site needs the family access code. 2) /admin and the
// write APIs also need the admin password, once ADMIN_CODE is configured.
export async function proxy(request: NextRequest) {
  const code = getAccessCode();
  if (!(code && request.cookies.get(ACCESS_COOKIE)?.value === code)) {
    const url = request.nextUrl.clone();
    url.pathname = "/access";
    url.search = "";
    url.searchParams.set("from", request.nextUrl.pathname);
    return NextResponse.redirect(url);
  }

  const { pathname } = request.nextUrl;
  const adminCode = getAdminCode();
  if (!adminCode || isPublicPath(pathname, request.method)) {
    return NextResponse.next();
  }
  if (request.cookies.get(ADMIN_COOKIE)?.value === (await adminToken(adminCode))) {
    return NextResponse.next();
  }

  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "Ylläpitotunnus puuttuu" }, { status: 401 });
  }
  const url = request.nextUrl.clone();
  url.pathname = "/admin/login";
  url.search = "";
  url.searchParams.set("from", pathname);
  return NextResponse.redirect(url);
}

// Everything is gated except the access page itself and Next's internal
// static/image assets — that includes API routes and public files like
// /photos/*.jpg so nothing leaks without the cookie.
export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|access).*)"],
};
