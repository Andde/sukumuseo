import Anthropic from "@anthropic-ai/sdk";
import { NextRequest, NextResponse } from "next/server";
import { finalizeSheet } from "@/lib/familyImport";
import { readPersons } from "@/lib/storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

const MAX_BYTES = 4 * 1024 * 1024; // Vercel request bodies are capped at 4.5 MB
const MEDIA_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
type MediaType = (typeof MEDIA_TYPES)[number];

const PROMPT = `Kuvassa on sukututkimuksen perhekuntalehti (suomeksi tai ruotsiksi): yläosassa isä vasemmalla ja äiti oikealla syntymä- ja kuolinaikoineen, alla numeroidut lapset.

Lue lehti ja palauta tulos kutsumalla työkalua report_family_sheet (älä vastaa pelkällä tekstillä). Säännöt:
- Isä ja äiti ovat aina lehden ylärivillä (isä vasemmalla, äiti oikealla): palauta molemmat kenttiin father ja mother, vaikka toisesta olisi vain nimi.
- Lehden rakenne: lapsirivillä on nimi, sen jälkeen syntymäaika. "vih." tarkoittaa vihittyä; sen jälkeinen nimi on puoliso ja nimen perässä oleva päivä tai vuosi on puolison syntymäaika (palauta se spouse.birthDate). Toinen vuosiluku tai päivä syntymäajan alla omalla rivillään on kuolinaika (deathDate). Muut rivin merkinnät (esim. "Liperiin", "Kaaville n. 1837", "(Liperiin 25.09.1842)") ovat huomautuksia: kopioi ne sellaisinaan kentään note.
- Kirjoita päivämäärät täsmälleen kuten ne on lehdessä (esim. "05.06.1780", "1803/04", "12.09.1828/9"). Älä tulkitse, korjaa tai täydennä niitä. Jos päivän vieressä on sulkeissa toinen vuosi, esim. "(1779) 05.06.1780", ota pääpäivä ja kirjoita sulkeissa oleva vuosi kenttään note ("kirjassa myös 1779").
- Sukunimet isoilla kirjaimilla (HIRVONEN) kirjoitetaan normaalisti isolla alkukirjaimella. Lapsilla ei ole omaa sukunimeä lehdessä: jätä lastName tyhjäksi.
- sex: "m" tai "f" nimestä päätellen (esim. Johan, Henrik, Anders = m; Carin, Stina, Anna = f), muuten tyhjä.
- residence: asuinpaikka- ja ammattitiedot lehden alaosasta (esim. "Kajoo no. 12, mäkitupalainen, Hali, itsellinen"). sources: lähdeviitteet (LK/RK-sivut, muuttotodistukset) sellaisinaan.
- Sivun takapuolelta läpikuultava haalea teksti ja kuvan reunojen muut paperit EIVÄT kuulu lehteen: ohita ne kokonaan.
- Älä keksi mitään. Jos kohta on epäselvä tai lukukelvoton, jätä kenttä tyhjäksi tai merkitse epävarmuus kentään uncertain (lyhyt suomenkielinen selitys). Yleiset huomiot (esim. koko lehden luettavuus) kirjoitetaan warnings-listaan.`;

const PERSON_PROPS = {
  firstName: { type: "string" },
  lastName: { type: "string" },
  sex: { type: "string", enum: ["m", "f", ""] },
  birthDate: { type: "string" },
  deathDate: { type: "string" },
  note: { type: "string" },
  uncertain: { type: "string" },
} as const;

const TOOL: Anthropic.Tool = {
  name: "report_family_sheet",
  description: "Palauttaa perhekuntalehdestä luetut henkilöt rakenteisena.",
  input_schema: {
    type: "object",
    properties: {
      father: { type: "object", properties: PERSON_PROPS },
      mother: { type: "object", properties: PERSON_PROPS },
      children: {
        type: "array",
        items: {
          type: "object",
          properties: {
            ...PERSON_PROPS,
            spouse: { type: "object", properties: PERSON_PROPS },
          },
        },
      },
      residence: { type: "string" },
      sources: { type: "string" },
      warnings: { type: "array", items: { type: "string" } },
    },
    required: ["father", "mother", "children"],
  },
};

// Reads one family sheet photo (multipart `file`, JPEG/PNG/WebP, max 4 MB) with
// Claude and returns editable rows, with likely matches to existing persons.
// Nothing is saved here. Needs ANTHROPIC_API_KEY; behind the site access gate.
export async function POST(req: NextRequest) {
  if (!process.env.ANTHROPIC_API_KEY) {
    return NextResponse.json(
      { error: "Claude-tunnistus ei ole käytössä (ANTHROPIC_API_KEY puuttuu)." },
      { status: 503 },
    );
  }
  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File) || !MEDIA_TYPES.includes(file.type as MediaType)) {
    return NextResponse.json({ error: "Kuva puuttuu tai sen tyyppi ei kelpaa." }, { status: 400 });
  }
  if (file.size > MAX_BYTES) {
    return NextResponse.json({ error: "Kuva on liian suuri." }, { status: 400 });
  }

  const client = new Anthropic();
  try {
    const response = await client.messages.create({
      model: "claude-opus-5-5",
      max_tokens: 8000,
      tools: [TOOL],
      messages: [
        {
          role: "user",
          content: [
            {
              type: "image",
              source: {
                type: "base64",
                media_type: file.type as MediaType,
                data: Buffer.from(await file.arrayBuffer()).toString("base64"),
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
    // tool_choice can't be forced on this model, so fall back to JSON in text
    // if it answered in prose instead of calling the tool.
    const block = response.content.find((b) => b.type === "tool_use");
    const raw =
      block && block.type === "tool_use"
        ? block.input
        : jsonFromText(
            response.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join(""),
          );
    if (!raw) {
      return NextResponse.json({ error: "Lehteä ei voitu lukea." }, { status: 502 });
    }
    console.log("family sheet keys", Object.keys(raw as object));
    const sheet = finalizeSheet(raw, await readPersons());
    for (const role of ["father", "mother"] as const) {
      if (!sheet.persons.some((p) => p.role === role)) {
        sheet.warnings.push(
          `${role === "father" ? "Isää" : "Äitiä"} ei luettu lehdestä. Lisää hänet käsin ennen tallennusta, jotta lapset linkittyvät vanhempiin.`,
        );
      }
    }
    if (sheet.persons.length === 0) {
      return NextResponse.json(
        { error: "Kuvasta ei löytynyt henkilöitä. Onko se perhekuntalehti?" },
        { status: 422 },
      );
    }
    if (response.stop_reason === "max_tokens") {
      sheet.warnings.push("Luku katkesi, joten osa lapsista voi puuttua.");
    }
    return NextResponse.json(sheet);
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
    console.error("family sheet parse failed", err);
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

// Pulls the first {...} block out of a text answer (code fences allowed).
function jsonFromText(text: string): unknown {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start === -1 || end <= start) return undefined;
  try {
    return JSON.parse(text.slice(start, end + 1));
  } catch {
    return undefined;
  }
}
