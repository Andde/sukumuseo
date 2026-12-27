import { cookies } from "next/headers";
import Link from "next/link";
import { ADMIN_COOKIE, adminToken, getAdminCode } from "@/lib/access";
import { readSuggestions } from "@/lib/storage";

// Number of new suggestions, but only for a signed-in admin. Without ADMIN_CODE
// there is no admin session to recognise, so nobody sees anything. A storage
// hiccup must never break the public pages, hence the catch.
async function freshSuggestionsForAdmin(): Promise<number> {
  try {
    const code = getAdminCode();
    if (!code) return 0;
    const cookie = (await cookies()).get(ADMIN_COOKIE)?.value;
    if (!cookie || cookie !== (await adminToken(code))) return 0;
    return (await readSuggestions()).filter((s) => s.status === "new").length;
  } catch {
    return 0;
  }
}

// A slim bar above the header while visitor suggestions are waiting.
export default async function AdminNotice() {
  const fresh = await freshSuggestionsForAdmin();
  if (fresh === 0) return null;

  return (
    <div className="bg-[color:var(--accent)] text-white text-sm print:hidden">
      <div className="mx-auto max-w-6xl px-4 py-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <span>
          <span aria-hidden="true">✎ </span>
          {fresh === 1 ? "1 uusi ehdotus" : `${fresh} uutta ehdotusta`} odottaa
          käsittelyä
        </span>
        <Link
          href="/admin/suggestions"
          className="font-semibold underline underline-offset-2"
        >
          Avaa ehdotukset →
        </Link>
      </div>
    </div>
  );
}
