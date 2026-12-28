// A photo's display name may be empty; the file name is never shown instead.

type Named = {
  title: string;
  description?: string;
  series?: string;
  page?: number;
};

// "Perhekuntalehti 1925, sivu 3" for a page of a multi-page document.
export const seriesLabel = (p: Pick<Named, "series" | "page">): string =>
  p.series?.trim() ? `${p.series.trim()}${p.page ? `, sivu ${p.page}` : ""}` : "";

// Alt text for screen readers: the name if there is one, else the series page,
// else a short description, else a plain word.
export const photoAlt = (p: Named) =>
  p.title || seriesLabel(p) || p.description?.slice(0, 80) || "Valokuva";

// Label for the admin area, where every photo needs something to click on.
export const adminTitle = (p: Pick<Named, "title" | "series" | "page">) =>
  p.title || seriesLabel(p) || "(nimetön kuva)";
