// Shared helpers for the interface prototypes (decision 0067). Plain script: the build inlines it after the engine.
const REGION = COLORADO, TOWNS = REGION.places, TOWN = Object.fromEntries(TOWNS.map(t => [t.id, t])), EXIST = REGION.railways;
// The sketch region's projection, as in prototype/src/app.html: 1000 units of x span 3.8 degrees of longitude.
const X = lon => (lon + 108) / 3.8 * 1000, Y = lat => (40.85 - lat) * 340;
const LON = x => x / 1000 * 3.8 - 108, LAT = y => 40.85 - y / 340;
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const fmt = n => Math.round(n).toLocaleString('en-US');
const money = m => m >= 1000 ? '$' + (m / 1000).toFixed(m >= 10000 ? 0 : 1) + 'B' : '$' + Math.round(m) + 'M';
const clone = o => JSON.parse(JSON.stringify(o));
const T = id => ({ id, name: TOWN[id].n, lon: TOWN[id].lon, lat: TOWN[id].lat });
const F = (name, lon, lat) => ({ name, lon, lat });
const PALETTE = {
  hsr: ['#d0103a', '#a3123f', '#e2543a'], reg: ['#1f5fbf', '#0f7fa3', '#4b4fc4'], tram: ['#178a5c', '#5c8a17', '#0f8a85'],
  brt: ['#c25e00', '#a86b00', '#b8471b'], cable: ['#7c3aed', '#9d4edd', '#6d28d9'],
};
const MODE_HINT = { hsr: 'Cities, 300 km/h', reg: 'Towns, 130 km/h', tram: 'Streets, 50 km/h', brt: 'Bus lanes, 80 km/h', cable: 'Slopes, 30 km/h' };
const MODE_KEY = { hsr: 'H', reg: 'R', tram: 'T', brt: 'B', cable: 'C' };
const SAMPLES = [
  { name: 'I-70 Mountain Rail', author: 'Sample', lines: [
    { name: 'Denver to Breckenridge', mode: 'reg', hw: 60, hours: 18, st: ['den', 'gol', 'ids', 'geo', 'sil', 'fri', 'bre'].map(T) },
    { name: 'Summit to Vail Valley', mode: 'reg', hw: 60, hours: 18, st: ['fri', 'cop', 'vai', 'avo'].map(T) },
    { name: 'Summit County tram', mode: 'tram', hw: 15, hours: 18, st: ['bre', 'fri', 'sil', 'key'].map(T) }], comments: [] },
  { name: 'Front Range high speed', author: 'Sample', lines: [
    { name: 'Front Range HSR', mode: 'hsr', hw: 30, hours: 18, st: ['foc', 'lon', 'bou', 'den', 'cas', 'cos', 'pue'].map(T) },
    { name: 'Greeley commuter', mode: 'reg', hw: 60, hours: 18, st: ['gre', 'den'].map(T) }], comments: [] },
  { name: 'Colfax tram', author: 'Sample', lines: [
    { name: 'Colfax Avenue tram', mode: 'tram', hw: 8, hours: 20, st: [F('Lakewood stop', -105.08, 39.74), F('Sheridan', -105.05, 39.74), T('den'), F('Capitol Hill', -104.95, 39.74), F('Colorado Blvd', -104.92, 39.74), F('Yosemite', -104.88, 39.74), T('aur')] }], comments: [] },
];
function colorize(p) { const n = {}; p.lines.forEach(l => { n[l.mode] = (n[l.mode] || 0); l.color = l.color || PALETTE[l.mode][n[l.mode]++ % 3]; }); return p; }
// Scores the proposal's drawn lines with the engine. The prototypes score the proposal alone, on the sketch region.
function score(lines) {
  const live = lines.filter(l => l.st.length > 1);
  const R = network(live, { ski: false }, REGION);
  const riders = new Map(); live.forEach((l, i) => riders.set(l, R.lineRiders[i]));
  return { R, live, riders, grade: live.length ? grade(R.perTrip) : '–' };
}
// Riders boarding at each station key, from the trip pairs.
function boardings(R) { const m = new Map(); for (const p of R.pairs) { for (const s of [p.a, p.b]) { const k = skey(s); m.set(k, (m.get(k) || 0) + p.T / 2); } } return m; }
function nearestTown(x, y, tol) { let best = null, bd = tol; for (const t of TOWNS) { const d = Math.hypot(X(t.lon) - x, Y(t.lat) - y); if (d < bd) { bd = d; best = t; } } return best; }
const pathD = pts => pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('');
const stPts = l => l.st.map(s => [X(s.lon), Y(s.lat)]);
function terrainSvg() {
  return COLORADO_RANGES.map(([x, y, sx, sy, h]) => { const cx = X(x), cy = Y(y), rx = sx / 3.8 * 1000, ry = sy * 340;
    return [2.2, 1.5, 1.0, 0.55].map((k, i) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx * k}" ry="${ry * k}" class="contour c${i}" opacity="${(0.25 + i * 0.12) * (0.5 + h * 0.5)}"/>`).join(''); }).join('');
}
function existingSvg() {
  return EXIST.map(e => `<path d="${pathD(e.p.map(p => [X(p[0]), Y(p[1])]))}" class="ex ex-${e.k}"><title>${esc(e.n)}</title></path>`).join('');
}
// Pan and zoom an SVG by changing its viewBox. Returns the view state, a setter, and a converter from client to map units.
function panZoom(svg, vb, onChange) {
  const set = () => { if (svg.clientWidth) vb.h = vb.w * svg.clientHeight / svg.clientWidth; svg.setAttribute('viewBox', `${vb.x} ${vb.y} ${vb.w} ${vb.h}`); onChange && onChange(); };
  const toMap = (cx, cy) => { const p = svg.createSVGPoint(); p.x = cx; p.y = cy; return p.matrixTransform(svg.getScreenCTM().inverse()); };
  svg.addEventListener('wheel', e => { e.preventDefault(); const p = toMap(e.clientX, e.clientY), k = Math.exp(e.deltaY * 0.0015);
    const w = Math.min(1600, Math.max(60, vb.w * k)), f = w / vb.w; vb.x = p.x - (p.x - vb.x) * f; vb.y = p.y - (p.y - vb.y) * f; vb.w = w; vb.h *= f; set(); }, { passive: false });
  let drag = null;
  svg.addEventListener('pointerdown', e => { if (e.button !== 0 || e.target.closest('[data-nopan]')) return; drag = { x: e.clientX, y: e.clientY, vx: vb.x, vy: vb.y, moved: false }; });
  window.addEventListener('pointermove', e => { if (!drag) return; const s = vb.w / svg.clientWidth, dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (Math.hypot(dx, dy) > 4) drag.moved = true; if (drag.moved) { vb.x = drag.vx - dx * s; vb.y = drag.vy - dy * s; set(); } });
  window.addEventListener('pointerup', () => { svg.dataset.dragged = drag && drag.moved ? '1' : ''; drag = null; });
  window.addEventListener('resize', set); set();
  return { set, toMap };
}
// A way back to the comparison page when a prototype is opened on its own (the comparison page loads them with ?hub).
if (!/[?&]hub\b/.test(location.search)) {
  const a = document.createElement('a');
  a.href = 'index.html'; a.textContent = 'All prototypes';
  a.style.cssText = 'position:fixed;top:10px;left:50%;transform:translateX(-50%);z-index:99;background:#1f2a2e;color:#fff;font:600 13px system-ui,sans-serif;padding:6px 14px;border-radius:99px;text-decoration:none;box-shadow:0 1px 4px rgba(0,0,0,.25)';
  document.body.append(a);
}
