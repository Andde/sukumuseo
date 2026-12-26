export const ACCESS_COOKIE = "sukumuseo_access";

// The access code lives in the ACCESS_CODE environment variable (.env.local
// locally, project settings in hosting). If it is unset, nobody gets in.
export function getAccessCode(): string | null {
  // Trim: pasted env values often carry a trailing space or newline.
  return process.env.ACCESS_CODE?.trim() || null;
}

// Separate password for the admin area (ADMIN_CODE). Optional: while it is
// unset, whoever has the site-wide access code can also reach /admin.
export const ADMIN_COOKIE = "sukumuseo_admin";

export function getAdminCode(): string | null {
  return process.env.ADMIN_CODE?.trim() || null;
}

// The cookie holds a hash of the code, not the code itself.
export async function adminToken(code: string): Promise<string> {
  const data = new TextEncoder().encode(`sukumuseo-admin:${code}`);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return [...new Uint8Array(digest)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

// Routes that need only the site-wide access code: reading photos, sending a
// suggestion, and the admin login itself. Every other /admin page and /api
// route is admin-only.
export function isPublicPath(pathname: string, method: string): boolean {
  if (pathname === "/admin/login" || pathname === "/api/admin-login") return true;
  if (pathname.startsWith("/api/files/")) return true;
  if (pathname === "/api/suggestions" && method === "POST") return true;
  return !(pathname.startsWith("/admin") || pathname.startsWith("/api/"));
}
