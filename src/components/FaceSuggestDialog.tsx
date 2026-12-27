"use client";

import { useEffect, useState } from "react";
import PersonCombobox, { type SearchPerson } from "@/components/PersonCombobox";

export type FaceBoxShape = { x: number; y: number; w: number; h: number };

// "Kuka tämä on?": a visitor proposes who is in one face box. Optional: it
// only adds a suggestion to the admin inbox, nothing changes until the admin
// accepts it.
export default function FaceSuggestDialog({
  photoId,
  photoLabel,
  box,
  persons,
  onClose,
}: {
  photoId: string;
  photoLabel?: string;
  box: FaceBoxShape;
  persons: SearchPerson[];
  onClose: () => void;
}) {
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<SearchPerson | null>(null);
  const [freeName, setFreeName] = useState("");
  const [sender, setSender] = useState("");
  const [website, setWebsite] = useState(""); // honeypot
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const proposed = picked?.name ?? freeName.trim();

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!proposed) return;
    setState("sending");
    setError(null);
    try {
      const res = await fetch("/api/suggestions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetType: "photo",
          targetId: photoId,
          targetLabel: photoLabel,
          message: picked
            ? `Kuvan kasvoille ehdotettu henkilöä: ${picked.name}`
            : `Kuvan kasvoille ehdotettu nimeä: ${proposed}`,
          name: sender,
          website,
          face: {
            ...box,
            personId: picked?.id,
            name: proposed,
          },
        }),
      });
      if (!res.ok) {
        throw new Error(
          ((await res.json().catch(() => null)) as { error?: string } | null)?.error ??
            `HTTP ${res.status}`,
        );
      }
      setState("sent");
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setState("idle");
    }
  }

  const inputCls =
    "w-full rounded-md border border-[color:var(--border)] bg-[color:var(--background)] px-3 py-2";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Kuka tämä on?"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-md border border-[color:var(--border)] bg-[color:var(--card)] p-5 text-sm shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {state === "sent" ? (
          <div className="grid gap-4">
            <p className="text-green-700" role="status">
              Kiitos! Ehdotus on lähetetty ylläpidolle.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="justify-self-start rounded-md bg-[color:var(--accent)] px-4 py-2 text-white"
            >
              Sulje
            </button>
          </div>
        ) : (
          <form onSubmit={send} className="grid gap-4">
            <h2 className="text-lg font-semibold">Kuka tämä on?</h2>
            <p className="text-[color:var(--muted)]">
              Tunnetko kuvan henkilön? Valitse hänet listasta tai kirjoita nimi.
              Ylläpito tarkistaa ehdotuksen ennen kuin mitään muuttuu.
            </p>

            <div className="grid gap-1">
              <span className="font-medium">Henkilö suvusta</span>
              {picked ? (
                <div className="flex items-center justify-between gap-2 rounded-md border border-[color:var(--accent)] px-3 py-2">
                  <span>
                    <span className="font-medium">{picked.name}</span>
                    {picked.detail && (
                      <span className="ml-2 text-[color:var(--muted)]">{picked.detail}</span>
                    )}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setPicked(null);
                      setQuery("");
                    }}
                    className="text-[color:var(--accent)] hover:underline"
                  >
                    vaihda
                  </button>
                </div>
              ) : (
                <PersonCombobox
                  id="face-suggest-person"
                  persons={persons}
                  query={query}
                  onQueryChange={(q) => {
                    setQuery(q);
                    if (q.trim()) setFreeName("");
                  }}
                  onPick={(p) => {
                    setPicked(p);
                    setFreeName("");
                  }}
                  className={inputCls}
                />
              )}
            </div>

            {!picked && (
              <label className="grid gap-1">
                <span className="font-medium">
                  Ei listassa? Kirjoita nimi{" "}
                  <span className="font-normal text-[color:var(--muted)]">(vapaaehtoinen)</span>
                </span>
                <input
                  type="text"
                  maxLength={100}
                  value={freeName}
                  onChange={(e) => setFreeName(e.target.value)}
                  className={inputCls}
                />
              </label>
            )}

            <label className="grid gap-1">
              <span className="text-[color:var(--muted)]">
                Nimesi (vapaaehtoinen, jotta voidaan kysyä lisää)
              </span>
              <input
                type="text"
                maxLength={100}
                value={sender}
                onChange={(e) => setSender(e.target.value)}
                className={inputCls}
              />
            </label>

            <input
              type="text"
              name="website"
              tabIndex={-1}
              autoComplete="off"
              aria-hidden="true"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              className="absolute -left-[9999px] h-0 w-0 opacity-0"
            />

            {error && (
              <p className="text-red-600" role="alert">
                {error}
              </p>
            )}
            <div className="flex items-center gap-3">
              <button
                type="submit"
                disabled={!proposed || state === "sending"}
                className="rounded-md bg-[color:var(--accent)] px-4 py-2 text-white disabled:opacity-60"
              >
                {state === "sending" ? "Lähetetään…" : "Lähetä ehdotus"}
              </button>
              <button
                type="button"
                onClick={onClose}
                className="text-[color:var(--muted)] hover:underline"
              >
                Peruuta
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
