import type { Person } from "@/lib/types";

// "Today in the family": birthdays and death anniversaries of the next days.
// Only dates that include a day and month count (not a bare year).

export type Anniversary = {
  person: Person;
  kind: "birth" | "death";
  year: number;
  daysAhead: number; // 0 = today
  day: number;
  month: number;
  years: number; // years since the event, on that day
  round: boolean; // a milestone year (25, 50, 75, 100, ...)
};

// "14.5.1902", "14.5.1902", "1902-05-14" -> {day, month, year}
export function parseFullDate(
  s?: string,
): { day: number; month: number; year: number } | undefined {
  if (!s) return undefined;
  let m = /^\s*(\d{1,2})\.(\d{1,2})\.(\d{4})\s*$/.exec(s);
  if (m) return { day: +m[1], month: +m[2], year: +m[3] };
  m = /^\s*(\d{4})-(\d{1,2})-(\d{1,2})\s*$/.exec(s);
  if (m) return { day: +m[3], month: +m[2], year: +m[1] };
  return undefined;
}

// Today's date in Finland, whatever the server's time zone.
export function todayInFinland(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Helsinki",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const get = (t: string) => Number(parts.find((p) => p.type === t)!.value);
  return { year: get("year"), month: get("month"), day: get("day") };
}

const dayNumber = (y: number, m: number, d: number) =>
  Math.floor(Date.UTC(y, m - 1, d) / 86_400_000);

export function upcomingAnniversaries(
  persons: Person[],
  withinDays = 14,
  now = new Date(),
): Anniversary[] {
  const today = todayInFinland(now);
  const todayN = dayNumber(today.year, today.month, today.day);
  const out: Anniversary[] = [];
  for (const person of persons) {
    for (const [kind, raw] of [
      ["birth", person.birthDate],
      ["death", person.deathDate],
    ] as const) {
      const d = parseFullDate(raw);
      if (!d) continue;
      for (const year of [today.year, today.year + 1]) {
        // 29 Feb falls back to 28 Feb in other years.
        const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
        const day = d.month === 2 && d.day === 29 && !leap ? 28 : d.day;
        const ahead = dayNumber(year, d.month, day) - todayN;
        if (ahead < 0 || ahead > withinDays) continue;
        const years = year - d.year;
        out.push({
          person,
          kind,
          year: d.year,
          daysAhead: ahead,
          day,
          month: d.month,
          years,
          round: years > 0 && years % 25 === 0,
        });
        break;
      }
    }
  }
  return out.sort(
    (a, b) =>
      a.daysAhead - b.daysAhead ||
      Number(b.round) - Number(a.round) ||
      a.person.fullName.localeCompare(b.person.fullName, "fi"),
  );
}
