"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import PhotoCrop from "@/components/PhotoCrop";
import { MEDIUM_WIDTH, sized } from "@/lib/photoUrl";
import type { Suggestion } from "@/lib/types";

// A visitor's proposal for one face: the face itself, the proposed person or
// name, and (for a known person) a one-click accept that writes it to the photo.
export default function FaceSuggestionInfo({
  suggestionId,
  face,
  imageUrl,
  status,
}: {
  suggestionId: string;
  face: NonNullable<Suggestion["face"]>;
  imageUrl?: string;
  status: Suggestion["status"];
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function accept() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/suggestions/${suggestionId}/accept`, { method: "POST" });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(data?.error || `HTTP ${res.status}`);
      }
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setBusy(false);
    }
  }

  return (
    <div className="mt-2 flex items-start gap-3 rounded-md border border-[color:var(--border)] bg-[color:var(--background)] p-2">
      {imageUrl && (
        <div className="w-16 shrink-0 overflow-hidden rounded">
          <PhotoCrop
            src={sized(imageUrl, MEDIUM_WIDTH)}
            box={face}
            aspect={1}
            alt="Kuvan kasvot, joista ehdotus koskee"
          />
        </div>
      )}
      <div className="min-w-0 flex-1 text-sm">
        {face.personId ? (
          <p>
            Ehdotettu henkilö:{" "}
            <Link
              href={`/persons/${face.personId}`}
              className="font-medium text-[color:var(--accent)] hover:underline"
            >
              {face.name ?? face.personId}
            </Link>
          </p>
        ) : (
          <p>
            Ehdotettu uusi henkilö (ei suvun listassa):{" "}
            <span className="font-medium">{face.name}</span>
          </p>
        )}
        {(face.personId || face.name) && status === "new" && (
          <button
            type="button"
            onClick={accept}
            disabled={busy}
            className="mt-2 rounded-md bg-[color:var(--accent)] px-3 py-1.5 text-white disabled:opacity-60"
          >
            {busy
              ? "Merkitään…"
              : face.personId
                ? "Hyväksy ja merkitse kuvaan"
                : "Luo uusi henkilö ja merkitse kuvaan"}
          </button>
        )}
        {!face.personId && status === "new" && (
          <p className="mt-1 text-xs text-[color:var(--muted)]">
            Luo henkilön nimellä uuden henkilön ilman muita tietoja. Jos hän on jo
            suvussa, merkitse hänet kuvaan kasvojen merkinnässä.
          </p>
        )}
        {error && (
          <p className="mt-1 text-red-600" role="alert">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}
