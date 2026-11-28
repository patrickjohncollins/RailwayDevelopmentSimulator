// KB-005 and KB-006: the knowledge base in the side panel. Articles are built as elements from parsed Markdown, never as HTML.
import { Fragment, useEffect, useRef } from 'react';
import type { Block, Inline } from './lib/markdown.ts';
import { LICENCE, sourceUrl, type Article } from './lib/knowledge.ts';

function Text({ c, onOpen }: { c: Inline[]; onOpen(id: string): void }) {
  return <>{c.map((x, i) => {
    if (x.t === 'text') return <Fragment key={i}>{x.v}</Fragment>;
    if (x.t === 'code') return <code key={i}>{x.v}</code>;
    if (x.t === 'b') return <strong key={i}><Text c={x.c} onOpen={onOpen} /></strong>;
    if (x.t === 'i') return <em key={i}><Text c={x.c} onOpen={onOpen} /></em>;
    if (x.kb) return <button key={i} className="kblink" onClick={() => onOpen(x.href)}><Text c={x.c} onOpen={onOpen} /></button>;
    return <a key={i} href={x.href} target="_blank" rel="noopener noreferrer"><Text c={x.c} onOpen={onOpen} /></a>;
  })}</>;
}

function Blocks({ blocks, onOpen }: { blocks: Block[]; onOpen(id: string): void }) {
  return <>{blocks.map((b, i) => {
    if (b.t === 'h') return b.level === 2 ? <h3 key={i}><Text c={b.c} onOpen={onOpen} /></h3> : <h4 key={i}><Text c={b.c} onOpen={onOpen} /></h4>;
    if (b.t === 'p') return <p key={i}><Text c={b.c} onOpen={onOpen} /></p>;
    if (b.t === 'table') return <div key={i} className="scroll"><table>
      <thead><tr>{b.head.map((h, j) => <th key={j}><Text c={h} onOpen={onOpen} /></th>)}</tr></thead>
      <tbody>{b.rows.map((r, j) => <tr key={j}>{r.map((c, k) => <td key={k}><Text c={c} onOpen={onOpen} /></td>)}</tr>)}</tbody></table></div>;
    const items = b.items.map((it, j) => <li key={j}><Text c={it} onOpen={onOpen} /></li>);
    return b.t === 'ul' ? <ul key={i}>{items}</ul> : <ol key={i}>{items}</ol>;
  })}</>;
}

/** KB-006: the article list, or one article, with a way back to the simulator. `id` '' shows the list. */
export function Knowledge({ articles, id, onOpen, onClose }: { articles: Article[]; id: string; onOpen(id: string): void; onClose(): void }) {
  const a = articles.find((x) => x.id === id), top = useRef<HTMLHeadingElement>(null);
  useEffect(() => { top.current?.focus(); top.current?.scrollIntoView({ block: 'start' }); }, [id]);
  return <section className="sec kb" aria-label="Knowledge base">
    <div className="row nowrap kbnav">
      <button onClick={onClose}>← Back to the simulator</button>
      {a && <button onClick={() => onOpen('')}>All articles</button>}
    </div>
    {!a ? <>
      <h2 ref={top} tabIndex={-1}>Knowledge base</h2>
      <p className="small">Short, cited articles on how railways are built and run, and how the simulator models them.</p>
      <ul className="kblist">{articles.map((x) => <li key={x.id}><button className="kblink" onClick={() => onOpen(x.id)}>{x.title}</button><div className="small">{x.summary}</div></li>)}</ul>
    </> : <article>
      <h2 ref={top} tabIndex={-1}>{a.title}</h2>
      <Blocks blocks={a.blocks} onOpen={onOpen} />
      {/* KB-003 */}
      <p className="small kbfoot">Updated {a.updated}. Text licensed <a href={LICENCE.url} target="_blank" rel="noopener noreferrer">{LICENCE.name}</a>.{' '}
        <a href={sourceUrl(a.id)} target="_blank" rel="noopener noreferrer">Edit or suggest a change on GitHub</a>.
        {a.requirements.length > 0 && <> Informs {a.requirements.join(', ')}.</>}</p>
    </article>}
  </section>;
}
