import Link from "next/link";
import { getPersons, getPlaces } from "@/lib/data";
import UploadForm from "@/components/admin/UploadForm";
import { directUploadMode } from "@/lib/storage";

export const dynamic = "force-dynamic";
export const metadata = { title: "Uusi valokuva · Ylläpito" };

export default async function NewPhotoPage() {
  const [persons, places] = await Promise.all([getPersons(), getPlaces()]);

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <Link
        href="/admin"
        className="text-sm text-[color:var(--accent)] hover:underline"
      >
        ← Ylläpitoon
      </Link>
      <h1 className="mt-4 mb-2 text-3xl font-bold">Uusi valokuva</h1>
      <p className="mb-6 text-[color:var(--muted)]">
        Latauksen jälkeen pääset merkitsemään kasvot ja parantamaan kuvaa
        tekoälyllä.
      </p>
      <div className="rounded-md border border-[color:var(--border)] bg-[color:var(--card)] p-6">
        <UploadForm
          persons={persons.map((p) => ({ id: p.id, name: p.fullName }))}
          places={places.map((p) => ({ id: p.id, name: p.name }))}
          mode={directUploadMode()}
        />
      </div>
    </div>
  );
}
