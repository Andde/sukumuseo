// A tiny markdown dialect for the help page (never HTML): "# " / "## " / "### "
// headings, paragraphs separated by blank lines, "- " bullet lists, "1. "
// numbered lists, **bold** and [text](link) inline.
export type Block =
  | { type: "h1" | "h2" | "h3" | "p"; text: string }
  | { type: "ul" | "ol"; items: string[] };

export function parseBlocks(source: string): Block[] {
  const blocks: Block[] = [];
  let para: string[] = [];
  let list: { type: "ul" | "ol"; items: string[] } | null = null;
  const flush = () => {
    if (para.length) blocks.push({ type: "p", text: para.join(" ") });
    para = [];
    if (list) blocks.push(list);
    list = null;
  };
  for (const raw of source.replace(/\r\n/g, "\n").split("\n")) {
    const line = raw.trim();
    const heading = /^(#{1,3})\s+(.*\S)$/.exec(line);
    const bullet = /^[-*]\s+(.*\S)$/.exec(line);
    const numbered = /^\d+[.)]\s+(.*\S)$/.exec(line);
    if (!line) {
      flush();
    } else if (heading) {
      flush();
      blocks.push({ type: (`h${heading[1].length}`) as "h1" | "h2" | "h3", text: heading[2] });
    } else if (bullet || numbered) {
      const type = bullet ? "ul" : "ol";
      if (para.length || (list && list.type !== type)) flush();
      list = list ?? { type, items: [] };
      list.items.push((bullet ?? numbered)![1]);
    } else {
      if (list) flush();
      para.push(line);
    }
  }
  flush();
  return blocks;
}

export type Inline =
  | { type: "text"; text: string }
  | { type: "bold"; text: string }
  | { type: "link"; text: string; href: string };

// Only links to this site or to http(s)/mailto addresses are links.
export const isSafeHref = (href: string): boolean => /^(\/(?!\/)|https?:\/\/|mailto:)/i.test(href);

export function parseInline(text: string): Inline[] {
  const out: Inline[] = [];
  const re = /\*\*([^*]+)\*\*|\[([^\]]+)\]\(([^)\s]+)\)/g;
  let last = 0;
  for (let m = re.exec(text); m; m = re.exec(text)) {
    if (m.index > last) out.push({ type: "text", text: text.slice(last, m.index) });
    if (m[1] !== undefined) out.push({ type: "bold", text: m[1] });
    else if (isSafeHref(m[3])) out.push({ type: "link", text: m[2], href: m[3] });
    else out.push({ type: "text", text: m[2] });
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push({ type: "text", text: text.slice(last) });
  return out;
}

export const slug = (text: string): string =>
  text.toLowerCase().replace(/[^a-z0-9äöå]+/g, "-").replace(/^-|-$/g, "");
