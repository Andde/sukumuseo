"use client";

import { useState } from "react";
import type { Suggestion } from "@/lib/types";

// "Ehdota korjausta tai lisäystä": opens a small form that sends the visitor's
// note to the admin inbox, tagged with the page it was sent from.
export default function SuggestButton({
  targetType,
  targetId,
  targetLabel,
  label = "✎ Ehdota korjausta tai lisäystä",
}: {
  targetType: Suggestion["targetType"];
  targetId?: string;
  targetLabel?: string;
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [name, setName] = useState("");
  const [website, setWebsite] = useState(""); // honeypot
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setState("sending");
    setError(null);
    try {
      const res = await fetch("/api/suggestions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetType,
          targetId,
          targetLabel,
          message,
          name,
          website,
        }),
      });
      if (!res.ok) {
        throw new Error(
          ((await res.json().catch(() => null)) as { error?: string } | null)?.error ??
            `HTTP ${res.status}`,
        );
      }
      setState("sent");
      setMessage("");
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setState("idle");
    }
  }

  if (state === "sent") {
    return (
      <p className="text-sm text-green-700" role="status">
        Kiitos! Ehdotus on lähetetty ylläpidolle.
      </p>
    );
  }

  return (
    <div className="print:hidden">
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="text-sm text-[color:var(--accent)] hover:underline"
        >
          {label}
        </button>
      ) : (
        <form
          onSubmit={send}
          className="mt-1 grid max-w-xl gap-3 rounded-md border border-[color:var(--border)] bg-[color:var(--card)] p-4 text-sm"
        >
          <p className="font-semibold">
            Ehdota korjausta tai lisäystä
            {targetLabel ? ` – ${targetLabel}` : ""}
          </p>
          <label className="grid gap-1">
            <span className="text-[color:var(--muted)]">
              Mitä pitäisi korjata tai lisätä? Voit kertoa myös muistoja tai
              lähteitä.
            </span>
            <textarea
              required
              minLength={3}
              maxLength={2000}
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="rounded-md border border-[color:var(--border)] bg-[color:var(--background)] px-3 py-2"
            />
          </label>
          <label className="grid gap-1">
            <span className="text-[color:var(--muted)]">
              Nimesi (vapaaehtoinen, jotta voidaan kysyä lisää)
            </span>
            <input
              type="text"
              maxLength={100}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="rounded-md border border-[color:var(--border)] bg-[color:var(--background)] px-3 py-2"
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
              disabled={state === "sending"}
              className="rounded-md bg-[color:var(--accent)] px-4 py-2 text-white disabled:opacity-60"
            >
              {state === "sending" ? "Lähetetään…" : "Lähetä"}
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="text-[color:var(--muted)] hover:underline"
            >
              Peruuta
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
