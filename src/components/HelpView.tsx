import Link from "next/link";
import { parseBlocks, parseInline, slug, type Block } from "@/lib/miniMarkdown";

const linkCls = "text-[color:var(--accent)] underline underline-offset-2";

function Inline({ text }: { text: string }) {
  return (
    <>
      {parseInline(text).map((part, i) => {
        if (part.type === "bold") return <strong key={i}>{part.text}</strong>;
        if (part.type === "link") {
          return part.href.startsWith("/") ? (
            <Link key={i} href={part.href} className={linkCls}>
              {part.text}
            </Link>
          ) : (
            <a key={i} href={part.href} target="_blank" rel="noopener noreferrer" className={linkCls}>
              {part.text}
            </a>
          );
        }
        return <span key={i}>{part.text}</span>;
      })}
    </>
  );
}

function Blocks({ blocks }: { blocks: Block[] }) {
  return (
    <>
      {blocks.map((b, i) => {
        switch (b.type) {
          case "h1":
            return (
              <h1 key={i} className="text-4xl font-bold mb-3">
                <Inline text={b.text} />
              </h1>
            );
          case "h2":
            return null; // sections are cards, see below
          case "h3":
            return (
              <h3 key={i} className="text-xl font-bold">
                <Inline text={b.text} />
              </h3>
            );
          case "p":
            return (
              <p key={i}>
                <Inline text={b.text} />
              </p>
            );
          case "ul":
            return (
              <ul key={i} className="list-disc pl-6 space-y-1.5">
                {b.items.map((t, j) => (
                  <li key={j}>
                    <Inline text={t} />
                  </li>
                ))}
              </ul>
            );
          case "ol":
            return (
              <ol key={i} className="list-decimal pl-6 space-y-1.5 marker:font-bold">
                {b.items.map((t, j) => (
                  <li key={j}>
                    <Inline text={t} />
                  </li>
                ))}
              </ol>
            );
        }
      })}
    </>
  );
}

// The help page: text before the first "## " heading is the introduction, each
// "## " heading starts a section card.
export default function HelpView({ source }: { source: string }) {
  const blocks = parseBlocks(source);
  const sections: { title: string; blocks: Block[] }[] = [];
  const intro: Block[] = [];
  for (const b of blocks) {
    if (b.type === "h2") sections.push({ title: b.text, blocks: [] });
    else if (sections.length) sections[sections.length - 1].blocks.push(b);
    else intro.push(b);
  }
  return (
    <div className="text-lg leading-relaxed">
      <div className="space-y-3">
        <Blocks blocks={intro} />
      </div>
      {sections.map((s, i) => (
        <section
          key={i}
          id={slug(s.title)}
          className="scroll-mt-6 mt-8 rounded-md border border-[color:var(--border)] bg-[color:var(--card)] p-5 md:p-6"
        >
          <h2 className="text-2xl font-bold mb-3">
            <Inline text={s.title} />
          </h2>
          <div className="space-y-3">
            <Blocks blocks={s.blocks} />
          </div>
        </section>
      ))}
    </div>
  );
}
