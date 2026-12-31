"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { MAX_TEXT_LENGTH, type SiteText } from "@/lib/siteTexts";

const field =
  "w-full rounded-md border border-[color:var(--border)] bg-[color:var(--background)] px-3 py-2 text-sm";

// Headings and introductions of the public pages, grouped by page.
export default function TextsEditor({
  texts,
  initial,
}: {
  texts: SiteText[];
  initial: Record<string, string>;
}) {
  const router = useRouter();
  const [values, setValues] = useState<Record<string, string>>(initial);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pages = [...new Set(texts.map((t) => t.page))];
  const dirty = texts.some((t) => (values[t.key] ?? "") !== (initial[t.key] ?? ""));

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setSaved(false);
    try {
      const res = await fetch("/api/settings/texts", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ texts: values }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(data?.error || `HTTP ${res.status}`);
      }
      setSaved(true);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} className="mt-6 grid gap-8">
      {pages.map((page) => (
        <section key={page} className="grid gap-4 rounded-md border border-[color:var(--border)] bg-[color:var(--card)] p-4">
          <h2 className="text-xl font-semibold">{page}</h2>
          {texts
            .filter((t) => t.page === page)
            .map((t) => (
              <label key={t.key} className="grid gap-1 text-sm">
                <span className="flex items-baseline justify-between gap-3">
                  <span className="font-medium">{t.label}</span>
                  {(values[t.key] ?? t.def) !== t.def && (
                    <button
                      type="button"
                      onClick={() => {
                        setValues((cur) => ({ ...cur, [t.key]: t.def }));
                        setSaved(false);
                      }}
                      className="text-xs text-[color:var(--accent)] underline"
                    >
                      Palauta alkuperäinen
                    </button>
                  )}
                </span>
                {t.multiline ? (
                  <textarea
                    value={values[t.key] ?? t.def}
                    onChange={(e) => {
                      setValues((cur) => ({ ...cur, [t.key]: e.target.value }));
                      setSaved(false);
                    }}
                    rows={3}
                    maxLength={MAX_TEXT_LENGTH}
                    className={field}
                  />
                ) : (
                  <input
                    type="text"
                    value={values[t.key] ?? t.def}
                    onChange={(e) => {
                      setValues((cur) => ({ ...cur, [t.key]: e.target.value }));
                      setSaved(false);
                    }}
                    maxLength={200}
                    className={field}
                  />
                )}
              </label>
            ))}
        </section>
      ))}
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={busy || !dirty}
          className="rounded-md bg-[color:var(--accent)] px-5 py-2 text-white disabled:opacity-60"
        >
          {busy ? "Tallennetaan…" : "Tallenna tekstit"}
        </button>
        {saved && <span className="text-sm text-green-700">Tallennettu. Tekstit näkyvät heti sivuilla.</span>}
        {error && (
          <span className="text-sm text-red-600" role="alert">
            {error}
          </span>
        )}
      </div>
    </form>
  );
}
