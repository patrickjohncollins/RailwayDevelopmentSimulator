// KB-001 to KB-004 and KB-007: knowledge base articles, their checks, and which article explains what. DOM-free so tests can import it.
import { ARTICLE_ID, parseMarkdown, splitFrontMatter, type Block } from './markdown.ts';

export type KbMode = 'hsr' | 'reg' | 'tram' | 'brt' | 'bus' | 'cable';
export interface Article {
  id: string; title: string; summary: string; modes: KbMode[]; requirements: string[]; updated: string; blocks: Block[];
}

/** KB-001: maximum size of an article file, bytes. Placeholder. */
export const MAX_BYTES = 40_000;
/** KB-003 */
export const LICENCE = { name: 'CC BY-SA 4.0', url: 'https://creativecommons.org/licenses/by-sa/4.0/' };
export const sourceUrl = (id: string) => `https://github.com/patrickjohncollins/RailwayDevelopmentSimulator/blob/main/knowledge/${id}.md`;

const list = (s = '') => s.split(',').map((x) => x.trim()).filter(Boolean);

/** KB-001: an article from its file id and text. */
export function parseArticle(id: string, raw: string): Article {
  const { fields: f, body } = splitFrontMatter(raw);
  return {
    id, title: f.title ?? id, summary: f.summary ?? '', modes: list(f.modes) as KbMode[], requirements: list(f.requirements),
    updated: f.updated ?? '', blocks: parseMarkdown(body),
  };
}

/** KB-001, KB-002, KB-004: the problems with one article file, in plain words. `known` holds every requirement ID in the specs. */
export function checkArticle(id: string, raw: string, known: Set<string>): string[] {
  const out: string[] = [], fm = splitFrontMatter(raw), f = fm.fields;
  if (!ARTICLE_ID.test(id)) out.push(`id "${id}" must use lower-case letters, digits and hyphens`);
  if (!fm.ok) out.push('no front matter between --- lines');
  for (const k of ['title', 'summary', 'modes', 'requirements', 'updated']) if (!(k in f)) out.push(`front matter has no ${k}`);
  if (f.title === '' || f.summary === '') out.push('title and summary must not be empty');
  if (f.updated !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(f.updated)) out.push(`updated "${f.updated}" is not YYYY-MM-DD`);
  for (const m of list(f.modes)) if (!['hsr', 'reg', 'tram', 'brt', 'bus', 'cable'].includes(m)) out.push(`unknown mode ${m}`);
  for (const r of list(f.requirements)) if (!known.has(r)) out.push(`requirement ${r} is not in any spec`);
  if (new TextEncoder().encode(raw).length > MAX_BYTES) out.push(`larger than ${MAX_BYTES} bytes`);
  const src = /\n## Sources\s*\n([\s\S]*)$/.exec(fm.body);
  if (!src) out.push('no ## Sources section at the end');
  else {
    if (/\n## /.test(src[1])) out.push('## Sources must be the last section');
    const links = src[1].match(/\]\(https:\/\/[^)\s]+\)/g) ?? [];
    if (links.length < 2) out.push(`Sources lists ${links.length} https link(s), at least 2 needed`);
  }
  return out;
}

/** KB-006: articles in a stable order, by title. */
export const sortArticles = (a: Article[]) => [...a].sort((x, y) => x.title.localeCompare(y.title));

/** KB-007: the article for a mode: one that covers only that mode, or else the first that covers it. */
export function articleForMode(articles: Article[], mode: string): Article | undefined {
  const s = sortArticles(articles), m = mode as KbMode; // SIM-040: `bus` has no article and finds none
  return s.find((a) => a.modes.length === 1 && a.modes[0] === m) ?? s.find((a) => a.modes.includes(m));
}

/** KB-007: the article that explains a UI-003 limit warning. */
export function articleForWarning(articles: Article[], text: string, mode: string): Article | undefined {
  if (/grade|steep|tunnel/i.test(text)) return articles.find((a) => a.id === 'mountain-railways') ?? articleForMode(articles, mode);
  return articleForMode(articles, mode);
}

/** KB-007: the article on operating cost and farebox recovery: the first that informs SIM-015. */
export const articleForFarebox = (articles: Article[]) => sortArticles(articles).find((a) => a.requirements.includes('SIM-015'));
