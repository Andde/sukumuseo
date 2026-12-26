import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { ADMIN_COOKIE, adminToken, getAdminCode } from "@/lib/access";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const same = (a: string, b: string) => {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

// Form post from /admin/login (site access code already required by the
// proxy). Logout: DELETE.
export async function POST(req: NextRequest) {
  const form = await req.formData();
  const code = String(form.get("code") ?? "").trim();
  const from = String(form.get("from") ?? "");
  const dest = from.startsWith("/admin") && !from.startsWith("//") ? from : "/admin";
  const adminCode = getAdminCode();

  if (!adminCode || !same(code, adminCode)) {
    // Slow down guessing.
    await new Promise((r) => setTimeout(r, 800));
    const url = new URL("/admin/login", req.url);
    url.searchParams.set("error", adminCode ? "1" : "config");
    url.searchParams.set("from", dest);
    return NextResponse.redirect(url, 303);
  }
  const res = NextResponse.redirect(new URL(dest, req.url), 303);
  res.cookies.set(ADMIN_COOKIE, await adminToken(adminCode), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
  return res;
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(ADMIN_COOKIE);
  return res;
}
