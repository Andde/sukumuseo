import { upload, uploadPresigned } from "@vercel/blob/client";

// `mode`: upload the image from the browser straight to Vercel Blob (needed
// on Vercel, where request bodies are capped at 4.5 MB) and send only its
// pathname to /api/upload. "token" adds a random suffix server-side;
// "presigned" (OIDC stores) can't, so the name is made unique here. With null
// the file goes through /api/upload itself.
export type UploadMode = "token" | "presigned" | null;

// Uploads one photo and registers it. `fields` are the /api/upload form
// fields (title, year, placeId, personIds, newPersonNames, newPlaceName,
// tags, ...). Resolves to the new photo's id; throws with the server's
// message on failure.
export async function uploadPhotoFile(
  file: File,
  fields: Record<string, string>,
  mode: UploadMode,
): Promise<string> {
  const form = new FormData();
  for (const [k, v] of Object.entries(fields)) if (v) form.set(k, v);

  if (mode) {
    const dot = file.name.lastIndexOf(".");
    const ext = dot >= 0 ? file.name.slice(dot).toLowerCase() : "";
    const options = {
      access: "private" as const,
      handleUploadUrl: "/api/upload/token",
    };
    const blob =
      mode === "presigned"
        ? await uploadPresigned(
            `photos/photo-${Date.now().toString(36)}-${crypto.randomUUID().slice(0, 8)}${ext}`,
            file,
            options,
          )
        : await upload(`photos/photo${ext}`, file, options);
    form.set("blobPathname", blob.pathname);
    form.set("originalFilename", file.name);
  } else {
    form.set("file", file);
  }

  const res = await fetch("/api/upload", { method: "POST", body: form });
  if (!res.ok) {
    const text = await res.text();
    let message = text;
    try {
      message = (JSON.parse(text) as { error?: string }).error ?? text;
    } catch {}
    throw new Error(message || `HTTP ${res.status}`);
  }
  const { photo } = (await res.json()) as { photo: { id: string } };
  return photo.id;
}
