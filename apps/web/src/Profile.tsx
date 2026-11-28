// WEB-021: elevation profile of the selected line, from SIM-022's segment profiles.
import type { LineProfile } from './lib/terrain.ts';

const W = 320, H = 150, L = 38, R = 8, T = 10, B = 30;

export function Profile({ p, color, maxGrade }: { p: LineProfile; color: string; maxGrade: number }) {
  const xMax = p.x[p.x.length - 1] || 1;
  const lo = Math.min(...p.ground, ...p.track), hi = Math.max(...p.ground, ...p.track);
  const yLo = Math.floor(lo / 100) * 100, yHi = Math.max(yLo + 100, Math.ceil(hi / 100) * 100);
  const sx = (x: number) => L + (x / xMax) * (W - L - R), sy = (y: number) => T + (1 - (y - yLo) / (yHi - yLo)) * (H - T - B);
  const pts = (ys: number[]) => p.x.map((x, i) => `${sx(x).toFixed(1)},${sy(ys[i]).toFixed(1)}`).join(' ');
  const ground = `${sx(0)},${H - B} ${pts(p.ground)} ${sx(xMax)},${H - B}`;
  // Tunnel and viaduct stretches as runs of consecutive points of the same kind.
  const spans: { kind: string; a: number; b: number }[] = [];
  p.kind.forEach((k, i) => {
    if (k === 'surface' || i === 0) return;
    const last = spans[spans.length - 1];
    if (last && last.kind === k && last.b === i - 1) last.b = i; else spans.push({ kind: k, a: i - 1, b: i });
  });
  // Station names that fit: the first and last always, others only with room on both sides.
  const labels: { i: number; x: number; name: string }[] = [], room = 70 * xMax / (W - L - R), lastX = p.stations[p.stations.length - 1].x;
  p.stations.forEach((s, i) => {
    const isEnd = i === 0 || i === p.stations.length - 1, prev = labels[labels.length - 1];
    if (isEnd || ((!prev || s.x - prev.x >= room) && lastX - s.x >= room)) labels.push({ i, x: s.x, name: s.name });
  });
  const over = p.maxGrade > maxGrade + 1e-9;
  return (
    <figure className="profile">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Elevation profile, ${Math.round(lo)} to ${Math.round(hi)} m over ${xMax.toFixed(0)} km`}>
        <polygon points={ground} style={{ fill: 'var(--hill)' }} />
        {spans.map((s, i) => <polyline key={i} points={p.x.slice(s.a, s.b + 1).map((x, j) => `${sx(x).toFixed(1)},${sy(p.track[s.a + j]).toFixed(1)}`).join(' ')}
          fill="none" style={{ stroke: 'var(--ink)' }} strokeWidth={s.kind === 'tunnel' ? 6 : 7} strokeOpacity={s.kind === 'tunnel' ? 0.25 : 0.9} />)}
        <polyline points={pts(p.track)} fill="none" stroke={color} strokeWidth="2" />
        {[yLo, yHi].map((y) => <text key={y} x={L - 4} y={sy(y) + 4} textAnchor="end" fontSize="10" style={{ fill: 'var(--quiet)' }}>{y.toLocaleString('en-US')}</text>)}
        {p.stations.map((s, i) => <line key={i} x1={sx(s.x)} x2={sx(s.x)} y1={T} y2={H - B} style={{ stroke: 'var(--quiet)' }} strokeOpacity="0.35" />)}
        {labels.map((s) => <text key={s.i} x={sx(s.x)} y={H - B + 12} fontSize="10" style={{ fill: 'var(--ink)' }}
          textAnchor={s.i === 0 ? 'start' : s.i === p.stations.length - 1 ? 'end' : 'middle'}>{s.name.length > 14 ? s.name.slice(0, 13) + '…' : s.name}</text>)}
      </svg>
      <figcaption className="small">
        Height in metres over {xMax.toFixed(0)} km. Largest grade {(p.maxGrade * 100).toFixed(1)}%{over ? `, over the ${(maxGrade * 100).toFixed(1)}% limit` : ` (limit ${(maxGrade * 100).toFixed(1)}%)`}.
        {spans.some((s) => s.kind === 'tunnel') && ' Faded: tunnel.'}{spans.some((s) => s.kind === 'viaduct') && ' Dark: viaduct.'} Placeholder model, see SIM-022.
      </figcaption>
    </figure>
  );
}
