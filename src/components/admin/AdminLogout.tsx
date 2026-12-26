"use client";

import { useRouter } from "next/navigation";

export default function AdminLogout() {
  const router = useRouter();
  return (
    <button
      type="button"
      onClick={async () => {
        await fetch("/api/admin-login", { method: "DELETE" });
        router.push("/admin/login");
        router.refresh();
      }}
      className="text-sm text-[color:var(--muted)] hover:underline"
    >
      Kirjaudu ulos
    </button>
  );
}
