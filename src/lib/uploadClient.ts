import { upload, uploadPresigned } from "@vercel/blob/client";

// `mode`: upload the image from the browser straight to Vercel Blob (needed
// on Vercel, where request bodies are capped at 4.5 MB) and send only its
// pathname to /api/upload. "token" adds a random suffix server-side;
// "presigned" (OIDC stores) can't, so the name is made unique here. With null
// the file goes through /api/upload itself.
export type UploadMode = "token" | "presigned" | null;

// The image once it is in storage but not yet registered as a photo.
export type Staged = { blobPathname?: string };

// Step 1: move the bytes to Blob storage. Safe to run for several files in
// parallel. With mode null there is nothing to stage.
export async function stagePhotoFile(file: File, mode: UploadMode): Promise<Staged> {
  if (!mode) return {};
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
  return { blobPathname: blob.pathname };
}

// Step 2: register the photo with its details. This rewrites the shared photo
// and person lists, so run it for one file at a time. `fields` are the
// /api/upload form fields (title, year, placeId, personIds, newPersonNames,
// newPlaceName, tags, ...). Resolves to the new photo's id.
export async function registerPhoto(
  file: File,
  fields: Record<string, string>,
  staged: Staged,
): Promise<string> {
  const form = new FormData();
  for (const [k, v] of Object.entries(fields)) if (v) form.set(k, v);
  if (staged.blobPathname) {
    form.set("blobPathname", staged.blobPathname);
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

// Both steps for a single photo.
export async function uploadPhotoFile(
  file: File,
  fields: Record<string, string>,
  mode: UploadMode,
): Promise<string> {
  return registerPhoto(file, fields, await stagePhotoFile(file, mode));
}
