// Reads what a photo's file name says: who is in it, where, when and about
// what. Used by the bulk upload, where the file name is the only metadata.
//
//   "Anders ja Eva Hirvonen Virsto 1925.jpg"
//     -> people Anders + Eva Hirvonen, place Virsto, year 1925
//
// Known people, places and topics are matched first; whatever looks like a new
// name or place is only *suggested*, so nothing is created by a guess.

export type PersonLite = {
  id: string;
  firstName: string;
  lastName: string;
  fullName: string;
  maidenName?: string;
};
export type PlaceLite = { id: string; name: string };
export type Vocabulary = {
  persons: PersonLite[];
  places: PlaceLite[];
  // Topics already used on other photos.
  tags: string[];
};

export type FilenameInfo = {
  title: string;
  year?: number;
  // A name found in the file name. More than one candidate = namesakes, the
  // user has to choose.
  people: { text: string; candidateIds: string[] }[];
  // Looks like a person who is not in the register yet.
  newPeople: { name: string; likely: boolean }[];
  placeId?: string;
  newPlaceSuggestions: string[];
  tags: string[];
  // The name suggests a document (family sheet, letter, ...), not a snapshot.
  document: boolean;
  // The name suggests a death notice.
  obituary: boolean;
  // A page of a multi-page document ("Perhekuntalehti 1925 s2"): the name
  // without the page marker, and the page number.
  series?: string;
  page?: number;
};

type Word = { raw: string; n: string };

const STOPWORDS = new Set([
  "img", "dsc", "dscn", "scan", "kuva", "image", "photo", "foto",
  "whatsapp", "jpg", "jpeg", "png", "pxl", "screenshot", "copy", "kopio",
]);

export const norm = (s: string): string =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

// Stems of words that mark a document rather than a snapshot.
const DOCUMENT_STEMS = [
  "perhekunta", "kirje", "lehtileike", "asiakirja", "poytakirja",
  "rippikirja", "testamentti", "todistus", "muistiinpano",
];

// Stems of words that mark a death notice.
const OBITUARY_STEMS = ["kuolinilmoitus", "kuolintiedote", "muistokirjoitus"];

// "… s1", "… sivu 2", "… p3" or a bare 1-2 digit number at the end of a
// document's file name.
const PAGE_END = [
  /^(.*?)(?:[\s_.-]+(?:s|p|sivu|page)|sivu|page)[\s_.-]*0*(\d{1,3})$/i,
  /^(.*?)[\s_.-]+0*(\d{1,2})$/,
];

// "Perhekuntalehti" or "Kuolinilmoitus" at the start of a name is not a first name.
const isDocWord = (n: string) =>
  [...DOCUMENT_STEMS, ...OBITUARY_STEMS].some((s) => n.startsWith(s));

const isCapitalized = (w: string) => /^\p{Lu}/u.test(w);
const YEAR = /(?<!\d)(1[6-9]\d{2}|20[0-2]\d)(?!\d)/;
const CAMERA = /^(img|dsc|dscn|pxl|p|scan|image|photo|foto|whatsapp image)[\s_-]*\d[\d\s_-]*$/i;

