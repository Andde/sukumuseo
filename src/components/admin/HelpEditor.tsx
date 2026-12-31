"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import HelpView from "@/components/HelpView";

// The help page as markdown, with a preview.
export default function HelpEditor({ initial, builtIn }: { initial: string; builtIn: string }) {
  const router = useRouter();
  const [text, setText] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [preview, setPreview] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function save(value: string, message: string) {
    setBusy(true);
    setError(null);
    setNote(null);
    try {
      const res = await fetch("/api/settings/help", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ help: value }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(data?.error || `HTTP ${res.status}`);
      }
      setSaved(value);
      setNote(message);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  const btn =
    "rounded-md border border-[color:var(--border)] px-3 py-1.5 text-sm hover:border-[color:var(--accent)] disabled:opacity-50";
  return (
    <div className="mt-6 grid gap-4">
      <details className="rounded-md border border-[color:var(--border)] bg-[color:var(--card)] p-3 text-sm">
        <summary className="cursor-pointer font-medium">Kirjoitusohje</summary>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>
            <code># Otsikko</code> on sivun otsikko ja <code>## Otsikko</code> aloittaa uuden
            osion (omana laatikkonaan).
          </li>
          <li>Tyhjä rivi erottaa kappaleet.</li>
          <li>
            <code>- rivi</code> tekee luettelon ja <code>1. rivi</code> numeroidun luettelon.
          </li>
          <li>
            <code>**lihavoitu**</code> ja <code>[linkin teksti](/tree)</code>. Linkki voi olla
            sivuston sisäinen (alkaa /-merkillä) tai alkaa https://.
          </li>
        </ul>
      </details>

      <div className="flex gap-2">
        <button type="button" onClick={() => setPreview(false)} className={`${btn} ${!preview ? "border-[color:var(--accent)]" : ""}`}>
          Muokkaa
        </button>
        <button type="button" onClick={() => setPreview(true)} className={`${btn} ${preview ? "border-[color:var(--accent)]" : ""}`}>
          Esikatsele
        </button>
      </div>

      {preview ? (
        <div className="rounded-md border border-[color:var(--border)] p-4">
          <HelpView source={text.trim() || builtIn} />
        </div>
      ) : (
        <textarea
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setNote(null);
          }}
          rows={28}
          aria-label="Käyttöohje"
          className="w-full rounded-md border border-[color:var(--border)] bg-[color:var(--background)] p-3 font-mono text-sm"
        />
      )}

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          disabled={busy || text === saved}
          onClick={() => void save(text, "Tallennettu. Ohje näkyy heti sivustolla.")}
          className="rounded-md bg-[color:var(--accent)] px-5 py-2 text-white disabled:opacity-60"
        >
          {busy ? "Tallennetaan…" : "Tallenna ohje"}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            if (!window.confirm("Palautetaanko alkuperäinen ohje? Omat muutokset poistuvat.")) return;
            setText(builtIn);
            void save("", "Alkuperäinen ohje palautettu.");
          }}
          className={btn}
        >
          Palauta alkuperäinen ohje
        </button>
        {note && <span className="text-sm text-green-700">{note}</span>}
        {error && (
          <span className="text-sm text-red-600" role="alert">
            {error}
          </span>
        )}
      </div>
    </div>
  );
}
