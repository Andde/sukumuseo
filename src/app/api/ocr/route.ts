import Anthropic from "@anthropic-ai/sdk";
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const MEDIA_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"] as const;
type MediaType = (typeof MEDIA_TYPES)[number];

const PROMPT = `Kuvassa on tekstiä sukumuseon aineistosta (esim. kirje, muistelma, lehtileike, valokuvan taustamerkintä). Se voi olla käsinkirjoitettua, konekirjoitettua tai fraktuuraa, ja usein suomeksi tai ruotsiksi.

Litteroi teksti sellaisenaan:
- Säilytä alkuperäinen kieli, oikeinkirjoitus ja vanhat kirjoitusasut, älä nykyaikaista tai käännä.
- Erota kappaleet tyhjällä rivillä. Yhdistä kappaleen sisällä rivinvaihdot ja rivin lopun tavuviivat jatkuvaksi tekstiksi.
- Merkitse lukukelvoton kohta [?] ja epävarma sana muodossa [sana?].
- Jos kuvassa on useita palstoja tai sivuja, litteroi ne lukujärjestyksessä.
- Palauta vain litteroitu teksti ilman johdantoa, selityksiä tai muotoilumerkintöjä. Jos kuvassa ei ole tekstiä, palauta tyhjä vastaus.`;

// Transcribes text from one image with Claude. Needs ANTHROPIC_API_KEY;
// the route sits behind the site-wide access code like the other admin APIs.
export async function POST(req: NextRequest) {
  if (!process.env.ANTHROPIC_API_KEY) {
    return NextResponse.json(
      { error: "Claude-tunnistus ei ole käytössä (ANTHROPIC_API_KEY puuttuu)." },
      { status: 503 },
    );
  }
  const body = (await req.json().catch(() => null)) as {
    image?: string;
    mediaType?: string;
  } | null;
  if (!body?.image || !MEDIA_TYPES.includes(body.mediaType as MediaType)) {
    return NextResponse.json({ error: "Kuva puuttuu tai sen tyyppi ei kelpaa." }, { status: 400 });
  }

  const client = new Anthropic();
  try {
    const response = await client.beta.messages.create({
      model: "claude-opus-5-5",
      max_tokens: 16000,
      output_config: { effort: "low" },
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      messages: [
        {
          role: "user",
          content: [
            {
              type: "image",
              source: {
                type: "base64",
                media_type: body.mediaType as MediaType,
                data: body.image,
              },
            },
            { type: "text", text: PROMPT },
          ],
        },
      ],
    });
    if (response.stop_reason === "refusal") {
      return NextResponse.json({ error: "Claude kieltäytyi käsittelemästä kuvaa." }, { status: 422 });
    }
    const text = response.content
      .flatMap((b) => (b.type === "text" ? [b.text] : []))
      .join("")
      .trim();
    return NextResponse.json({
      text,
      truncated: response.stop_reason === "max_tokens",
    });
  } catch (err) {
    if (err instanceof Anthropic.AuthenticationError) {
      return NextResponse.json({ error: "Anthropic API -avain ei kelpaa." }, { status: 502 });
    }
    if (err instanceof Anthropic.RateLimitError) {
      return NextResponse.json({ error: "Liikaa pyyntöjä, yritä hetken päästä uudelleen." }, { status: 429 });
    }
    if (err instanceof Anthropic.APIError) {
      return NextResponse.json({ error: `Claude-virhe: ${err.message}` }, { status: 502 });
    }
    throw err;
  }
}
