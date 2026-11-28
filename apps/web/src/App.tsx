// The web app (spec 005): map on the left, a legend-style panel on the right.
import { Fragment, useCallback, useEffect, useMemo, useState } from 'react';
import { MODES, analyzeLine, passes, network, skey, type NetworkResult, grade, encodeProposal, decodeProposal, sanitizeProposal, type Line, type ModeId, type Proposal, type Station } from '@rds/engine';
import { MapView, type HoverInfo } from './MapView.tsx';
import { toRegion, type LoadedRegion, type RegionFile } from './lib/region.ts';
import { SCENARIOS, townsConnected } from './lib/scenarios.ts';
import { SAMPLE_NAMES, sampleProposal } from './lib/samples.ts';
import { proposalFromHash, proposalHash } from './lib/share.ts';
import { start, push, undo, redo, type History } from './lib/history.ts';
import { asset, RAIL_COLORS, SPIKE_COLORS } from './mapStyle.ts';
import { removeLastStation } from './lib/bends.ts';
import { TOOLS, lineWarnings, toolForKey, type Tool } from './lib/preview.ts';
import { lineComments, stationCard } from './lib/cards.ts';
import { setStop, timeDistance } from './lib/service.ts';
import { decodeElevationFile, lineProfile } from './lib/terrain.ts';
import { Profile } from './Profile.tsx';
import { change, projectLine, readServices, EMPTY_SERVICES, STATUS_LABEL, type ServicesFile } from './lib/services.ts';
import { Knowledge } from './Knowledge.tsx';
import { ARTICLES } from './articles.ts';
import { articleForFarebox, articleForMode, articleForWarning } from './lib/knowledge.ts';

const PALETTE: Record<ModeId, string[]> = { hsr: ['#d0103a', '#a3123f', '#e2543a'], reg: ['#1f5fbf', '#0f7fa3', '#4b4fc4'], tram: ['#178a5c', '#5c8a17', '#0f8a85'] };
const fmt = (n: number) => Math.round(n).toLocaleString('en-US');
const money = (m: number) => (m >= 1000 ? '$' + (m / 1000).toFixed(m >= 10000 ? 0 : 1) + 'B' : '$' + Math.round(m) + 'M');
const STORE = 'rds-web-proposals';
const readStore = (): Proposal[] => { try { return JSON.parse(localStorage.getItem(STORE) || '[]'); } catch { return []; } };
const writeStore = (a: Proposal[]) => { try { localStorage.setItem(STORE, JSON.stringify(a)); return true; } catch { return false; } };
/** DATA-006: zlib inflate in the browser. */
async function inflate(b: Uint8Array): Promise<Uint8Array> {
  const s = new Blob([b as BlobPart]).stream().pipeThrough(new DecompressionStream('deflate'));
  return new Uint8Array(await new Response(s).arrayBuffer());
}
const blank = (scen = 'sandbox'): Proposal => ({ name: 'My proposal', author: '', scen, lines: [], comments: [] });

export function App() {
  const [region, setRegion] = useState<LoadedRegion | null>(null);
  const [rawServices, setRawServices] = useState<unknown>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    // SVC-006: optional; without it the app runs with no existing services or projects.
    fetch(asset('data/services-colorado.json')).then((r) => (r.ok ? r.json() : null)).then(setRawServices).catch(() => {});
    fetch(asset('data/region-colorado.json'))
      .then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json() as Promise<RegionFile>; })
      .then((f) => setRegion(toRegion(f)))
      .catch((e) => setError(`The Colorado data could not be loaded (${e.message}). Run "npm run data" to download it.`));
  }, []);
  // DATA-006, WEB-018: the elevation grid and terrain tiles are optional; without them the app keeps the terrain index.
  const [elevation, setElevation] = useState<LoadedRegion['elevation']>(undefined);
  const [hasTerrain, setHasTerrain] = useState(false);
  useEffect(() => {
    fetch(asset('data/elevation-colorado.dem'))
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((b) => decodeElevationFile(new Uint8Array(b), inflate))
      .then(setElevation)
      .catch((e) => console.info('No elevation grid, using the terrain index:', e.message));
    fetch(asset('data/terrain.pmtiles'), { headers: { Range: 'bytes=0-6' } })
      .then((r) => (r.ok ? r.arrayBuffer() : null))
      .then((b) => setHasTerrain(!!b && new TextDecoder().decode(b).startsWith('PMTiles')))
      .catch(() => setHasTerrain(false));
  }, []);
  const full = useMemo(() => (region && elevation ? { ...region, elevation } : region), [region, elevation]);
  // SVC-017: stations come by id and take their names and positions from the region file.
  const services = useMemo<ServicesFile>(() => (region ? readServices(rawServices, region) : EMPTY_SERVICES), [rawServices, region]);
  if (error) return <div className="loading" role="alert">{error}</div>;
  if (!full) return <div className="loading">Loading Colorado…</div>;
  return <Simulator region={full} hasTerrain={hasTerrain} services={services} />;
}

