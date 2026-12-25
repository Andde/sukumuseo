// Cover/hero photo: cropped to fill its frame. `aspect` is a Tailwind
// aspect-ratio class, e.g. "aspect-[16/9]".
export default function CoverImage({
  src,
  alt = "",
  aspect = "aspect-[16/9]",
  className = "",
}: {
  src: string;
  alt?: string;
  aspect?: string;
  className?: string;
}) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      loading="lazy"
      className={`${aspect} w-full object-cover ${className}`}
    />
  );
}
