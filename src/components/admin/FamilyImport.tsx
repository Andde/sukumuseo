"use client";

import Link from "next/link";
import { useState } from "react";
import { downscaleFile } from "@/lib/clientImage";
import type { SheetPerson } from "@/lib/familyImport";

export type ExistingPerson = { id: string; label: string };

type Result = {
  created: number;
  linked: number;
  items: { id: string; name: string }[];
  sourceSaved: boolean | null; // null = not attempted
  sourceError?: string;
};

const ROLE_LABEL: Record<SheetPerson["role"], string> = {
  father: "Isä",
  mother: "Äiti",
  child: "Lapsi",
  spouse: "Puoliso",
};

async function errorText(res: Response, what: string): Promise<string> {
  let detail = "";
  try {
    const text = await res.text();
    try {
      detail = (JSON.parse(text) as { error?: string }).error ?? text;
    } catch {
      detail = text;
    }
  } catch {}
  return `${what} epäonnistui (HTTP ${res.status})${
    detail ? `: ${detail.slice(0, 300)}` : ""
  }`;
}

// Reads a family group sheet photo with Claude, lets the user check and edit
// the persons, then creates them with their family links.
export default function FamilyImport({
  existing,
  enabled,
}: {
  existing: ExistingPerson[];
  enabled: boolean;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [image, setImage] = useState<File | null>(null); // downscaled copy
  const [rows, setRows] = useState<SheetPerson[] | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [saveSource, setSaveSource] = useState(true);
  const [phase, setPhase] = useState<"idle" | "reading" | "saving">("idle");
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);

  async function read() {
    if (!file) return;
    setPhase("reading");
    setError(null);
    try {
      const small = await downscaleFile(file);
      const form = new FormData();
      form.set("file", small);
      const res = await fetch("/api/import/family/parse", {
        method: "POST",
        body: form,
      });
      if (!res.ok) throw new Error(await errorText(res, "Lehden luku"));
      const data = (await res.json()) as {
        persons: SheetPerson[];
        warnings: string[];
      };
      setImage(small);
      setRows(data.persons);
      setWarnings(data.warnings);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setPhase("idle");
    }
  }

  function update(key: string, patch: Partial<SheetPerson>) {
    setRows((prev) =>
      prev ? prev.map((r) => (r.key === key ? { ...r, ...patch } : r)) : prev,
    );
  }

  // Adds an empty father/mother row so children can still be linked to parents
  // when the sheet reading missed them.
  function addParent(role: "father" | "mother") {
    setRows((prev) => {
      if (!prev || prev.some((r) => r.role === role)) return prev;
      const blank: SheetPerson = {
        key: role,
        role,
        firstName: "",
        lastName: "",
        maidenName: "",
        sex: role === "father" ? "m" : "f",
        birthDate: "",
        deathDate: "",
        bio: "",
        uncertain: "Lisätty käsin — täytä nimi.",
        matchId: "",
      };
      return role === "father" ? [blank, ...prev] : [...prev.filter((r) => r.role === "father"), blank, ...prev.filter((r) => r.role !== "father")];
    });
  }

  // Dropping a child also drops their spouse row.
  function skip(key: string) {
    setRows((prev) =>
      prev ? prev.filter((r) => r.key !== key && r.spouseOfKey !== key) : prev,
    );
  }

  async function create() {
    if (!rows || rows.length === 0) return;
    setPhase("saving");
    setError(null);
    try {
      const res = await fetch("/api/import/family", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ persons: rows }),
      });
      if (!res.ok) throw new Error(await errorText(res, "Tallennus"));
      const data = (await res.json()) as Omit<Result, "sourceSaved">;
      const out: Result = { ...data, sourceSaved: null };

      // Keep the sheet itself as a source photo tagged with everyone on it.
      if (saveSource && image) {
        try {
          const father = rows.find((r) => r.role === "father");
          const mother = rows.find((r) => r.role === "mother");
          const names = [father, mother]
            .filter((r): r is SheetPerson => !!r)
            .map((r) => [r.firstName, r.lastName].filter(Boolean).join(" "));
          const form = new FormData();
          form.set("file", image);
          form.set(
            "title",
            names.length ? `Perhekuntalehti: ${names.join(" & ")}` : "Perhekuntalehti",
          );
          form.set("personIds", data.items.map((i) => i.id).join(","));
          form.set("tags", "lähdeasiakirja");
          form.set("kind", "document");
          const up = await fetch("/api/upload", { method: "POST", body: form });
          if (!up.ok) throw new Error(await errorText(up, "Lehden kuvan tallennus"));
          out.sourceSaved = true;
        } catch (e) {
          out.sourceSaved = false;
          out.sourceError = e instanceof Error ? e.message : String(e);
        }
      }
      setResult(out);
      setRows(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setPhase("idle");
    }
  }

  function reset() {
    setFile(null);
    setImage(null);
    setRows(null);
    setWarnings([]);
    setResult(null);
    setError(null);
  }

  if (result) {
    return (
      <div className="grid gap-4 text-sm">
        <p className="text-green-600">
          Valmis: {result.created} uutta henkilöä
          {result.linked ? `, ${result.linked} liitetty olemassa olevaan` : ""}.
        </p>
        {result.sourceSaved === true && (
          <p className="text-[color:var(--muted)]">
            Lehden kuva tallennettiin lähteeksi (aihe &ldquo;lähdeasiakirja&rdquo;).
          </p>
        )}
        {result.sourceSaved === false && (
          <p className="text-amber-600">
            Henkilöt tallennettiin, mutta lehden kuvaa ei: {result.sourceError}
          </p>
        )}
        <ul className="grid gap-1">
          {result.items.map((i) => (
            <li key={i.id}>
              <Link
                href={`/admin/persons/${i.id}`}
                className="text-[color:var(--accent)] hover:underline"
              >
                {i.name}
              </Link>
            </li>
          ))}
        </ul>
        <div className="flex gap-3">
          <button
            type="button"
            onClick={reset}
            className="px-3 py-2 rounded-md bg-[color:var(--accent)] text-white"
          >
            Tuo toinen lehti
          </button>
          <Link
            href="/admin/persons"
            className="px-3 py-2 rounded-md border border-[color:var(--border)]"
          >
            Henkilölistaan
          </Link>
        </div>
      </div>
    );
  }

  if (!rows) {
    return (
      <div className="grid gap-4 text-sm">
        {!enabled && (
          <p className="text-red-600" role="alert">
            Lehden luku ei ole käytössä: ANTHROPIC_API_KEY puuttuu Vercelin
            ympäristömuuttujista.
          </p>
        )}
        <label className="grid gap-1">
          <span className="font-medium">Perhekuntalehden kuva</span>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          />
          <span className="text-xs text-[color:var(--muted)]">
            Kuvaa lehti suoraan ylhäältä ja valoisassa. Yksi lehti kerrallaan.
          </span>
        </label>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={read}
            disabled={!file || !enabled || phase === "reading"}
            className="px-3 py-2 rounded-md bg-[color:var(--accent)] text-white disabled:opacity-60"
          >
            {phase === "reading" ? "Luetaan lehteä…" : "Lue lehti"}
          </button>
          {phase === "reading" && (
            <span className="text-xs text-[color:var(--muted)]">
              Kestää noin minuutin.
            </span>
          )}
        </div>
        {error && (
          <p className="text-red-600" role="alert">
            {error}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="grid gap-4 text-sm">
      <p className="text-[color:var(--muted)]">
        Tarkista luetut tiedot ja korjaa tarvittaessa. Mitään ei ole vielä
        tallennettu. Päivät tallennetaan sellaisinaan kuin ne ovat lehdessä.
      </p>
      {warnings.length > 0 && (
        <ul className="rounded-md bg-amber-50 dark:bg-amber-950/30 p-3 text-xs text-amber-700 dark:text-amber-400 list-disc pl-6">
          {warnings.map((w, i) => (
            <li key={i}>{w}</li>
          ))}
        </ul>
      )}

      {(["father", "mother"] as const).some(
        (role) => !rows.some((r) => r.role === role),
      ) && (
        <div className="flex flex-wrap gap-2">
          {!rows.some((r) => r.role === "father") && (
            <button
              type="button"
              onClick={() => addParent("father")}
              className="px-3 py-1.5 rounded-md border border-[color:var(--border)] text-xs hover:border-[color:var(--accent)]"
            >
              + Lisää isä
            </button>
          )}
          {!rows.some((r) => r.role === "mother") && (
            <button
              type="button"
              onClick={() => addParent("mother")}
              className="px-3 py-1.5 rounded-md border border-[color:var(--border)] text-xs hover:border-[color:var(--accent)]"
            >
              + Lisää äiti
            </button>
          )}
        </div>
      )}

      <ul className="grid gap-3">
        {rows.map((r) => (
          <li
            key={r.key}
            className={`rounded-md border border-[color:var(--border)] bg-[color:var(--card)] p-3 grid gap-2 ${
              r.role === "spouse" ? "ml-6" : ""
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-[color:var(--muted)]">
                {ROLE_LABEL[r.role]}
              </span>
              <button
                type="button"
                onClick={() => skip(r.key)}
                className="text-xs text-red-600 hover:underline"
              >
                ohita
              </button>
            </div>

            <div className="grid gap-2 sm:grid-cols-3">
              <Field label="Etunimi" value={r.firstName} onChange={(v) => update(r.key, { firstName: v })} />
              <Field label="Sukunimi" value={r.lastName} onChange={(v) => update(r.key, { lastName: v })} />
              <Field label="Omaa sukua" value={r.maidenName} onChange={(v) => update(r.key, { maidenName: v })} />
              <Field label="Syntynyt" value={r.birthDate} onChange={(v) => update(r.key, { birthDate: v })} />
              <Field label="Kuollut" value={r.deathDate} onChange={(v) => update(r.key, { deathDate: v })} />
              <label className="grid gap-1">
                <span className="text-xs font-medium">Henkilö</span>
                <select
                  value={r.matchId}
                  onChange={(e) => update(r.key, { matchId: e.target.value })}
                  className={inputCls}
                >
                  <option value="">Luo uusi henkilö</option>
                  {existing.map((p) => (
                    <option key={p.id} value={p.id}>
                      Liitä: {p.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label className="grid gap-1">
              <span className="text-xs font-medium">Muistiinpanot</span>
              <textarea
                value={r.bio}
                onChange={(e) => update(r.key, { bio: e.target.value })}
                rows={r.bio ? Math.min(4, r.bio.split("\n").length + 1) : 1}
                className={inputCls}
              />
            </label>

            {r.uncertain && (
              <p className="text-xs text-amber-600">Tarkista: {r.uncertain}</p>
            )}
            {r.matchId && (
              <p className="text-xs text-[color:var(--muted)]">
                Liitetään olemassa olevaan henkilöön; vain puuttuvat tiedot
                täydennetään.
              </p>
            )}
          </li>
        ))}
      </ul>

      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          checked={saveSource}
          onChange={(e) => setSaveSource(e.target.checked)}
        />
        Tallenna lehden kuva lähteeksi ja liitä se kaikkiin henkilöihin
      </label>

      {error && (
        <p className="text-red-600" role="alert">
          {error}
        </p>
      )}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={create}
          disabled={phase === "saving" || rows.length === 0}
          className="px-3 py-2 rounded-md bg-[color:var(--accent)] text-white disabled:opacity-60"
        >
          {phase === "saving" ? "Tallennetaan…" : `Luo henkilöt (${rows.length})`}
        </button>
        <button
          type="button"
          onClick={reset}
          disabled={phase === "saving"}
          className="px-3 py-2 rounded-md border border-[color:var(--border)] disabled:opacity-60"
        >
          Peruuta
        </button>
      </div>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <label className="grid gap-1">
      <span className="text-xs font-medium">{label}</span>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={inputCls}
      />
    </label>
  );
}

const inputCls =
  "px-2 py-1.5 rounded border border-[color:var(--border)] bg-[color:var(--background)] text-sm focus:outline-none focus:border-[color:var(--accent)]";