function Simulator({ region, hasTerrain, services }: { region: LoadedRegion; hasTerrain: boolean; services: ServicesFile }) {
  const [terrain3d, setTerrain3d] = useState(false);
  const [hist, setHist] = useState<History<Proposal>>(() => start(proposalFromHash(location.hash, region) ?? sampleProposal(0, region)));
  const proposal = hist.present;
  const [sel, setSel] = useState(proposal.lines.length ? 0 : -1);
  const [drawing, setDrawing] = useState(-1);
  const [tool, setTool] = useState<Tool>('select'); // UI-001
  type Card = { kind: 'station'; key: string } | { kind: 'line'; li: number } | { kind: 'service'; li: number } | null;
  const [card, setCard] = useState<Card>(null); // UI-004, UI-005: one card at a time
  const [ski, setSki] = useState(true);
  const [seasons, setSeasons] = useState(true); // WEB-022
  const [spikes, setSpikes] = useState(false);
  const [spikeTop, setSpikeTop] = useState<{ n: string; pop: number } | null>(null);
  const [existingOn, setExistingOn] = useState(true); // SVC-010: on by default
  const [plannedOn, setPlannedOn] = useState(true); // SVC-016: on by default
  const [hover, setHover] = useState<HoverInfo | null>(null);
  const [msg, setMsg] = useState('');
  const [fitKey, setFitKey] = useState(0);
  const [saved, setSaved] = useState(readStore);
  const [importText, setImportText] = useState<string | null>(null);
  const [kb, setKb] = useState<string | null>(null); // KB-006: null shows the simulator, '' the article list, else an article id
  const fareboxArticle = articleForFarebox(ARTICLES);

  const edit = useCallback((f: (p: Proposal) => Proposal) => setHist((h) => push(h, f(structuredClone(h.present)))), []);
  const load = (p: Proposal) => { setHist(start(p)); setSel(p.lines.length ? 0 : -1); setDrawing(-1); };

  const live = useMemo(() => proposal.lines.filter((l) => l.st.length > 1), [proposal]);
  // SVC-008, SVC-009: today's services run underneath the proposal; headline figures are the change they make.
  const existing = useMemo(() => (existingOn ? services.lines : []), [existingOn, services]);
  const B = useMemo(() => (existing.length ? network(existing, { ski, seasons }, region) : null), [existing, ski, seasons, region]);
  const R = useMemo(() => network([...existing, ...live], { ski, seasons }, region), [existing, live, ski, seasons, region]);
  const C = change(R, B), off = existing.length;
  const adopt = (pi: number) => {
    const pr = services.projects[pi], n = proposal.lines.filter((l) => l.mode === pr.mode).length;
    edit((p) => { p.lines.push(projectLine(pr, PALETTE[pr.mode][n % 3])); return p; });
    setSel(proposal.lines.length); setMsg(`Added “${pr.name}” to your proposal. It is costed like any new line.`);
  };
  const scen = SCENARIOS.find((s) => s.id === proposal.scen) ?? SCENARIOS[0];

  const finish = useCallback(() => {
    setDrawing((d) => {
      if (d >= 0) edit((p) => { if (p.lines[d] && p.lines[d].st.length < 2) { p.lines.splice(d, 1); setSel(-1); } return p; });
      return -1;
    });
    setHover(null);
  }, [edit]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (/INPUT|TEXTAREA|SELECT/.test((e.target as HTMLElement).tagName)) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); setHist((h) => (e.shiftKey ? redo(h) : undo(h))); return; }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'Escape' && card && drawing < 0) { setCard(null); return; } // UI-004: Escape closes the card first
      if (e.key === 'Escape') { finish(); setTool('select'); return; } // UI-001: Escape returns to Select
      const t = toolForKey(e.key);
      if (t) { e.preventDefault(); pickTool(t); return; }
      if (drawing < 0) return;
      if (e.key === 'Enter') finish();
      if (e.key === 'Backspace') { e.preventDefault(); edit((p) => { p.lines[drawing].st.pop(); return p; }); }
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  });

  /** UI-001: choosing a tool ends the line being drawn, unless it is the same line tool. */
  const pickTool = (t: Tool) => {
    if (drawing >= 0 && proposal.lines[drawing]?.mode !== t) finish();
    setTool(t);
  };
  /** UI-001: a click with a line tool starts a new line of that mode at s. */
  const startLine = (s: Station) => {
    if (tool !== 'hsr' && tool !== 'reg' && tool !== 'tram') return;
    const mode: ModeId = tool, n = proposal.lines.filter((l) => l.mode === mode).length;
    edit((p) => { p.lines.push({ name: `${MODES[mode].n} line ${n + 1}`, mode, hw: MODES[mode].hw, hours: 18, color: PALETTE[mode][n % 3], st: [s] }); return p; });
    setSel(proposal.lines.length); setDrawing(proposal.lines.length);
  };

  const goals = scen.goals.map((g) => {
    if ('link' in g) return { ok: townsConnected(live, region, g.link[0], g.link[1]), text: `Connect ${g.link[0]} to ${g.link[1]}` };
    if ('riders' in g) return { ok: C.total >= g.riders, text: `At least ${fmt(g.riders)} riders a day` };
    return { ok: live.some((l) => l.mode === 'tram'), text: 'Build at least one tram line' };
  });
  if (scen.goals.length) goals.push({ ok: C.capex <= scen.budget, text: `Stay within ${money(scen.budget)}` });
  const pct = C.capex / scen.budget;
  const stationNames = [...new Set(proposal.lines.flatMap((l) => l.st.map((s) => s.name)))];

  const share = async () => {
    const url = location.href.split('#')[0] + proposalHash(proposal);
    history.replaceState(null, '', proposalHash(proposal));
    try { await navigator.clipboard.writeText(url); setMsg('Link copied. Anyone who opens it sees this proposal.'); }
    catch { setImportText(encodeProposal(proposal)); setMsg('Copy the share code from the box below.'); }
  };

  return (
    <div className="app">
      <div className="mapwrap">
        <MapView region={region} proposal={proposal} sel={sel} drawing={drawing} fitKey={fitKey} spikes={spikes} onSpikeScale={setSpikeTop} hasTerrain={hasTerrain} terrain3d={terrain3d} tool={tool} onStartLine={startLine} onCard={setCard}
          existing={existing} feeds={services.feeds} projects={services.projects} planned={plannedOn} onAdoptProject={adopt}
          onAddStation={(s) => edit((p) => { p.lines[drawing].st.push(s); return p; })}
          onFinish={finish} onSelect={setSel} onHover={setHover}
          onEditLine={(li, line) => edit((p) => { p.lines[li] = line; return p; })} />
        {hover && <div className={'tip' + (hover.html.warn ? ' warn' : '')} style={{ left: hover.x + 14, top: hover.y + 14 }}><b>{hover.html.title}</b>{hover.html.lines.map((l, i) => <div key={i} className={l.startsWith('⚠') ? 'w' : undefined}>{l}</div>)}</div>}
        <Toolbar tool={tool} onPick={pickTool} />
        {card?.kind === 'station' && <StationCardView k={card.key} proposal={proposal} R={R} region={region} onClose={() => setCard(null)} onLine={(li) => { setSel(li); setCard({ kind: 'line', li }); }} />}
        {card?.kind === 'line' && proposal.lines[card.li] && <LineCardView line={proposal.lines[card.li]} proposal={proposal} region={region}
          riders={live.indexOf(proposal.lines[card.li]) >= 0 ? R.lineRiders[off + live.indexOf(proposal.lines[card.li])] : 0} onClose={() => setCard(null)}
          onStation={(k) => setCard({ kind: 'station', key: k })} onService={() => setCard({ kind: 'service', li: (card as { li: number }).li })} />}
        {card?.kind === 'service' && proposal.lines[card.li] && <ServiceWindow line={proposal.lines[card.li]} region={region} onClose={() => setCard(null)}
          onChange={(f) => edit((p) => { p.lines[card.li] = f(p.lines[card.li]); return p; })} />}
        {hasTerrain && <button className="toggle3d" aria-pressed={terrain3d} onClick={() => setTerrain3d((v) => !v)}
          title={terrain3d ? 'Back to a flat map' : '3D terrain: right-drag or two-finger drag to tilt'}>{terrain3d ? '2D' : '3D'}</button>}
        <Legend spikes={spikes} spikeTop={spikeTop} onSpikes={setSpikes} existing={existing.length > 0} planned={plannedOn} />
      </div>
      <aside className={'panel' + (kb !== null ? ' reading' : '')}>
        {kb !== null && <Knowledge articles={ARTICLES} id={kb} onOpen={setKb} onClose={() => setKb(null)} />}
        <section className="sec">
          <h1>Railway Development Simulator</h1>
          <p className="sub">Draw high speed, regional and tram lines on a real map of Colorado. Costs, timetables and riders update as you draw.</p>
          <label className="small" htmlFor="scen">Scenario</label>
          <select id="scen" value={scen.id} onChange={(e) => edit((p) => ({ ...p, scen: e.target.value }))}>
            {SCENARIOS.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </section>

        <section className="sec" aria-live="polite">
          <div className="score">
            <div className="grade" title="Grade from lifetime cost per trip">{live.length ? grade(C.perTrip) : '–'}</div>
            <div><div className="small">{B ? (seasons ? 'Extra average daily riders' : 'Extra daily riders') : seasons ? 'Average daily riders' : 'Daily riders'}</div><div className="big">{B && C.total > 0 ? '+' : ''}{fmt(C.total)}</div>
              <div className="small">{live.length ? `Lifetime cost ${C.perTrip < 0 ? 'covered by fares' : '$' + C.perTrip.toFixed(2) + ' per trip'} over 30 years` : 'Draw a line to see results'}</div>
              {B && <div className="small">{fmt(R.total)} a day on the whole network, {fmt(B.total)} on today's services</div>}</div>
          </div>
          <div className="row spread"><span>Capital cost <b>{money(C.capex)}</b></span><span className="small">budget {money(scen.budget)}</span></div>
          <div className={'meter' + (pct > 1 ? ' over' : '')}><i style={{ width: `${Math.min(100, pct * 100)}%` }} /></div>
          <div className="kpis">
            <div>{B ? 'Extra operating cost' : 'Operating cost'}<b>{money(C.opex)} / yr</b></div><div>{B ? 'Extra fare revenue' : 'Fare revenue'}<b>{money(C.revY)} / yr</b></div>
            <div>Farebox recovery{fareboxArticle && <> <button className="kblink" onClick={() => setKb(fareboxArticle.id)} title={`Read: ${fareboxArticle.title}`} aria-label="What farebox recovery means">?</button></>}<b>{Math.round(C.recovery * 100)}%</b></div><div>CO2 avoided<b>{fmt(C.co2)} t / yr</b></div>
          </div>
          {seasons && live.length > 0 && <details className="small"><summary>Busiest: {R.peak.n.toLowerCase()}, {fmt(R.peak.riders)} riders</summary>
            <ul>{R.days.map((d) => <li key={d.id}>{d.n}: {fmt(d.riders)} riders a day, {d.days} days a year</li>)}</ul></details>}
          {goals.length > 0 && <ul className="goals">{goals.map((g, i) => <li key={i} className={g.ok ? 'ok' : 'no'}>{g.ok ? '✓' : '○'} {g.text}</li>)}</ul>}
        </section>

        <section className="sec">
          <h2>Build a new line</h2>
          <div className="modes">
            {(Object.keys(MODES) as ModeId[]).map((m) => (
              <button key={m} className="mode" aria-pressed={tool === m} onClick={() => pickTool(m)}>
                <b><i className="sw" style={{ background: MODES[m].col }} />{MODES[m].n}</b>
                <small>{m === 'hsr' ? 'Cities, 300 km/h' : m === 'reg' ? 'Towns, 130 km/h' : 'Streets, 50 km/h'}</small>
              </button>))}
          </div>
          {/* KB-007 */}
          <p className="small kbmodes">Read about {(Object.keys(MODES) as ModeId[]).map((m, i) => { const a = articleForMode(ARTICLES, m); return a && <Fragment key={m}>{i > 0 && ' · '}<button className="kblink" onClick={() => setKb(a.id)}>{MODES[m].n.toLowerCase()}</button></Fragment>; })}</p>
          {drawing < 0 && (tool === 'hsr' || tool === 'reg' || tool === 'tram') && <div className="hint">Click the map to start a {MODES[tool].n.toLowerCase()} line. Escape returns to Select.</div>}
          {drawing >= 0 && proposal.lines[drawing] && (
            <div className="hint">Drawing <b>{proposal.lines[drawing].name}</b>: click stations, towns or anywhere on the map ({proposal.lines[drawing].st.length} so far). Enter or Done finishes, Backspace undoes, Escape finishes and returns to Select.
              <div className="row"><button onClick={finish}>Done</button><button onClick={() => edit((p) => { p.lines[drawing].st.pop(); return p; })}>Undo station</button></div></div>)}
          <div className="row" style={{ marginTop: 10 }}>
            <button onClick={() => setHist(undo)} disabled={!hist.past.length}>Undo</button>
            <button onClick={() => setHist(redo)} disabled={!hist.future.length}>Redo</button>
            <button onClick={() => setFitKey((k) => k + 1)}>Show all of Colorado</button>
          </div>
        </section>

        <section className="sec">
          <h2>Your lines</h2>
          {!proposal.lines.length && <p className="small">No lines yet. Pick a mode above, then click on the map.</p>}
          {proposal.lines.map((l, i) => <LineCard key={i} line={l} i={i} sel={sel === i} riders={live.indexOf(l) >= 0 ? R.lineRiders[off + live.indexOf(l)] : 0}
            region={region} onSelect={() => setSel(sel === i ? -1 : i)}
            onChange={(f) => edit((p) => { p.lines[i] = f(p.lines[i]); return p; })}
            onDelete={() => { edit((p) => { p.lines.splice(i, 1); return p; }); setSel(-1); setDrawing(-1); setCard(null); }}
            onExtend={() => { setSel(i); setDrawing(i); setTool(l.mode); }} onLearn={setKb} onService={() => setCard({ kind: 'service', li: i })} />)}
          {sel >= 0 && drawing < 0 && <p className="small">Drag a station of the selected line to move it. Click on the selected line to add a station there.</p>}
        </section>

        <section className="sec">
          <h2>Busiest trips</h2>
          {R.pairs.length ? <table><thead><tr><th>Trip</th><th>per day</th><th>rail</th><th>car</th></tr></thead><tbody>
            {[...R.pairs].sort((a, b) => b.T - a.T).slice(0, 6).map((x, i) => <tr key={i}><td>{x.a.name} to {x.b.name}</td><td>{fmt(x.T)}</td><td>{Math.round(x.tRail)} min</td><td>{Math.round(x.tCar)} min</td></tr>)}
          </tbody></table> : <p className="small">Trips show here once a line has stations at least 6 km apart.</p>}
        </section>

        <section className="sec">
          <h2>Proposal</h2>
          <div className="row nowrap">
            <input aria-label="Proposal name" value={proposal.name} onChange={(e) => edit((p) => ({ ...p, name: e.target.value.slice(0, 80) }))} />
            <button onClick={() => { const a = readStore().filter((s) => s.name !== proposal.name); a.push(proposal); setMsg(writeStore(a) ? `Saved “${proposal.name}” in this browser.` : 'This browser blocked saving. Use Copy link instead.'); setSaved(readStore()); }}>Save</button>
          </div>
          <label className="small" htmlFor="open">Open a sample or a saved proposal</label>
          <select id="open" value="" onChange={(e) => {
            const v = e.target.value; if (!v) return;
            load(v[0] === 's' ? sampleProposal(+v.slice(1), region) : sanitizeProposal(saved[+v.slice(1)], region)); setMsg('Opened.');
          }}>
            <option value="">Choose…</option>
            <optgroup label="Samples">{SAMPLE_NAMES.map((n, i) => <option key={n} value={'s' + i}>{n}</option>)}</optgroup>
            {saved.length > 0 && <optgroup label="Saved in this browser">{saved.map((s, i) => <option key={i} value={'u' + i}>{s.name}</option>)}</optgroup>}
          </select>
          <div className="row">
            <button onClick={() => { load(blank(proposal.scen)); setMsg('Blank proposal started.'); }}>Start blank</button>
            <button onClick={share}>Copy link</button>
            <button onClick={() => setImportText(importText === null ? '' : null)}>Import code</button>
          </div>
          {importText !== null && <div>
            <textarea aria-label="Share code" value={importText} onChange={(e) => setImportText(e.target.value)} placeholder="Paste a share code or link from someone else" />
            <button onClick={() => {
              try { const t = importText.includes('#p=') ? importText.slice(importText.indexOf('#p=')) : '#p=' + importText.trim(); const p = proposalFromHash(t, region) ?? sanitizeProposal(decodeProposal(importText), region); load(p); setMsg('Imported.'); setImportText(null); }
              catch { setMsg('That code could not be read.'); }
            }}>Load it</button></div>}
          <p className="small" role="status">{msg}</p>
        </section>

        <Discussion proposal={proposal} anchors={['General', ...proposal.lines.map((l) => l.name), ...stationNames]}
          onAdd={(c) => edit((p) => ({ ...p, comments: [...p.comments, c] }))} />

        <section className="sec">
          <h2>Today's services and what's coming</h2>
          {/* SVC-010, SVC-016 */}
          <label className="row check"><input type="checkbox" checked={existingOn} onChange={(e) => setExistingOn(e.target.checked)} disabled={!services.lines.length} /> Include today's rail services ({services.lines.length} lines)</label>
          <label className="row check"><input type="checkbox" checked={plannedOn} onChange={(e) => setPlannedOn(e.target.checked)} /> Show lines under construction and planned</label>
          {!services.lines.length && <p className="small">Today's services are not in this data build yet.</p>}
          {existing.length > 0 && <p className="small">Your lines connect to today's services, which run underneath them at no capital cost. Riders, costs and the grade above are what your proposal adds.</p>}
          {plannedOn && services.projects.length > 0 && <ul className="goals">{services.projects.map((p, i) => <li key={i}>{p.name}: {STATUS_LABEL[p.status].toLowerCase()}{p.opens ? `, ${p.opens}` : ''} <button className="link" onClick={() => adopt(i)}>Add to my proposal</button></li>)}</ul>}
        </section>

        <section className="sec">
          <h2>Knowledge base</h2>
          <p className="small">Cited articles on how railways are built and run, and where the simulator's numbers come from.</p>
          <ul className="kblist">{ARTICLES.map((a) => <li key={a.id}><button className="kblink" onClick={() => setKb(a.id)}>{a.title}</button></li>)}</ul>
        </section>

        <section className="sec">
          <h2>Map and assumptions</h2>
          <label className="row check"><input type="checkbox" checked={seasons} onChange={(e) => setSeasons(e.target.checked)} /> Seasonal demand: five typical days, with ski traffic on winter weekends</label>
          {!seasons && <label className="row check"><input type="checkbox" checked={ski} onChange={(e) => setSki(e.target.checked)} /> Weekend ski traffic on I-70 (car trips 35% slower)</label>}
          <label className="row check"><input type="checkbox" checked={spikes} onChange={(e) => setSpikes(e.target.checked)} /> Show population as spikes on a tilted map</label>
          <p className="small">Costs and ridership use the formulas in the project's specs. Every parameter is a placeholder, not an engineering estimate. {region.profileSource
            ? `Seasonal profiles are fitted from ${region.profileSource.counters} FHWA traffic counters (${region.profileSource.year ?? 'latest year'}); which towns get which profile is still a placeholder. `
            : 'Seasonal profiles are placeholders. '}{region.elevation
            ? 'Grades, tunnels and viaducts come from real elevation sampled every 100 m along each line, with a simple track model that cannot move sideways: use bend points to follow valleys.'
            : 'Terrain is approximated from mountain ranges because the elevation data is not loaded.'}</p>
          <h2>About the data</h2>
          <p className="small">Railways, stations and towns: © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a>, ODbL, as of {region.osmDate ? new Date(region.osmDate).toLocaleDateString('en-US', { dateStyle: 'long' }) : 'an unknown date'}. Basemap: Protomaps. {Object.values(region.popSources).length > 0 && <>Town populations: {Object.values(region.popSources).join(', ')}, public domain, where available. </>} {region.places.filter((p) => p.est).length} towns have estimated populations. {(hasTerrain || region.elevation) && <>Terrain: <a href="https://registry.opendata.aws/terrain-tiles" target="_blank" rel="noopener">AWS Terrain Tiles</a>, 3DEP data courtesy of the U.S. Geological Survey. </>}{region.profileSource && <>Seasonal profiles: FHWA traffic counts, a US government work. </>}<a href="https://github.com/patrickjohncollins/RailwayDevelopmentSimulator" target="_blank" rel="noopener">Source code</a>, AGPL-3.0.</p>
          {/* SVC-007, SVC-010: each agency's data under its own terms, never the project's licences */}
          {services.feeds.map((f) => <p className="small" key={f.id}>{f.name} services: {f.label} (<a href={f.terms} target="_blank" rel="noopener">terms</a>), timetable for {f.day ? `${f.day.slice(0, 4)}-${f.day.slice(4, 6)}-${f.day.slice(6)}` : 'an unknown day'}.</p>)}
          {services.feeds.length > 0 && <p className="small">These timetables are unofficial: they are not provided or endorsed by {services.feeds.map((f) => f.name).join(' or ')}, and are not under this project's licences. Check each agency's own timetable before you travel.</p>}
        </section>
      </aside>
    </div>
  );
}

function LineCard({ line: l, i, sel, riders, region, onSelect, onChange, onDelete, onExtend, onLearn, onService }: {
  line: Line; i: number; sel: boolean; riders: number; region: LoadedRegion;
  onSelect(): void; onChange(f: (l: Line) => Line): void; onDelete(): void; onExtend(): void; onLearn(id: string): void; onService(): void;
}) {
  const a = analyzeLine(l, region), color = l.color || MODES[l.mode].col, dem = !!region.elevation;
  const profile = sel && dem ? lineProfile(l.st, a.segs) : null; // WEB-021
  return (
    <div className={'line' + (sel ? ' sel' : '')} style={{ ['--lc' as string]: color }}>
      <button className="linehead" onClick={onSelect} aria-expanded={sel}>
        <span className="top"><span><i className="sw" style={{ background: color }} />{l.name}</span><span>{fmt(riders)} / day</span></span>
        <span className="meta">{MODES[l.mode].n} · {a.len.toFixed(0)} km · {l.st.length} stations · {Math.round(a.time)} min end to end · every {l.hw} min · {money(a.capex)}</span>
      </button>
      {sel && <div className="detail">
        <label htmlFor={`ln${i}`}>Line name</label>
        <input id={`ln${i}`} value={l.name} onChange={(e) => onChange((x) => ({ ...x, name: e.target.value.slice(0, 60) }))} />
        <div className="row nowrap">
          <div><label htmlFor={`hw${i}`}>Train every</label>
            <select id={`hw${i}`} value={l.hw} onChange={(e) => onChange((x) => ({ ...x, hw: +e.target.value }))}>{[5, 8, 10, 15, 20, 30, 60, 120].map((v) => <option key={v} value={v}>{v} min</option>)}</select></div>
          <div><label htmlFor={`hr${i}`}>Service hours</label>
            <select id={`hr${i}`} value={l.hours} onChange={(e) => onChange((x) => ({ ...x, hours: +e.target.value }))}>{[12, 16, 18, 20, 24].map((v) => <option key={v} value={v}>{v} h / day</option>)}</select></div>
        </div>
        {profile && <Profile p={profile} color={color} maxGrade={MODES[l.mode].grade} />}
        <div className="scroll"><table><thead><tr><th>Segment</th><th>km</th><th>min</th><th>grade</th><th>tunnel</th>{dem && <th>viaduct</th>}<th>cost</th></tr></thead><tbody>
          {a.segs.map((s, j) => <tr key={j}><td>{l.st[j].name} to {l.st[j + 1].name}{s.ex > 0.4 && <span className="small"> (existing corridor)</span>}</td><td>{s.len.toFixed(0)}</td><td>{s.time.toFixed(0)}</td><td>{(s.grade * 100).toFixed(1)}%</td><td>{s.tunnel ? s.tunnel.toFixed(1) + ' km' : '–'}</td>{dem && <td>{s.viaduct ? s.viaduct.toFixed(1) + ' km' : '–'}</td>}<td>{money(s.cost)}</td></tr>)}
        </tbody></table></div>
        {lineWarnings(l, a.segs).map((w, j) => { const k = articleForWarning(ARTICLES, w.text, l.mode); return <p key={j} className="small warnline">⚠ {w.from} to {w.to}: {w.text}{k && <> <button className="kblink" onClick={() => onLearn(k.id)}>Why?</button></>}</p>; }) /* UI-003, KB-007 */}
        <p className="small">Round trip {Math.round(a.rt)} min, needs {a.fleet} trains ({money(a.trains)}). Stations {money(a.stations)}, track and structures {money(a.civil)}.</p>
        <div className="row"><button onClick={onService}>Service plan</button><button onClick={onExtend}>Add stations at the end</button><button onClick={() => onChange(removeLastStation)}>Remove last station</button><button onClick={onDelete}>Delete line</button></div>
      </div>}
    </div>
  );
}

function Discussion({ proposal, anchors, onAdd }: { proposal: Proposal; anchors: string[]; onAdd(c: Proposal['comments'][number]): void }) {
  const [who, setWho] = useState(''), [at, setAt] = useState('General'), [text, setText] = useState('');
  return (
    <section className="sec">
      <h2>Discussion</h2>
      <p className="small">Pin a comment to a line or station. Comments travel inside the share link for now; a shared server comes in phase 2.</p>
      <div className="row nowrap"><input aria-label="Your name" placeholder="Your name" value={who} onChange={(e) => setWho(e.target.value)} style={{ maxWidth: 140 }} />
        <select aria-label="Comment about" value={at} onChange={(e) => setAt(e.target.value)}>{anchors.map((a, i) => <option key={i}>{a}</option>)}</select></div>
      <textarea aria-label="Comment" placeholder="This grade needs a tunnel under Loveland Pass…" value={text} onChange={(e) => setText(e.target.value)} />
      <button onClick={() => { if (!text.trim()) return; onAdd({ who: who.trim().slice(0, 40) || 'Anonymous', at, text: text.trim().slice(0, 1000) }); setText(''); }}>Add comment</button>
      {proposal.comments.length ? proposal.comments.map((c, i) => <div className="cm" key={i}><b>{c.who}</b> <span className="small">on {c.at}</span><div>{c.text}</div></div>) : <p className="small">No comments yet.</p>}
    </section>
  );
}

function Legend({ spikes, spikeTop, onSpikes, existing, planned }: { spikes: boolean; spikeTop: { n: string; pop: number } | null; onSpikes(on: boolean): void; existing: boolean; planned: boolean }) {
  const items: [string, string][] = [['Mainline', `linear-gradient(${RAIL_COLORS.main},${RAIL_COLORS.main})`], ['Branch', `linear-gradient(${RAIL_COLORS.branch},${RAIL_COLORS.branch})`],
    ['Light rail', `linear-gradient(${RAIL_COLORS.light_rail},${RAIL_COLORS.light_rail})`], ['Disused', `repeating-linear-gradient(90deg,${RAIL_COLORS.disused} 0 6px,transparent 6px 9px)`],
    ['Abandoned (zoom in)', `repeating-linear-gradient(90deg,${RAIL_COLORS.abandoned} 0 2px,transparent 2px 6px)`], ['Heritage', `repeating-linear-gradient(90deg,${RAIL_COLORS.heritage} 0 3px,transparent 3px 5px)`]];
  if (existing) items.unshift(["Today's service", `linear-gradient(${MODES.reg.col},${MODES.reg.col})`]); // SVC-010
  if (planned) items.push(['Under construction', `repeating-linear-gradient(90deg,${RAIL_COLORS.construction} 0 6px,transparent 6px 9px)`],
    ['Proposed', `repeating-linear-gradient(90deg,${RAIL_COLORS.proposed} 0 2px,transparent 2px 5px)`],
    ['Planned project', `repeating-linear-gradient(90deg,${MODES.reg.col} 0 6px,#fff 6px 9px)`]); // SVC-014, SVC-016
  return <div className="legend" aria-label="Map legend">{items.map(([n, bg]) => <span key={n}><i className="sw" style={{ background: bg }} />{n}</span>)}
    {/* WEB-017 */}
    <label className="check spikes"><input type="checkbox" checked={spikes} onChange={(e) => onSpikes(e.target.checked)} /> Population spikes</label>
    {spikes && <><span><i className="sw" style={{ background: SPIKE_COLORS.counted }} />Counted population</span><span><i className="sw" style={{ background: SPIKE_COLORS.est }} />Estimated population</span>
      {spikeTop && <span className="small">Tallest: {spikeTop.n}, {fmt(spikeTop.pop)} people</span>}</>}
  </div>;
}

/** UI-001: the map tool bar. Each button names its tool and key. */
function Toolbar({ tool, onPick }: { tool: Tool; onPick(t: Tool): void }) {
  return <div className="toolbar" role="toolbar" aria-label="Map tools">
    {TOOLS.map((t) => <button key={t.id} aria-pressed={tool === t.id} title={`${t.label} (${t.key === 'Delete' ? 'Delete key' : t.key})`} onClick={() => onPick(t.id)}>
      {(t.id === 'hsr' || t.id === 'reg' || t.id === 'tram') && <i className="sw" style={{ background: MODES[t.id].col }} />}
      <span>{t.id === 'hsr' ? 'High speed' : t.id === 'reg' ? 'Regional' : t.id === 'tram' ? 'Tram' : t.id === 'station' ? 'Station' : t.id === 'bend' ? 'Bend' : t.label}</span><kbd>{t.key === 'Delete' ? 'Del' : t.key}</kbd>
    </button>)}
  </div>;
}

/** UI-004: the station card, pinned over the map. */
function StationCardView({ k, proposal, R, region, onClose, onLine }: { k: string; proposal: Proposal; R: NetworkResult; region: LoadedRegion; onClose(): void; onLine(li: number): void }) {
  const c = stationCard(k, proposal, R, region);
  if (!c) return null;
  return <div className="card" role="dialog" aria-label={`Station ${c.name}`}>
    <div className="cardhead"><b>{c.name}</b><button className="x" aria-label="Close" onClick={onClose}>×</button></div>
    <div className="small">Served by</div>
    <ul className="cardlines">{c.lines.map((l) => <li key={l.li}><button className="linkish" onClick={() => onLine(l.li)}><i className="sw" style={{ background: l.color }} />{l.name}</button> <span className="small">{MODES[l.mode].n}</span></li>)}</ul>
    {c.transfers && <p className="small">Riders can change between these {c.lines.length} lines here (5 minute transfer).</p>}
    <div className="kpis">
      <div>Trips to and from here<b>{fmt(c.trips)} / day</b></div>
      <div>Station cost<b>{money(c.cost)}</b></div>
      <div>Within {c.catchment.radius} km<b>{fmt(c.catchment.covered)} people</b></div>
      <div>Population the model uses<b>{fmt(c.catchment.model)}</b></div>
    </div>
    <p className="small">Trips count journeys between this station and others on your lines, both ways (SIM-011). The model population is this station's share of the towns around it, split with nearby stations by access time (SIM-034); the circle count adds up towns whose centre is inside the radius.</p>
    {c.comments.length > 0 && <><div className="small">Comments</div>{c.comments.map((m, i) => <div className="cm" key={i}><b>{m.who}</b><div>{m.text}</div></div>)}</>}
  </div>;
}

/** UI-005: the line card, pinned over the map. The full segment table stays in the side panel. */
function LineCardView({ line: l, proposal, region, riders, onClose, onStation, onService }: { line: Line; proposal: Proposal; region: LoadedRegion; riders: number; onClose(): void; onStation(k: string): void; onService(): void }) {
  const a = analyzeLine(l, region), color = l.color || MODES[l.mode].col, warn = lineWarnings(l, a.segs), comments = lineComments(l, proposal);
  return <div className="card" role="dialog" aria-label={`Line ${l.name}`} style={{ ['--lc' as string]: color }}>
    <div className="cardhead"><b><i className="sw" style={{ background: color }} />{l.name}</b><button className="x" aria-label="Close" onClick={onClose}>×</button></div>
    <div className="small">{MODES[l.mode].n} · {a.len.toFixed(0)} km · {l.st.length} stations · {Math.round(a.time)} min end to end</div>
    <div className="kpis">
      <div>Riders<b>{fmt(riders)} / day</b></div>
      <div>Capital cost<b>{money(a.capex)}</b></div>
      <div>Operating cost<b>{money(a.opex)} / yr</b></div>
      <div>Trains needed<b>{a.fleet}</b></div>
      <div>Train every<b>{l.hw} min</b></div>
      <div>Round trip<b>{Math.round(a.rt)} min</b></div>
    </div>
    <div className="small">Stations</div>
    <ol className="cardstops">{l.st.map((s, i) => <li key={i}><button className="linkish" onClick={() => onStation(skey(s))}>{s.name}</button>{passes(l, i) && <span className="small"> (trains pass)</span>}</li>)}</ol>
    {warn.map((w, j) => <p key={j} className="small warnline">⚠ {w.from} to {w.to}: {w.text}</p>)}
    <button onClick={onService}>Service plan</button>
    <p className="small">Segment costs, grades and the height profile are under Your lines in the panel.</p>
    {comments.length > 0 && <><div className="small">Comments</div>{comments.map((m, i) => <div className="cm" key={i}><b>{m.who}</b><div>{m.text}</div></div>)}</>}
  </div>;
}

/** UI-007: the operating plan of one line: headway, hours, stopping pattern (SIM-033), fleet, and a time-distance diagram. */
function ServiceWindow({ line: l, region, onClose, onChange }: { line: Line; region: LoadedRegion; onClose(): void; onChange(f: (l: Line) => Line): void }) {
  const a = analyzeLine(l, region), color = l.color || MODES[l.mode].col, D = timeDistance(l, a.segs);
  const W = 380, H = Math.max(160, Math.min(320, 26 * l.st.length)), L = 96, T = 8, B = 22, x = (t: number) => L + (t / 60) * (W - L - 8), y = (k: number) => T + (D.total ? k / D.total : 0) * (H - T - B);
  return <div className="card service" role="dialog" aria-label={`Service plan for ${l.name}`}>
    <div className="cardhead"><b><i className="sw" style={{ background: color }} />{l.name}: service plan</b><button className="x" aria-label="Close" onClick={onClose}>×</button></div>
    <div className="row nowrap">
      <div><label htmlFor="svc-hw">Train every</label>
        <select id="svc-hw" value={l.hw} onChange={(e) => onChange((x) => ({ ...x, hw: +e.target.value }))}>{[5, 8, 10, 15, 20, 30, 60, 120].map((v) => <option key={v} value={v}>{v} min</option>)}</select></div>
      <div><label htmlFor="svc-hr">Service hours</label>
        <select id="svc-hr" value={l.hours} onChange={(e) => onChange((x) => ({ ...x, hours: +e.target.value }))}>{[12, 16, 18, 20, 24].map((v) => <option key={v} value={v}>{v} h / day</option>)}</select></div>
    </div>
    <div className="kpis">
      <div>End to end<b>{Math.round(a.time)} min</b></div><div>Round trip<b>{Math.round(a.rt)} min</b></div>
      <div>Trains needed<b>{a.fleet} ({money(a.trains)})</b></div><div>Operating cost<b>{money(a.opex)} / yr</b></div>
    </div>
    <div className="small">Stopping pattern: untick a station for every train to pass it. The ends are always stops.</div>
    <ul className="stops">{l.st.map((s, i) => <li key={i}><label className="check"><input type="checkbox" checked={!passes(l, i)} disabled={i === 0 || i === l.st.length - 1}
      onChange={(e) => onChange((x) => setStop(x, i, e.target.checked))} /> {s.name}</label></li>)}</ul>
    <svg className="tdd" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Time-distance diagram: trains every ${l.hw} minutes in both directions over one hour`}>
      <defs><clipPath id="tdd-clip"><rect x={L} y={0} width={W - L - 8} height={H} /></clipPath></defs>
      {[0, 15, 30, 45, 60].map((t) => <g key={t}><line x1={x(t)} x2={x(t)} y1={T} y2={H - B} className="grid" /><text x={x(t)} y={H - 6} textAnchor="middle">{t}</text></g>)}
      {D.stations.map((s, i) => <g key={i}><line x1={L} x2={W - 8} y1={y(s.km)} y2={y(s.km)} className={s.stop ? 'grid' : 'grid pass'} />
        <text x={L - 4} y={y(s.km) + 4} textAnchor="end" className={s.stop ? '' : 'pass'}>{s.name.length > 14 ? s.name.slice(0, 13) + '…' : s.name}</text></g>)}
      <g clipPath="url(#tdd-clip)">{D.traces.map((t, i) => <polyline key={i} points={t.pts.map(([tm, k]) => `${x(tm)},${y(k)}`).join(' ')} fill="none" stroke={color} strokeWidth={1.6} strokeOpacity={t.up ? 0.55 : 1} strokeDasharray={t.up ? '4 3' : undefined} />)}</g>
    </svg>
    <p className="small">Minutes past the hour across, distance down. Solid lines run from {l.st[0]?.name}, dashed lines back. Run times come from the engine (SIM-007); one headway all day until demand by time of day is modelled (UI-009).</p>
  </div>;
}
