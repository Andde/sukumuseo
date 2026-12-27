// A photo's display name may be empty; the file name is never shown instead.

// Alt text for screen readers: the name if there is one, else a short
// description, else a plain word.
export const photoAlt = (p: { title: string; description?: string }) =>
  p.title || p.description?.slice(0, 80) || "Valokuva";

// Label for the admin area, where every photo needs something to click on.
export const adminTitle = (p: { title: string }) => p.title || "(nimetön kuva)";
