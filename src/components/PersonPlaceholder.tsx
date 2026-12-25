// Stand-in for a person without a portrait: initials on a soft colour that is
// stable per name, so the same person always looks the same.
const TONES = [
  ["#e8dcc8", "#6b4a2b"],
  ["#dfe6d6", "#4a5d3a"],
  ["#d9e3e8", "#3d5866"],
  ["#eadbe0", "#6b3f50"],
  ["#e6e0d2", "#5c5030"],
  ["#dcdcec", "#464672"],
] as const;

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  const first = parts[0][0];
  const last = parts.length > 1 ? parts[parts.length - 1][0] : "";
  return (first + last).toUpperCase();
}

function toneOf(name: string) {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return TONES[h % TONES.length];
}

export default function PersonPlaceholder({
  name,
  aspect = "portrait",
  className = "",
}: {
  name: string;
  aspect?: "square" | "portrait";
  className?: string;
}) {
  const [bg, fg] = toneOf(name);
  return (
    <div
      role="img"
      aria-label={name}
      className={`${aspect === "square" ? "aspect-square" : "aspect-[3/4]"} w-full flex items-center justify-center select-none ${className}`}
      style={{ background: bg, color: fg }}
    >
      <span className="text-4xl font-semibold tracking-wide opacity-80">
        {initials(name)}
      </span>
    </div>
  );
}
