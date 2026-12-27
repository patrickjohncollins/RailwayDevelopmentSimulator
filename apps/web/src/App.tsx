// The web app (spec 005): the map with a heads-up strip and tool bar, and a tabbed panel beside it (a bottom sheet on phones, UI-020).
import { Fragment, useCallback, useEffect, useMemo, useState } from 'react';
import { MODES, DRAWABLE, isUrban, analyzeLine, passes, network, skey, type NetworkResult, grade, encodeProposal, decodeProposal, sanitizeProposal, type Line, type ModeId, type Proposal, type RightOfWay, type Station } from '@rds/engine';
import { MapView, type HoverInfo } from './MapView.tsx';
import { toRegion, type LoadedRegion, type RegionFile } from './lib/region.ts';
import { regionFiles, DATA_DIR, REGION_ID, REGIONS, regionHref, outsideRegion, WORLD } from './lib/dataFiles.ts';
import { WorldRoot } from './WorldRoot.tsx';
import { amount, currencyOf, gradeBands, money as moneyIn, USD, type Currency } from './lib/money.ts';
// SHR-005: the Colorado drafts load on demand, so they stay out of the main bundle.
const loadDrafts = () => import('./lib/drafts.ts');
import { proposalFromHash, proposalHash } from './lib/share.ts';
import { start, push, undo, redo, type History } from './lib/history.ts';
import { asset, spikeColors } from './mapStyle.ts';
import { useDarkTheme } from './theme.ts';
import { removeLastStation } from './lib/bends.ts';
import { followRailways } from './lib/railpath.ts';
import { TOOLS, lineWarnings, toolForKey, warningSummary, type Tool } from './lib/preview.ts';
import { beforeAfter, busiest, proposalChanges, tripChanges } from './lib/results.ts';
import { legendGroups } from './lib/legend.ts';
import { lineComments, stationCard } from './lib/cards.ts';
import { setStop, timeDistance } from './lib/service.ts';
import { decodeElevationFile, lineProfile } from './lib/terrain.ts';
import { Profile } from './Profile.tsx';
import { baselineLines, change, isProposed, projectLine, projectProposal, readServices, EMPTY_SERVICES, STATUS_LABEL, type ServicesFile } from './lib/services.ts';
import { overlaysFor, proposalList } from './lib/compare.ts';
import { Knowledge } from './Knowledge.tsx';
import { TERRAIN_SOURCE } from './lib/basemap.ts';
import { useScore } from './useScore.ts';
import { ARTICLES } from './articles.ts';
import { articleForFarebox, articleForMode, articleForWarning } from './lib/knowledge.ts';

const PALETTE: Record<ModeId, string[]> = { hsr: ['#d0103a', '#a3123f', '#e2543a'], reg: ['#1f5fbf', '#0f7fa3', '#4b4fc4'], tram: ['#178a5c', '#5c8a17', '#0f8a85'], brt: ['#c25e00', '#a34a7a', '#b8860b'], bus: ['#6b7280', '#57534e', '#78716c'], cable: ['#7c3aed', '#9333ea', '#6d28d9'] }; // SIM-043
const fmt = (n: number) => Math.round(n).toLocaleString('en-US');
// WEB-030: the served region's currency. Set once when its region file loads; choosing another region reloads the page (WEB-029).
let CURRENCY: Currency = USD;
const money = (m: number) => moneyIn(m, CURRENCY);
const STORE = 'rds-web-proposals';
const readStore = (): Proposal[] => { try { return JSON.parse(localStorage.getItem(STORE) || '[]'); } catch { return []; } };
const writeStore = (a: Proposal[]) => { try { localStorage.setItem(STORE, JSON.stringify(a)); return true; } catch { return false; } };
/** DATA-006: zlib inflate in the browser. */
async function inflate(b: Uint8Array): Promise<Uint8Array> {
  const s = new Blob([b as BlobPart]).stream().pipeThrough(new DecompressionStream('deflate'));
  return new Uint8Array(await new Response(s).arrayBuffer());
}
const blank = (): Proposal => ({ name: 'My proposal', author: '', lines: [], comments: [] });

export function App() {
  return WORLD ? <WorldRoot render={(region, services, onLines) => <Simulator region={region} hasTerrain services={services} onLines={onLines} />} /> : <RegionApp />; // WLD-001
}

function RegionApp() {
  const [region, setRegion] = useState<LoadedRegion | null>(null);
  const [rawServices, setRawServices] = useState<unknown>(null);
  const [error, setError] = useState('');
  const files = regionFiles(); // DATA-017
  useEffect(() => {
    // SVC-006: optional; without it the app runs with no existing services or projects.
    fetch(asset(DATA_DIR + files.services)).then((r) => (r.ok ? r.json() : null)).then(setRawServices).catch(() => {});
    fetch(asset(DATA_DIR + files.region))
      .then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json() as Promise<RegionFile>; })
      .then((f) => { CURRENCY = currencyOf(f.currency); document.title = `Railway Development Simulator: ${REGIONS.find((r) => r.id === REGION_ID)?.name ?? f.name}`; setRegion(toRegion(f)); }) // WEB-029: the tab names the region
      .catch((e) => setError(`The region data could not be loaded (${e.message}). Run "npm run data" to download it.`));
  }, []);
  // DATA-006, WEB-018: the elevation grid and terrain tiles are optional; without them the app keeps the terrain index.
  const [elevation, setElevation] = useState<LoadedRegion['elevation']>(undefined);
  const [hasTerrain, setHasTerrain] = useState(false);
  useEffect(() => {
    fetch(asset(DATA_DIR + files.elevation))
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((b) => decodeElevationFile(new Uint8Array(b), inflate))
      .then(setElevation)
      .catch((e) => console.info('No elevation grid, using the terrain index:', e.message));
    // WEB-018, decision 0068: hosted terrain covers every region; only the stored fallback needs the file checked
    if (TERRAIN_SOURCE?.trim() !== 'region') { setHasTerrain(true); return; }
    fetch(asset(DATA_DIR + 'terrain.pmtiles'), { headers: { Range: 'bytes=0-6' } })
      .then((r) => (r.ok ? r.arrayBuffer() : null))
      .then((b) => setHasTerrain(!!b && new TextDecoder().decode(b).startsWith('PMTiles')))
      .catch(() => setHasTerrain(false));
  }, []);
  const full = useMemo(() => (region && elevation ? { ...region, elevation } : region), [region, elevation]);
  // SVC-017: stations come by id and take their names and positions from the region file.
  const services = useMemo<ServicesFile>(() => (region ? readServices(rawServices, region) : EMPTY_SERVICES), [rawServices, region]);
  if (error) return <div className="loading" role="alert">{error}</div>;
  if (!full) return <div className="loading">Loading the map…</div>;
  return <Simulator region={full} hasTerrain={hasTerrain} services={services} />;
}

