import { Client } from "@gradio/client";

// AI restoration of old photos via a public Hugging Face Space (default:
// sczhou/CodeFormer — face restoration plus Real-ESRGAN background upscaling).
// Free but best-effort: Spaces sleep, queue and run out of GPU quota. An
// optional HF_TOKEN (free account) raises the quota. The Space can be swapped
// with ENHANCE_SPACE as long as it exposes the same /inference endpoint.

const DEFAULT_SPACE = "sczhou/CodeFormer";
const TIMEOUT_MS = 270_000;

export type EnhanceOptions = {
  // 0 = better quality, 1 = stays closer to the original face.
  fidelity: number;
  background: boolean;
  upscale: 1 | 2;
};

export type EnhanceResult = { bytes: ArrayBuffer; contentType: string };

export async function enhanceImage(
  image: File,
  opts: EnhanceOptions,
): Promise<EnhanceResult> {
  const space = process.env.ENHANCE_SPACE || DEFAULT_SPACE;
  const token = process.env.HF_TOKEN;

  const run = async () => {
    const client = await Client.connect(space, {
      token: token?.startsWith("hf_") ? (token as `hf_${string}`) : undefined,
    });
    const result = await client.predict("/inference", {
      image,
      face_align: true,
      background_enhance: opts.background,
      face_upsample: true,
      upscale: opts.upscale,
      codeformer_fidelity: opts.fidelity,
    });
    const out = (result.data as unknown[])[0] as
      | { url?: string; path?: string }
      | undefined;
    if (!out?.url) throw new Error("Space ei palauttanut kuvaa.");
    const res = await fetch(out.url, {
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    });
    if (!res.ok) throw new Error(`Tuloskuvan lataus epäonnistui (HTTP ${res.status}).`);
    return {
      bytes: await res.arrayBuffer(),
      contentType: res.headers.get("content-type") || "image/png",
    };
  };

  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () =>
        reject(
          new Error(
            "Käsittely kesti liian kauan. Space voi olla jonossa tai nukkumassa — yritä uudelleen hetken kuluttua.",
          ),
        ),
      TIMEOUT_MS,
    );
  });
  try {
    return await Promise.race([run(), timeout]);
  } finally {
    clearTimeout(timer);
  }
}
