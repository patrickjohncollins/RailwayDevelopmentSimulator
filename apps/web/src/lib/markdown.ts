// KB-005: a small Markdown subset parsed into a tree of plain data. The app builds elements from it, never an HTML string,
// so text from articles can never become markup (constitution principle 10). DOM-free so tests can import it.

export type Inline =
  | { t: 'text'; v: string }
  | { t: 'b'; c: Inline[] }
  | { t: 'i'; c: Inline[] }
  | { t: 'code'; v: string }
  | { t: 'a'; href: string; kb: boolean; c: Inline[] };

export type Block =
  | { t: 'h'; level: 2 | 3; c: Inline[] }
  | { t: 'p'; c: Inline[] }
  | { t: 'ul' | 'ol'; items: Inline[][] }
  | { t: 'table'; head: Inline[][]; rows: Inline[][][] };

export const ARTICLE_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** KB-005: a link target the app may open: an https address, or kb:<id> for another article. Anything else is null. */
export function linkTarget(href: string): { href: string; kb: boolean } | null {
  if (href.startsWith('kb:')) return ARTICLE_ID.test(href.slice(3)) ? { href: href.slice(3), kb: true } : null;
  return /^https:\/\/[^\s"'<>]+$/i.test(href) ? { href, kb: false } : null;
}

/** KB-005: inline Markdown: `code`, **bold**, *italic* and [text](link). Unmatched markers stay as text. */
export function parseInline(s: string): Inline[] {
  const out: Inline[] = [];
  let buf = '', i = 0;
  const flush = () => { if (buf) { out.push({ t: 'text', v: buf }); buf = ''; } };
  while (i < s.length) {
    const rest = s.slice(i);
    let m: RegExpExecArray | null;
    if ((m = /^`([^`]+)`/.exec(rest))) { flush(); out.push({ t: 'code', v: m[1] }); i += m[0].length; continue; }
    if ((m = /^\*\*(.+?)\*\*/.exec(rest))) { flush(); out.push({ t: 'b', c: parseInline(m[1]) }); i += m[0].length; continue; }
    if ((m = /^\*([^*\s](?:[^*]*[^*\s])?)\*/.exec(rest))) { flush(); out.push({ t: 'i', c: parseInline(m[1]) }); i += m[0].length; continue; }
    if ((m = /^\[([^\]]+)\]\(([^)\s]*)\)/.exec(rest))) {
      flush();
      const target = linkTarget(m[2]), c = parseInline(m[1]);
      if (target) out.push({ t: 'a', ...target, c }); else out.push(...c);
      i += m[0].length; continue;
    }
    buf += s[i]; i++;
  }
  flush();
  return out;
}

const cells = (line: string) => line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => parseInline(c.trim()));
const isRule = (line: string) => /^\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?\s*$/.test(line.trim());

/** Splits `---` front matter from the body. Returns empty fields when there is none. */
export function splitFrontMatter(raw: string): { fields: Record<string, string>; body: string; ok: boolean } {
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(raw);
  if (!m) return { fields: {}, body: raw, ok: false };
  const fields: Record<string, string> = {};
  for (const line of m[1].split(/\r?\n/)) {
    const k = /^([a-z]+):\s*(.*)$/.exec(line);
    if (k) fields[k[1]] = k[2].trim();
  }
  return { fields, body: raw.slice(m[0].length), ok: true };
}

/** KB-005: block Markdown: ## and ### headings, paragraphs, - and 1. lists, and pipe tables. Everything else is paragraph text. */
export function parseMarkdown(body: string): Block[] {
  const lines = body.split(/\r?\n/), out: Block[] = [];
  let para: string[] = [];
  const endPara = () => { if (para.length) { out.push({ t: 'p', c: parseInline(para.join(' ')) }); para = []; } };
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i], trim = line.trim();
    if (!trim) { endPara(); continue; }
    const h = /^(#{2,3}) (.+)$/.exec(trim);
    if (h) { endPara(); out.push({ t: 'h', level: h[1].length as 2 | 3, c: parseInline(h[2]) }); continue; }
    if (trim.startsWith('|') && i + 1 < lines.length && isRule(lines[i + 1])) {
      endPara();
      const head = cells(trim), rows: Inline[][][] = [];
      i += 2;
      while (i < lines.length && lines[i].trim().startsWith('|')) rows.push(cells(lines[i++]));
      i--;
      out.push({ t: 'table', head, rows });
      continue;
    }
    const li = /^(-|\d+\.) (.+)$/.exec(trim);
    if (li && !line.startsWith('    ')) {
      endPara();
      const kind = li[1] === '-' ? 'ul' : 'ol', items: Inline[][] = [];
      while (i < lines.length) {
        const m = /^(-|\d+\.) (.+)$/.exec(lines[i].trim());
        if (!m || (m[1] === '-') !== (kind === 'ul')) break;
        items.push(parseInline(m[2])); i++;
      }
      i--;
      out.push({ t: kind, items });
      continue;
    }
    para.push(trim);
  }
  endPara();
  return out;
}

/** The plain text of inline content, for tests and labels. */
export const plain = (c: Inline[]): string => c.map((x) => (x.t === 'text' || x.t === 'code' ? x.v : plain(x.c))).join('');
