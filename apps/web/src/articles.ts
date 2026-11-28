// KB-006: the knowledge base, bundled at build time from knowledge/*.md, so reading it makes no network request.
import { parseArticle, sortArticles } from './lib/knowledge.ts';

const files = import.meta.glob('../../../knowledge/*.md', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

export const ARTICLES = sortArticles(Object.entries(files)
  .map(([path, raw]) => [path.split('/').pop()!.replace(/\.md$/, ''), raw] as const)
  .filter(([id]) => id !== 'README')
  .map(([id, raw]) => parseArticle(id, raw)));