export function makeFilenameParser(vocab: Vocabulary) {
  // --- people: every spelling a person can appear under -----------------
  const personIdx = new Map<string, Set<string>>();
  const surnames = new Set<string>();
  let maxName = 1;
  const addVariant = (name: string, id: string) => {
    const key = norm(name);
    if (!key) return;
    maxName = Math.max(maxName, key.split(" ").length);
    if (!personIdx.has(key)) personIdx.set(key, new Set());
    personIdx.get(key)!.add(id);
  };
  for (const p of vocab.persons) {
    const first = p.firstName.trim();
    for (const last of [p.lastName, p.maidenName]) {
      if (!last?.trim()) continue;
      surnames.add(norm(last));
      addVariant(`${first} ${last}`, p.id);
      addVariant(`${last} ${first}`, p.id); // "Hirvonen Anders"
    }
    if (!p.lastName?.trim()) addVariant(p.fullName, p.id);
  }

  // --- places: each token may be inflected ("Vahtilassa" for Vahtila) ----
  const places = vocab.places
    .map((p) => ({ id: p.id, tokens: norm(p.name).split(" ").filter(Boolean) }))
    .filter((p) => p.tokens.length);
  const tokenFits = (token: string, word: string) =>
    word === token || (token.length >= 4 && word.startsWith(token));

  const tagIdx = new Map<string, string>();
  for (const t of vocab.tags) {
    const k = norm(t);
    if (k && !k.includes(" ")) tagIdx.set(k, t);
  }

  return function parse(filename: string): FilenameInfo {
    const base = filename.replace(/\.[^./\\]+$/, "");
    const yearMatch = YEAR.exec(base);
    const year = yearMatch ? Number(yearMatch[1]) : undefined;

    // Title: the file name made readable, without the year.
    let title = base.replace(/_/g, " ");
    if (!/\s/.test(title)) title = title.replace(/-/g, " ");
    if (yearMatch) title = title.replace(yearMatch[1], " ");
    title = title.replace(/\s+/g, " ").replace(/^[\s\-–—,;.]+|[\s\-–—,;.]+$/g, "");
    if (CAMERA.test(title)) title = "";
    title = title.charAt(0).toUpperCase() + title.slice(1);

    // Pieces: names are separated by commas, "ja", "&", "+" or digits.
    const text = base.replace(/[_\-–—.]+/g, " ");
    // Digits and brackets start a new *segment*; commas, "ja" and "&" only
    // separate names inside a segment. A first name takes a surname from the
    // same segment only ("Anders ja Eva Hirvonen", not "Häät 1960 Hirvonen").
    const pieces: Word[][] = [];
    const segOf: number[] = [];
    text.split(/\d+|[()[\]]/).forEach((segment, seg) => {
      for (const chunk of segment.split(/[,;&+]|\s(?:ja|and|sekä|och)\s/i)) {
        const words = chunk
          .split(/\s+/)
          .filter(Boolean)
          .map((raw) => ({ raw, n: norm(raw) }))
          .filter((w) => w.n);
        if (words.length) {
          pieces.push(words);
          segOf.push(seg);
        }
      }
    });
    const used = pieces.map((p) => p.map(() => false));

    const people: FilenameInfo["people"] = [];
    const newPeople: FilenameInfo["newPeople"] = [];

    // 1. Known people, longest spelling first.
    pieces.forEach((words, i) => {
      for (let pos = 0; pos < words.length; ) {
        let hit = 0;
        for (let len = Math.min(maxName, words.length - pos); len >= 1 && !hit; len--) {
          if (used[i].slice(pos, pos + len).some(Boolean)) continue;
          const key = words.slice(pos, pos + len).map((w) => w.n).join(" ");
          const ids = personIdx.get(key);
          if (ids) {
            people.push({
              text: words.slice(pos, pos + len).map((w) => w.raw).join(" "),
              candidateIds: [...ids],
            });
            for (let k = pos; k < pos + len; k++) used[i][k] = true;
            hit = len;
          }
        }
        pos += hit || 1;
      }
    });

    // 2. Known places.
    let placeId: string | undefined;
    pieces.forEach((words, i) => {
      for (let pos = 0; pos < words.length; pos++) {
        for (const place of places) {
          const end = pos + place.tokens.length;
          if (end > words.length) continue;
          const fits = place.tokens.every(
            (t, k) => !used[i][pos + k] && tokenFits(t, words[pos + k].n),
          );
          if (fits) {
            placeId ??= place.id;
            for (let k = pos; k < end; k++) used[i][k] = true;
          }
        }
      }
    });

    // 3. Topics that are already in use elsewhere.
    const tags: string[] = [];
    pieces.forEach((words, i) =>
      words.forEach((w, k) => {
        const tag = !used[i][k] ? tagIdx.get(w.n) : undefined;
        if (tag && !tags.includes(tag)) {
          tags.push(tag);
          used[i][k] = true;
        }
      }),
    );

    // 4. "Anders ja Eva Hirvonen": a lone first name takes the surname of the
    // next piece.
    pieces.forEach((words, i) => {
      if (words.length !== 1 || used[i][0]) return;
      const w = words[0];
      if (isDocWord(w.n)) return;
      for (let j = i + 1; j < Math.min(pieces.length, i + 4); j++) {
        if (segOf[j] !== segOf[i]) break;
        // The surname may be followed by other words ("Eva Hirvonen Virsto").
        for (const cand of pieces[j]) {
          const ids = personIdx.get(`${w.n} ${cand.n}`);
          if (ids) {
            people.push({ text: `${w.raw} ${cand.raw}`, candidateIds: [...ids] });
            used[i][0] = true;
            return;
          }
          if (isCapitalized(w.raw) && isCapitalized(cand.raw) && surnames.has(cand.n)) {
            newPeople.push({ name: `${w.raw} ${cand.raw}`, likely: true });
            used[i][0] = true;
            return;
          }
        }
      }
    });

    // 5. What is left: capitalised runs are probably new people, lone
    // capitalised words probably a place.
    const newPlaceSuggestions: string[] = [];
    pieces.forEach((words, i) => {
      let run: Word[] = [];
      const flush = () => {
        if (run.length === 1) {
          if (!newPlaceSuggestions.includes(run[0].raw)) newPlaceSuggestions.push(run[0].raw);
        } else if (run.length >= 2) {
          for (const name of segmentNames(run, surnames)) newPeople.push(name);
        }
        run = [];
      };
      words.forEach((w, k) => {
        if (!used[i][k] && isCapitalized(w.raw) && !STOPWORDS.has(w.n) && !isDocWord(w.n)) run.push(w);
        else flush();
      });
      flush();
    });

    const isDocName =
      DOCUMENT_STEMS.some((s) => norm(base).includes(s)) ||
      OBITUARY_STEMS.some((s) => norm(base).includes(s));
    let series: string | undefined;
    let page: number | undefined;
    if (isDocName) {
      for (const re of PAGE_END) {
        const m = re.exec(base);
        if (!m) continue;
        const name = m[1]
          .replace(/_/g, " ")
          .replace(/\s+/g, " ")
          .replace(/^[\s\-–—,;.]+|[\s\-–—,;.]+$/g, "");
        if (name.length < 3) continue;
        series = name.charAt(0).toUpperCase() + name.slice(1);
        page = Number(m[2]);
        break;
      }
    }

    return {
      title: series ? "" : title,
      series,
      page,
      year,
      people,
      newPeople,
      placeId,
      newPlaceSuggestions: newPlaceSuggestions.slice(0, 3),
      tags,
      document: DOCUMENT_STEMS.some((s) => norm(base).includes(s)),
      obituary: OBITUARY_STEMS.some((s) => norm(base).includes(s)),
    };
  };
}

// A run of capitalised words that matched nothing known: split it into names
// after every known surname; otherwise guess from its length.
function segmentNames(
  run: Word[],
  surnames: Set<string>,
): { name: string; likely: boolean }[] {
  const out: { name: string; likely: boolean }[] = [];
  let cur: Word[] = [];
  for (const w of run) {
    cur.push(w);
    if (surnames.has(w.n) && cur.length >= 2) {
      out.push({ name: cur.map((x) => x.raw).join(" "), likely: true });
      cur = [];
    }
  }
  if (cur.length >= 2) {
    const knownSurnames = cur.some((w) => surnames.has(w.n));
    if (cur.length <= 3) out.push({ name: cur.map((x) => x.raw).join(" "), likely: knownSurnames });
    else if (cur.length === 4) {
      out.push({ name: cur.slice(0, 2).map((x) => x.raw).join(" "), likely: false });
      out.push({ name: cur.slice(2).map((x) => x.raw).join(" "), likely: false });
    }
  }
  return out;
}
