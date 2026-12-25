type Props = {
  label?: string;
  className?: string;
  aspect?: "square" | "landscape" | "portrait";
};

const aspectClass = {
  square: "aspect-square",
  landscape: "aspect-[4/3]",
  portrait: "aspect-[3/4]",
} as const;

// Quiet stand-in for a missing photo: a faint frame icon and the caption.
export default function PhotoPlaceholder({
  label,
  className = "",
  aspect = "landscape",
}: Props) {
  return (
    <div
      className={`${aspectClass[aspect]} w-full bg-[color:var(--border)]/25 flex items-center justify-center text-[color:var(--muted)] ${className}`}
    >
      <div className="text-center px-3">
        <svg
          viewBox="0 0 24 24"
          className="mx-auto mb-1 h-7 w-7 opacity-40"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          aria-hidden="true"
        >
          <rect x="3" y="4" width="18" height="16" rx="2" />
          <circle cx="9" cy="10" r="1.8" />
          <path d="m4 18 5-5 4 4 3-3 4 4" />
        </svg>
        {label && <div className="text-xs line-clamp-2 opacity-80">{label}</div>}
      </div>
    </div>
  );
}