type Tab = 'lines' | 'results' | 'share' | 'learn';
const TABS: { id: Tab; label: string }[] = [{ id: 'lines', label: 'Lines' }, { id: 'results', label: 'Results' }, { id: 'share', label: 'Share' }, { id: 'learn', label: 'Learn' }];
type Sheet = 'peek' | 'half' | 'full';
const NEXT_SHEET: Record<Sheet, Sheet> = { peek: 'half', half: 'full', full: 'peek' };
const WELCOMED = 'rds-web-welcomed'; // UI-019
const seenWelcome = () => { try { return localStorage.getItem(WELCOMED) === '1'; } catch { return false; } };
const narrow = () => typeof matchMedia === 'function' && matchMedia('(max-width: 899px)').matches; // UI-015, UI-020: placeholder breakpoint
const LINE_TOOL = (t: Tool): t is ModeId => t === 'hsr' || t === 'reg' || t === 'tram' || t === 'brt' || t === 'cable'; // UI-028

function Simulator({ region, hasTerrain, services, onLines }: { region: LoadedRegion; hasTerrain: boolean; services: ServicesFile; onLines?: (lines: Line[]) => void }) {
  const [terrain3d, setTerrain3d] = useState(false);
  const dark = useDarkTheme(); // UI-022
  const fromHash = useMemo(() => proposalFromHash(location.hash, region), [region]);
  const [welcome, setWelcome] = useState(() => !fromHash && !seenWelcome()); // UI-019
  const [hist, setHist] = useState<History<Proposal>>(() => start(fromHash ?? blank())); // UI-019: a blank proposal unless the address holds one);
  const proposal = hist.present;
  const outside = useMemo(() => (WORLD ? 0 : outsideRegion(proposal.lines, region.bbox)), [proposal, region]); // WEB-029; WLD-001: the Earth has no outside
  useEffect(() => { onLines?.(proposal.lines); }, [proposal, onLines]); // WLD-008: the world page loads the tiles around the lines
  const [sel, setSel] = useState(proposal.lines.length ? 0 : -1);
  const [drawing, setDrawing] = useState(-1);
  const [tool, setTool] = useState<Tool>('select'); // UI-001
  type Card = { kind: 'station'; key: string } | { kind: 'line'; li: number } | { kind: 'service'; li: number } | null;
  const [card, setCard] = useState<Card>(null); // UI-004, UI-005: one card at a time
  const [tab, setTab] = useState<Tab>('lines'); // UI-014
  const [sheet, setSheet] = useState<Sheet>('peek'); // UI-020
  const [ski, setSki] = useState(true);
  const [seasons, setSeasons] = useState(true); // WEB-022
  const [spikes, setSpikes] = useState(false);
  const [existingOn, setExistingOn] = useState(true); // SVC-010: on by default
  const [plannedOn, setPlannedOn] = useState(true); // SVC-014, SVC-016: lines under construction, on by default
  const [tripView, setTripView] = useState<'changes' | 'all'>('changes'); // UI-017
  const [hover, setHover] = useState<HoverInfo | null>(null);
  const [msg, setMsg] = useState('');
  const [fitKey, setFitKey] = useState(0);
  const [saved, setSaved] = useState(readStore);
  const [drafts, setDrafts] = useState<Awaited<ReturnType<typeof loadDrafts>> | null>(null);
  useEffect(() => { loadDrafts().then(setDrafts).catch(() => {}); }, []);
  const openDraft = (i: number, then?: () => void) => loadDrafts().then((m) => { const k = i < 0 ? m.DRAFT_NAMES.length - 1 : i; load(m.draftProposal(k, region)); setActive('d' + k); setMsg('Opened.'); then?.(); }).catch(() => setMsg('Could not load the Colorado drafts.'));
  // UI-024: the proposal list, which of its proposals are shown on the map, and which one is open.
  const [shown, setShown] = useState<string[]>([]);
  const [active, setActive] = useState<string | null>(null);
  const list = useMemo(() => proposalList([
    { group: 'Colorado drafts', prefix: 'd', names: drafts?.DRAFT_NAMES ?? [] },
    { group: 'Real-world proposals', prefix: 'p', names: services.projects.map((pr) => (isProposed(pr) ? pr.name : null)) }, // SHR-005, decision 0042
    { group: 'Saved in this browser', prefix: 'u', names: saved.map((x) => x.name) },
  ]), [drafts, services, saved]);
  const entryProposal = useCallback((key: string): Proposal | null => {
    const i = +key.slice(1);
    try {
      if (key[0] === 'd') return drafts ? drafts.draftProposal(i, region) : null;
      if (key[0] === 'p') { const pr = services.projects[i]; return pr ? projectProposal(pr, PALETTE[pr.mode][0]) : null; }
      return saved[i] ? sanitizeProposal(saved[i], region) : null;
    } catch { return null; }
  }, [region, drafts, services, saved]);
  const overlays = useMemo(() => overlaysFor(list, shown, active, entryProposal), [list, shown, active, entryProposal]);
  const openEntry = (key: string) => {
    const p = entryProposal(key); if (!p) return;
    load(p); setActive(key);
    setMsg(key[0] === 'p' ? `Opened “${p.name}” as a proposal, scored as new service.` : `Opened “${p.name}”.`);
    if (key[0] === 'p') setTab('results');
  };
  const [importText, setImportText] = useState<string | null>(null);
  const [kb, setKb] = useState<string | null>(null); // KB-006: null shows the simulator, '' the article list, else an article id
  const fareboxArticle = articleForFarebox(ARTICLES);

  const edit = useCallback((f: (p: Proposal) => Proposal) => setHist((h) => push(h, f(structuredClone(h.present)))), []);
  const load = (p: Proposal) => { setActive(null); setHist(start(p)); setSel(p.lines.length ? 0 : -1); setDrawing(-1); setCard(null); };

  const live = useMemo(() => proposal.lines.filter((l) => l.st.length > 1), [proposal]);
  // SVC-008, SVC-009: today's services run underneath the proposal; headline figures are the change they make.
  const existing = useMemo(() => (existingOn ? services.lines : []), [existingOn, services]);
  const baseline = useMemo(() => (existingOn && !WORLD ? baselineLines(services) : []), [existingOn, services]); // SVC-018; WLD-017: drawn but not scored on the Earth until stage B
  // WEB-031: with today's services the scorecard is worked out in a Web Worker, starting as soon as the region loads,
  // so the map stays usable and the first line waits only for its own scorecard. SIM-042: the page itself never scores them.
  const { B, R, off, n: scoredLines, updating } = useScore(baseline, live, ski, seasons, region);
  const C = change(R, B);
  const ridersOf = (l: Line) => { const i = live.indexOf(l); return i >= 0 && i < scoredLines ? R.lineRiders[off + i] : 0; };
  const adopt = (pi: number) => {
    const pr = services.projects[pi], n = proposal.lines.filter((l) => l.mode === pr.mode).length;
    edit((p) => { p.lines.push(projectLine(pr, PALETTE[pr.mode][n % 3])); return p; });
    setSel(proposal.lines.length); setMsg(`Added “${pr.name}” to your proposal. It is costed like any new line.`);
  };

  const finish = useCallback(() => {
    setDrawing((d) => {
      if (d >= 0) edit((p) => { if (p.lines[d] && p.lines[d].st.length < 2) { p.lines.splice(d, 1); setSel(-1); } return p; });
      return -1;
    });
    setHover(null);
  }, [edit]);
  const undoStation = () => edit((p) => { p.lines[drawing].st.pop(); return p; });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (/INPUT|TEXTAREA|SELECT/.test((e.target as HTMLElement).tagName) || welcome) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); setHist((h) => (e.shiftKey ? redo(h) : undo(h))); return; }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if ((e.target as HTMLElement).getAttribute?.('role') === 'tab') return; // UI-014: arrow keys belong to the tab list
      if (e.key === 'Escape' && card && drawing < 0) { setCard(null); return; } // UI-004: Escape closes the card first
      if (e.key === 'Escape') { finish(); setTool('select'); return; } // UI-001: Escape returns to Select
      const t = toolForKey(e.key);
      if (t) { e.preventDefault(); pickTool(t); return; }
      if (drawing < 0) return;
      if (e.key === 'Enter') finish();
      if (e.key === 'Backspace') { e.preventDefault(); undoStation(); }
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  });

  /** UI-001: choosing a tool ends the line being drawn, unless it is the same line tool. */
  const pickTool = (t: Tool) => {
    if (drawing >= 0 && proposal.lines[drawing]?.mode !== t) finish();
    setTool(t);
    if (LINE_TOOL(t) && narrow()) setSheet('peek'); // UI-020: make room on the map to draw
  };
  /** UI-001: a click with a line tool starts a new line of that mode at s. */
  const startLine = (s: Station) => {
    if (!LINE_TOOL(tool)) return;
    const mode: ModeId = tool, n = proposal.lines.filter((l) => l.mode === mode).length;
    edit((p) => { p.lines.push({ name: `${MODES[mode].n} line ${n + 1}`, mode, hw: MODES[mode].hw, hours: 18, color: PALETTE[mode][n % 3], st: [s] }); return p; });
    setSel(proposal.lines.length); setDrawing(proposal.lines.length);
  };
  const openTab = (t: Tab) => { setTab(t); setKb(null); if (narrow() && sheet === 'peek') setSheet('half'); };

  const stationNames = [...new Set(proposal.lines.flatMap((l) => l.st.map((s) => s.name)))];
  const before = beforeAfter(R, B); // UI-016
  const trips = tripChanges(R, B), allTrips = busiest(R); // UI-017
  const view = B ? tripView : 'all';

  const share = async () => {
    const url = location.href.split('#')[0] + proposalHash(proposal);
    history.replaceState(null, '', proposalHash(proposal));
    try { await navigator.clipboard.writeText(url); setMsg('Link copied. Anyone who opens it sees this proposal.'); }
    catch { setImportText(encodeProposal(proposal)); setMsg('Copy the share code from the box below.'); }
  };
  const closeWelcome = () => { setWelcome(false); try { localStorage.setItem(WELCOMED, '1'); } catch { /* UI-019: may show again */ } };
  const selectLine = (i: number) => { setSel(i); setCard({ kind: 'line', li: i }); if (narrow()) setSheet('peek'); };

  return (
    <div className={'app sheet-' + sheet}>
      <div className="mapwrap">
        <MapView region={region} proposal={proposal} sel={sel} drawing={drawing} fitKey={fitKey} spikes={spikes} hasTerrain={hasTerrain} terrain3d={terrain3d} dark={dark} tool={tool} onStartLine={startLine} onCard={setCard}
          existing={existing} feeds={services.feeds} projects={services.projects} planned={plannedOn} servicesOn={existingOn} onAdoptProject={adopt} overlays={overlays}
          onAddStation={(s) => edit((p) => { p.lines[drawing].st.push(s); return p; })}
          onFinish={finish} onSelect={setSel} onHover={setHover}
          onEditLine={(li, line) => edit((p) => { p.lines[li] = line; return p; })} />
        {hover && <div className={'tip' + (hover.html.warn ? ' warn' : '')} style={{ left: hover.x + 14, top: hover.y + 14 }}><b>{hover.html.title}</b>{hover.html.lines.map((l, i) => <div key={i} className={l.startsWith('⚠') ? 'w' : undefined}>{l}</div>)}</div>}
        <Hud live={live.length > 0} change={!!B} riders={C.total} capex={C.capex} perTrip={C.perTrip} updating={updating} onOpen={() => openTab('results')} />
        <Toolbar tool={tool} onPick={pickTool} />
        <DrawBanner tool={tool} line={drawing >= 0 ? proposal.lines[drawing] : undefined} onDone={finish} onUndo={undoStation} />
        {card?.kind === 'station' && <StationCardView k={card.key} proposal={proposal} R={R} region={region} onClose={() => setCard(null)} onLine={(li) => { setSel(li); setCard({ kind: 'line', li }); }} />}
        {card?.kind === 'line' && proposal.lines[card.li] && <LineCardView key={card.li} line={proposal.lines[card.li]} li={card.li} proposal={proposal} region={region}
          riders={ridersOf(proposal.lines[card.li])} onClose={() => setCard(null)} onLearn={setKb}
          onStation={(k) => setCard({ kind: 'station', key: k })} onService={() => setCard({ kind: 'service', li: (card as { li: number }).li })}
          onChange={(f) => edit((p) => { p.lines[card.li] = f(p.lines[card.li]); return p; })}
          onExtend={() => { const i = card.li; setSel(i); setDrawing(i); setTool(proposal.lines[i].mode); setCard(null); }}
          onDelete={() => { const i = card.li; edit((p) => { p.lines.splice(i, 1); return p; }); setSel(-1); setDrawing(-1); setCard(null); }} />}
        {card?.kind === 'service' && proposal.lines[card.li] && <ServiceWindow line={proposal.lines[card.li]} region={region} onClose={() => setCard(null)}
          onChange={(f) => edit((p) => { p.lines[card.li] = f(p.lines[card.li]); return p; })} />}
        {hasTerrain && <button className="toggle3d" aria-pressed={terrain3d} onClick={() => setTerrain3d((v) => !v)}
          title={terrain3d ? 'Back to a flat map' : '3D terrain: right-drag to rotate and tilt, or Shift and the arrow keys; on a phone, twist or drag with two fingers'}>{terrain3d ? '2D' : '3D'}</button>}
        <Legend spikes={spikes} onSpikes={setSpikes} existing={existing} planned={plannedOn} shown={overlays} />
      </div>
      <aside className={'panel' + (kb !== null ? ' reading' : '')} aria-label="Proposal panel">
        {/* UI-020: the handle cycles the sheet's heights on phones */}
        <button className="handle" onClick={() => setSheet(NEXT_SHEET[sheet])} aria-label={sheet === 'full' ? 'Lower the panel' : 'Raise the panel'}><i /></button>
        {kb !== null && <Knowledge articles={ARTICLES} id={kb} onOpen={setKb} onClose={() => setKb(null)} />}
        <header className="sec head">
          <h1>Railway Development Simulator</h1>
        </header>
        <Tabs tab={tab} onTab={openTab} />

        {tab === 'lines' && <div role="tabpanel" id="tab-lines" aria-labelledby="tabbtn-lines">
          <section className="sec">
            <div className="row">
              <button onClick={() => setHist(undo)} disabled={!hist.past.length}>Undo</button>
              <button onClick={() => setHist(redo)} disabled={!hist.future.length}>Redo</button>
              <button onClick={() => setFitKey((k) => k + 1)}>Show all of {region.name}</button>
            </div>
            {/* WEB-029: the region picker reloads the app on the chosen region's data, keeping the proposal in the address */}
            {!WORLD && REGIONS.length > 1 && <label className="row">Region <select value={REGION_ID} onChange={(e) => location.assign(regionHref(location.href, e.target.value))}>
              {REGIONS.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </select></label>}
            {outside > 0 && <p className="small" role="status">{outside} {outside === 1 ? 'station lies' : 'stations lie'} outside {region.name}, so {outside === 1 ? 'it is' : 'they are'} scored without this region's towns and terrain.</p>}
            <p className="small">Pick <b>High speed</b>, <b>Regional</b>, <b>Tram</b>, <b>Bus rapid transit</b> or <b>Funicular and cable car</b> on the map (keys 1 to 5), then click towns or stations. {/* KB-007 */}
              Read about {DRAWABLE.map((m, i) => { const a = articleForMode(ARTICLES, m); return a && <Fragment key={m}>{i > 0 && ' · '}<button className="kblink" onClick={() => setKb(a.id)}>{MODES[m].n.toLowerCase()}</button></Fragment>; })}.</p>
          </section>
          <section className="sec">
            <h2>Your lines</h2>
            {!proposal.lines.length && <p className="small">No lines yet. Pick a line tool on the map, then click on the map.</p>}
            <ul className="lines">{proposal.lines.map((l, i) => <LineRow key={i} line={l} sel={sel === i} riders={ridersOf(l)} region={region} onOpen={() => selectLine(i)} />)}</ul>
            {sel >= 0 && drawing < 0 && <p className="small">Drag a station of the selected line to move it. Click on the selected line to add a station there.</p>}
          </section>
          <section className="sec">
            <h2>Today's services and what's coming</h2>
            {/* SVC-010, SVC-016 */}
            <label className="row check"><input type="checkbox" checked={existingOn && services.lines.length > 0} onChange={(e) => setExistingOn(e.target.checked)} disabled={!services.lines.length} /> Include today's services</label>
            <label className="row check"><input type="checkbox" checked={plannedOn} onChange={(e) => setPlannedOn(e.target.checked)} /> Show lines under construction</label>
            {!services.lines.length && <p className="small">Today's services are not loaded.</p>}
            {WORLD && services.lines.length > 0 && <p className="small">Timetables so far come from {services.feeds.map((f) => f.name).join(', ')}, and some lines stop at the edge of the area built so far. Everywhere else: no timetable data here yet. Today's services are drawn on the map, but your results do not count them yet.</p>}
            {!WORLD && existing.length > 0 && <p className="small">Your lines connect to today's services, which run underneath them at no capital cost. Results show what your proposal adds.</p>}
            {/* SVC-016: only lines under construction are listed; funded and proposed projects open as proposals (decision 0056) */}
            {plannedOn && services.projects.some((p) => p.status === 'construction') && <ul className="goals">{services.projects.filter((p) => p.status === 'construction').map((p, i) => <li key={i}>{p.name}: {STATUS_LABEL[p.status].toLowerCase()}{p.opens ? `, ${p.opens}` : ''} <span className="small">(in the baseline)</span></li>)}</ul>}
          </section>
        </div>}

        {tab === 'results' && <div role="tabpanel" id="tab-results" aria-labelledby="tabbtn-results">
          {WORLD && <p className="small" role="note">This page covers the whole Earth with railways and terrain so far: routes, grades, tunnels, run times and costs. Riders, and so cost per trip and grades, come in the next stage, from a global population grid.</p>}
          {before && <section className="sec"><div className="before" aria-label="Average daily riders">
            <div><small>Today</small><b>{fmt(before.today)}</b></div>
            <div><small>With your proposal</small><b>{fmt(before.withProposal)}</b></div>
            <div><small>Change</small><b className={before.change > 0 ? 'up' : undefined}>{before.change > 0 ? '+' : ''}{fmt(before.change)}</b></div>
          </div><p className="small">{seasons ? 'Average daily riders over the year' : 'Daily riders'} on rail and bus rapid transit in the region. The change is what your proposal adds (SVC-009).</p></section>}
          <section className="sec">
            {live.length > 0 && updating && <p className="small updating" role="status">{updating === 'baseline' ? 'Scoring today\u2019s services. Until then, the figures below are for your proposal on its own.' : 'Updating. The figures below are the last ones worked out.'}</p>}
            <div className="score">
              <div className="grade" aria-label={`Grade ${live.length ? grade(C.perTrip) : 'not yet'}`}>{live.length ? grade(C.perTrip) : '–'}</div>
              <div><div className="small">{B ? (seasons ? 'Extra average daily riders' : 'Extra daily riders') : seasons ? 'Average daily riders' : 'Daily riders'}</div><div className="big num">{B && C.total > 0 ? '+' : ''}{fmt(C.total)}</div>
                <div className="small">{live.length ? `Lifetime cost ${C.perTrip < 0 ? 'covered by fares' : amount(C.perTrip, CURRENCY) + ' per trip'} over 30 years` : 'Draw a line to see results'}</div></div>
            </div>
            <p className="small">The grade comes from lifetime cost per trip: {gradeBands(CURRENCY).map(([g, t]) => `${g} ${t}`).join(', ')}.</p>
            <div className="row spread"><span>Capital cost <b className="num">{money(C.capex)}</b></span></div>
            <div className="kpis">
              <div>{B ? 'Extra operating cost' : 'Operating cost'}<b>{money(C.opex)} / yr</b></div><div>{B ? 'Extra fare revenue' : 'Fare revenue'}<b>{money(C.revY)} / yr</b></div>
              <div>Farebox recovery{fareboxArticle && <> <button className="kblink" onClick={() => setKb(fareboxArticle.id)} title={`Read: ${fareboxArticle.title}`} aria-label="What farebox recovery means">?</button></>}<b>{Math.round(C.recovery * 100)}%</b></div><div>CO2 avoided<b>{fmt(C.co2)} t / yr</b></div>
            </div>
            {seasons && live.length > 0 && <details className="small"><summary>Busiest: {R.peak.n.toLowerCase()}, {fmt(R.peak.riders)} riders on the whole network</summary>
              <ul>{R.days.map((d) => <li key={d.id}>{d.n}: {fmt(d.riders)} riders a day, {d.days} days a year</li>)}</ul></details>}
          </section>
          <section className="sec">
            <div className="spread"><h2>Busiest trips</h2>
              {B && <div className="seg" role="group" aria-label="Which trips">
                <button aria-pressed={view === 'changes'} onClick={() => setTripView('changes')}>Your changes</button>
                <button aria-pressed={view === 'all'} onClick={() => setTripView('all')}>Whole network</button></div>}</div>
            {view === 'changes'
              ? (trips.length ? <table><thead><tr><th>Trip</th><th>added / day</th><th>rail</th><th>car</th></tr></thead><tbody>
                {trips.map((x, i) => <tr key={i}><td>{x.a} to {x.b}</td><td>+{fmt(x.added)}</td><td>{Math.round(x.tRail)} min</td><td>{Math.round(x.tCar)} min</td></tr>)}
              </tbody></table> : <p className="small">Your lines add no trips yet. Trips show once a line has stations at least 6 km apart.</p>)
              : (allTrips.length ? <><table><thead><tr><th>Trip</th><th>per day</th><th>rail</th><th>car</th></tr></thead><tbody>
                {allTrips.map((x, i) => <tr key={i}><td>{x.a.name} to {x.b.name}</td><td>{fmt(x.T)}</td><td>{Math.round(x.tRail)} min</td><td>{Math.round(x.tCar)} min</td></tr>)}
              </tbody></table>{B && <p className="small">Includes today's services.</p>}</> : <p className="small">Trips show here once a line has stations at least 6 km apart.</p>)}
          </section>
          <section className="sec">
            <h2>Changes in this proposal</h2>
            {proposal.lines.length ? <ul className="chg">{proposalChanges(proposal.lines).map((c) => <li key={c.li}><span className="badge new">new</span><button className="linkish" onClick={() => selectLine(c.li)}>{c.text}</button></li>)}</ul>
              : <p className="small">No changes yet.</p>}
          </section>
        </div>}

        {tab === 'share' && <div role="tabpanel" id="tab-share" aria-labelledby="tabbtn-share">
          <section className="sec">
            <h2>Proposal</h2>
            <div className="row nowrap">
              <input aria-label="Proposal name" value={proposal.name} onChange={(e) => edit((p) => ({ ...p, name: e.target.value.slice(0, 80) }))} />
              <button onClick={() => { const a = readStore().filter((s) => s.name !== proposal.name); a.push(proposal); setMsg(writeStore(a) ? `Saved “${proposal.name}” in this browser.` : 'This browser blocked saving. Use Copy link instead.'); setSaved(readStore()); }}>Save</button>
            </div>
            {/* UI-024: every proposal, with a box to show it on the map beside the open one */}
            <h3 className="small">Proposals</h3>
            <p className="small">Tick proposals to show them on the map beside the open one. Only the open proposal is scored.</p>
            {[...new Set(list.map((e) => e.group))].map((g) => <div key={g} className="plist"><div className="small"><b>{g}</b></div>
              <ul>{list.filter((e) => e.group === g).map((e) => <li key={e.key} className={active === e.key ? 'on' : ''}>
                <label><input type="checkbox" checked={shown.includes(e.key) || active === e.key} disabled={active === e.key} onChange={(ev) => setShown((x) => (ev.target.checked ? [...x, e.key] : x.filter((k) => k !== e.key)))} aria-label={`Show ${e.name} on the map`} />
                <i className="sw" style={{ background: e.color }} /><span>{e.name}</span></label>
                {active === e.key ? <span className="small">open</span> : <button className="linkish" onClick={() => openEntry(e.key)}>Open</button>}
              </li>)}</ul></div>)}
            <div className="row">
              <button onClick={() => { load(blank()); setMsg('Blank proposal started.'); }}>Start blank</button>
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
        </div>}

        {tab === 'learn' && <div role="tabpanel" id="tab-learn" aria-labelledby="tabbtn-learn">
          <section className="sec">
            <h2>Knowledge base</h2>
            <p className="small">Cited articles on how railways are built and run, and where the simulator's numbers come from.</p>
            <ul className="kblist">{ARTICLES.map((a) => <li key={a.id}><button className="kblink" onClick={() => setKb(a.id)}>{a.title}</button></li>)}</ul>
            <button onClick={() => setWelcome(true)}>Show the welcome screen</button>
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
          </section>
          <section className="sec">
            <h2>About the data</h2>
            <p className="small">Railways, stations and towns: © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a>, ODbL, as of {region.osmDate ? new Date(region.osmDate).toLocaleDateString('en-US', { dateStyle: 'long' }) : 'an unknown date'}. Basemap: Protomaps. {Object.values(region.popSources).length > 0 && <>Town populations: {Object.values(region.popSources).join(', ')}{Object.values(region.popSources).every((l) => l.includes('Census')) ? ', public domain' : ''}, where available. </>} {region.places.filter((p) => p.est).length} towns have estimated populations. {hasTerrain && TERRAIN_SOURCE?.trim() !== 'aws' && TERRAIN_SOURCE?.trim() !== 'region' && <>Hillshade and 3D terrain: <a href="https://mapterhorn.com/attribution" target="_blank" rel="noopener">Mapterhorn</a>, from national elevation models such as USGS 3DEP and swisstopo's swissALTI3D, and Copernicus GLO-30 elsewhere. </>}{region.elevation && <>Elevations for costing and gradients: <a href="https://registry.opendata.aws/terrain-tiles" target="_blank" rel="noopener">AWS Terrain Tiles</a>, 3DEP data courtesy of the U.S. Geological Survey, with <a href="https://github.com/tilezen/joerd/blob/master/docs/attribution.md" target="_blank" rel="noopener">other sources credited here</a>. </>}{hasTerrain && (TERRAIN_SOURCE?.trim() === 'aws' || TERRAIN_SOURCE?.trim() === 'region') && !region.elevation && <>Terrain: <a href="https://registry.opendata.aws/terrain-tiles" target="_blank" rel="noopener">AWS Terrain Tiles</a>. </>}{region.profileSource && <>Seasonal profiles: FHWA traffic counts, a US government work. </>}<a href="https://github.com/patrickjohncollins/RailwayDevelopmentSimulator" target="_blank" rel="noopener">Source code</a>, AGPL-3.0.</p>
            {/* SVC-007, SVC-010: each agency's data under its own terms, never the project's licences */}
            {services.feeds.map((f) => <p className="small" key={f.id}>{f.name} services: {f.label} (<a href={f.terms} target="_blank" rel="noopener">terms</a>), timetable for {f.day ? `${f.day.slice(0, 4)}-${f.day.slice(4, 6)}-${f.day.slice(6)}` : 'an unknown day'}.</p>)}
            {services.feeds.length > 0 && <p className="small">These timetables are unofficial: they are not provided or endorsed by {services.feeds.map((f) => f.name).join(' or ')}, and are not under this project's licences. Check each agency's own timetable before you travel.</p>}
          </section>
        </div>}
      </aside>
      {welcome && <Welcome name={region.name} onStart={() => { load(blank()); setTab('lines'); closeWelcome(); }}
        onDraft={() => openDraft(-1, () => { setTab('results'); closeWelcome(); })} onClose={closeWelcome} />}
    </div>
  );
}

/** UI-013: the figures a player watches, along the top of the map. */
function Hud({ live, change, riders, capex, perTrip, updating, onOpen }: { live: boolean; change: boolean; riders: number; capex: number; perTrip: number; updating: Updating; onOpen(): void }) {
  const note = live ? updatingNote(updating) : '';
  const said = !live ? 'Draw a line to see results.' : WORLD ? `${money(capex)} to build. Riders come in the next stage.` // WLD-016
    : `${note ? note + ' ' : ''}${change && riders > 0 ? 'Plus ' : ''}${fmt(riders)} riders a day, ${money(capex)} to build, grade ${grade(perTrip)}.`;
  return <button className="hud" onClick={onOpen} aria-label={`Results: ${said} Open the Results tab`}>
    <span className="sr" aria-live="polite">{said}</span>
    {!live ? <span className="hudcell"><small>Results</small><b>Draw a line to see results</b></span> : WORLD ? <>
      <span className="hudcell"><small>Capital</small><b>{money(capex)}</b></span>
      <span className="hudcell"><small>Riders</small><b>next stage</b></span>
    </> : <>
      <span className="hudcell"><small>Riders{change && <span className="wide"> added</span>}</small><b className={riders > 0 ? 'up' : undefined}>{change && riders > 0 ? '+' : ''}{fmt(riders)}<em>/day</em></b></span>
      <span className="hudcell"><small>Capital</small><b>{money(capex)}</b></span>
      <span className="hudcell"><small>Cost<span className="wide"> per trip</span></small><b><span className="gr">{grade(perTrip)}</span>{perTrip < 0 ? 'fares cover it' : amount(perTrip, CURRENCY, 0)}</b></span>
 
      {note && <span className="hudcell updating"><small>{note}</small></span>}
    </>}
  </button>;
}

type Updating = false | 'baseline' | 'proposal';
/** WEB-031: what the scorecard is waiting for, in words; empty when it is up to date. */
const updatingNote = (u: Updating) => (u === 'baseline' ? 'Scoring today\u2019s services\u2026' : u === 'proposal' ? 'Updating\u2026' : '');

/** UI-014: the panel's four tabs, with arrow-key movement (WAI-ARIA tabs). */
function Tabs({ tab, onTab }: { tab: Tab; onTab(t: Tab): void }) {
  const key = (e: React.KeyboardEvent, i: number) => {
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    const t = TABS[(i + d + TABS.length) % TABS.length];
    onTab(t.id); document.getElementById('tabbtn-' + t.id)?.focus();
  };
  return <div className="tabs" role="tablist" aria-label="Panel">
    {TABS.map((t, i) => <button key={t.id} id={'tabbtn-' + t.id} role="tab" aria-selected={tab === t.id} aria-controls={'tab-' + t.id} tabIndex={tab === t.id ? 0 : -1} onClick={() => onTab(t.id)} onKeyDown={(e) => key(e, i)}>{t.label}</button>)}
  </div>;
}

/** UI-014: one row per line; choosing it opens the line card. */
function LineRow({ line: l, sel, riders, region, onOpen }: { line: Line; sel: boolean; riders: number; region: LoadedRegion; onOpen(): void }) {
  const a = analyzeLine(l, region), color = l.color || MODES[l.mode].col, w = warningSummary(l, a.segs), warn = !!w.text || w.spacing.length > 0;
  return <li><button className={'linerow' + (sel ? ' sel' : '')} onClick={onOpen} aria-current={sel || undefined} style={{ ['--lc' as string]: color }}>
    <i className="bar" />
    <span className="lr-main"><b>{l.name}{warn && <span className="warnmark" title={w.text ?? w.spacing[0]?.text}> ⚠</span>}</b>
      <span className="small">{MODES[l.mode].n} · {a.len.toFixed(0)} km · {Math.round(a.time)} min · every {l.hw} min</span></span>
    <span className="lr-num"><b>{fmt(riders)}</b><span className="small">/ day · {money(a.capex)}</span></span>
  </button></li>;
}

/** UI-023: what the next click does, on the map, while a line tool is active. */
function DrawBanner({ tool, line, onDone, onUndo }: { tool: Tool; line?: Line; onDone(): void; onUndo(): void }) {
  if (!line && !LINE_TOOL(tool)) return null;
  return <div className="banner" role="status">
    {line ? <><span><b>{line.name}</b>: {line.st.length} {line.st.length === 1 ? 'station' : 'stations'}. Click towns, stations or anywhere. Enter finishes, Backspace undoes.</span>
      <span className="row"><button onClick={onDone}>Done</button><button onClick={onUndo}>Undo station</button></span></>
      : <span>Click the map to start a {MODES[tool as ModeId].n.toLowerCase()} line. Escape returns to Select.</span>}
  </div>;
}

/** UI-019: the first-run screen. */
function Welcome({ name, onStart, onDraft, onClose }: { name: string; onStart(): void; onDraft(): void; onClose(): void }) {
  return <div className="welcome" role="dialog" aria-modal="true" aria-labelledby="welcome-h">
    <div className="welcomebox">
      <button className="x" aria-label="Close" onClick={onClose}>×</button>
      <h2 id="welcome-h">{WORLD ? 'Build a railway anywhere on Earth' : `Build a railway for ${name}`}</h2>
      <p>{WORLD ? 'Draw high speed, regional and tram lines anywhere on Earth. See their route, grades, tunnels, run times and costs, then share your proposal.' : 'Draw high speed, regional and tram lines on a real map. See what they cost, how long trips take and who would ride, then share your proposal.'}</p>
      <div className="row"><button className="primary" onClick={onStart}>Start drawing</button><button className="linkish" onClick={onDraft}>Open the Colorado statewide draft</button></div>
      <p className="small">Every cost and ridership figure is a placeholder estimate from the project's open specs, not an engineering study.</p>
    </div>
  </div>;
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


/** UI-015: the grouped legend, collapsible, closed at first on phones. */
function Legend({ spikes, onSpikes, existing, planned, shown }: { spikes: boolean; onSpikes(on: boolean): void; existing: { name: string; color?: string }[]; planned: boolean; shown: { name: string; color: string }[] }) {
  const [open, setOpen] = useState(() => !narrow());
  const dark = useDarkTheme(), S = spikeColors(dark); // UI-022: swatches follow the theme as it changes
  const groups = useMemo(() => legendGroups({ existing, planned, dark, shown }), [existing, planned, dark, shown]);
  return <div className={'legend' + (open ? ' open' : '')}>
    <button className="legendbtn" aria-expanded={open} aria-controls="legend-body" onClick={() => setOpen(!open)}>Legend {open ? '▾' : '▴'}</button>
    {open && <div id="legend-body" aria-label="Map legend">
      {groups.map((g) => <div key={g.title} className="lgroup"><h3>{g.title}</h3>{g.items.map((it) => <span key={it.label}><i className="sw" style={{ background: it.swatch }} />{it.label}</span>)}</div>)}
      {/* WEB-017 */}
      <label className="check spikes"><input type="checkbox" checked={spikes} onChange={(e) => onSpikes(e.target.checked)} /> Population spikes</label>
      {spikes && <><span><i className="sw" style={{ background: S.counted }} />Counted population</span><span><i className="sw" style={{ background: S.est }} />Estimated population</span>
        <span className="small">One spike per 20,000 people</span></>}
    </div>}
  </div>;
}

/** UI-001: the map tool bar, a column on the left (a row at the bottom on phones). Each button names its tool and key. */
function Toolbar({ tool, onPick }: { tool: Tool; onPick(t: Tool): void }) {
  return <div className="toolbar" role="toolbar" aria-label="Map tools" aria-orientation="vertical">
    {TOOLS.map((t) => <button key={t.id} aria-pressed={tool === t.id} title={`${t.label} (${t.key === 'Delete' ? 'Delete key' : t.key})`} onClick={() => onPick(t.id)} className={t.id === 'tram' || t.id === 'remove' ? 'grpend' : undefined}>
      {LINE_TOOL(t.id) && <i className={'sw mode-' + t.id} style={{ background: MODES[t.id].col }} />}
      <span>{t.id === 'hsr' ? 'High speed' : t.id === 'reg' ? 'Regional' : t.id === 'tram' ? 'Tram' : t.id === 'brt' ? 'BRT' : t.id === 'cable' ? 'Cable' : t.id === 'station' ? 'Station' : t.id === 'bend' ? 'Bend' : t.label}</span><kbd>{t.key === 'Delete' ? 'Del' : t.key}</kbd>
    </button>)}
  </div>;
}

/** UI-005: the line card, the one home for a line: figures, stations, warnings, profile, segments and actions. */
function LineCardView({ line: l, li, proposal, region, riders, onClose, onStation, onService, onChange, onExtend, onDelete, onLearn }: {
  line: Line; li: number; proposal: Proposal; region: LoadedRegion; riders: number; onClose(): void; onStation(k: string): void; onService(): void;
  onChange(f: (l: Line) => Line): void; onExtend(): void; onDelete(): void; onLearn(id: string): void;
}) {
  const [missed, setMissed] = useState<string[]>([]); // UI-027
  const a = analyzeLine(l, region), color = l.color || MODES[l.mode].col, comments = lineComments(l, proposal), dem = !!region.elevation;
  const ws = warningSummary(l, a.segs), all = lineWarnings(l, a.segs), steep = all.filter((w) => !w.text.startsWith('Stations '));
  const profile = dem ? lineProfile(l.st, a.segs) : null; // WEB-021
  const why = steep.length ? articleForWarning(ARTICLES, steep[0].text, l.mode) : null; // KB-007
  return <div className="card linecard" role="dialog" aria-label={`Line ${l.name}`} style={{ ['--lc' as string]: color }}>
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
    {/* UI-021: one sentence for the grade warnings, each segment behind a disclosure */}
    {ws.text && <div className="warnsum"><span>⚠ {ws.text}.</span>{why && <> <button className="kblink" onClick={() => onLearn(why.id)}>Why?</button></>}
      <details><summary>By segment</summary><ul>{steep.map((w, j) => <li key={j}>{w.from} to {w.to}: {w.text}</li>)}</ul></details></div>}
    {ws.spacing.map((w, j) => <p key={j} className="small warnline">⚠ {w.from} to {w.to}: {w.text}</p>)}
    <div className="row"><button onClick={onService}>Service plan</button><button onClick={onExtend}>Add stations at the end</button></div>
    <label className="small" htmlFor={`ln${li}`}>Line name</label>
    <input id={`ln${li}`} value={l.name} onChange={(e) => onChange((x) => ({ ...x, name: e.target.value.slice(0, 60) }))} />
    {/* UI-027, SIM-041: right of way, and redrawing the line along the region's railways */}
    <label className="small" htmlFor={`row${li}`}>Right of way</label>
    <div className="row">
      <select id={`row${li}`} value={l.row ?? 'auto'} onChange={(e) => { const v = e.target.value as RightOfWay; onChange((x) => { const { row: _r, ...rest } = x; return v === 'auto' ? rest : { ...rest, row: v }; }); }}>
        <option value="auto">Automatic (track within 200 m)</option>
        <option value="rail">On an existing railway</option>
        <option value="new">New alignment</option>
        <option value="road">Beside a road</option>
      </select>
      {!isUrban(l.mode) && <button onClick={() => { const r = followRailways(l, region); setMissed(r.missed); onChange(() => r.line); }}>Follow railways</button>}
    </div>
    {missed.length > 0 && <p className="small warnline">No railway to follow from {missed.join(', ')}; those segments keep their bend points.</p>}
    <div className="small mt">Stations</div>
    <ol className="cardstops">{l.st.map((s, i) => <li key={i}><button className="linkish" onClick={() => onStation(skey(s))}>{s.name}</button>{passes(l, i) && <span className="small"> (trains pass)</span>}</li>)}</ol>
    {profile && <Profile p={profile} color={color} maxGrade={MODES[l.mode].grade} />}
    <details className="segs"><summary>Segments, costs and grades</summary>
      <div className="scroll"><table><thead><tr><th>Segment</th><th>km</th><th>min</th><th>grade</th><th>tunnel</th>{dem && <th>viaduct</th>}<th>cost</th></tr></thead><tbody>
        {a.segs.map((s, j) => <tr key={j}><td>{l.st[j].name} to {l.st[j + 1].name}{s.ex > 0.4 && <span className="small"> (existing corridor)</span>}</td><td>{s.len.toFixed(0)}</td><td>{s.time.toFixed(0)}</td><td>{(s.grade * 100).toFixed(1)}%</td><td>{s.tunnel ? s.tunnel.toFixed(1) + ' km' : '–'}</td>{dem && <td>{s.viaduct ? s.viaduct.toFixed(1) + ' km' : '–'}</td>}<td>{money(s.cost)}</td></tr>)}
      </tbody></table></div>
      <p className="small">Round trip {Math.round(a.rt)} min, needs {a.fleet} trains ({money(a.trains)}). Stations {money(a.stations)}, track and structures {money(a.civil)}.</p>
    </details>
    {comments.length > 0 && <><div className="small mt">Comments</div>{comments.map((m, i) => <div className="cm" key={i}><b>{m.who}</b><div>{m.text}</div></div>)}</>}
    <div className="row mt"><button onClick={() => onChange(removeLastStation)}>Remove last station</button><button className="danger" onClick={onDelete}>Delete line</button></div>
  </div>;
}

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
      <div>Town centres within {c.catchment.radius} km<b>{c.catchment.towns ? fmt(c.catchment.covered) + ' people' : 'none'}</b></div>
      <div>Population the model uses<b>{fmt(c.catchment.model)}</b></div>
    </div>
    <p className="small">Trips count journeys between this station and others on your lines, both ways (SIM-011). The model population is this station's share of the towns around it, split with nearby stations by access time (SIM-034); the circle count adds up towns whose centre is inside the radius.</p>
    {c.comments.length > 0 && <><div className="small">Comments</div>{c.comments.map((m, i) => <div className="cm" key={i}><b>{m.who}</b><div>{m.text}</div></div>)}</>}
  </div>;
}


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
