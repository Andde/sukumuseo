"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export default function SuggestionActions({
  id,
  status,
}: {
  id: string;
  status: "new" | "done";
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function call(init: RequestInit) {
    setBusy(true);
    try {
      await fetch(`/api/suggestions/${id}`, init);
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  const btn =
    "rounded-md border border-[color:var(--border)] px-3 py-1.5 text-sm hover:border-[color:var(--accent)] disabled:opacity-60";
  return (
    <div className="flex gap-2">
      <button
        type="button"
        disabled={busy}
        className={btn}
        onClick={() =>
          void call({
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ status: status === "new" ? "done" : "new" }),
          })
        }
      >
        {status === "new" ? "Merkitse käsitellyksi" : "Palauta uudeksi"}
      </button>
      <button
        type="button"
        disabled={busy}
        className={`${btn} text-red-600`}
        onClick={() => {
          if (window.confirm("Poistetaanko ehdotus?")) void call({ method: "DELETE" });
        }}
      >
        Poista
      </button>
    </div>
  );
}
