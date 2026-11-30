import { useMemo } from 'react';
import { Panel, EmptyState } from './Panel';

const W = 600;
const H = 230;
const PAD = { top: 30, right: 40, bottom: 30, left: 44 };

// Rounds the axis to ~3–4 clean steps of 1/2/5 × 10^n (e.g. 120–180 in steps of 20).
export function niceRange(values) {
  const min = Math.min(...values);
  const max = Math.max(...values);
  const rough = Math.max(max - min, 1) / 3;
  const mag = Math.pow(10, Math.floor(Math.log10(rough)));
  const step = [1, 2, 5, 10].map((m) => m * mag).find((s) => s >= rough);
  const lo = Math.floor(min / step) * step;
  const hi = Math.ceil(max / step) * step;
  return { lo, hi: hi === lo ? lo + step : hi, step };
}

/** Dependency-free SVG line chart. Swap for Recharts only if you need tooltips/zoom. */
export function GrowthChart({ data = [], changePct }) {
  const chart = useMemo(() => {
    if (data.length < 2) return null;
    const { lo, hi, step } = niceRange(data.map((d) => d.count));
    const innerW = W - PAD.left - PAD.right;
    const innerH = H - PAD.top - PAD.bottom;
    const x = (i) => PAD.left + (i / (data.length - 1)) * innerW;
    const y = (v) => PAD.top + innerH - ((v - lo) / (hi - lo)) * innerH;
    const points = data.map((d, i) => ({ ...d, x: x(i), y: y(d.count) }));
    const line = points.map((p) => `${p.x},${p.y}`).join(' ');
    const area = `M${points[0].x} ${y(lo)} L${line.replace(/ /g, ' L')} L${points[points.length - 1].x} ${y(lo)} Z`;
    const ticks = [];
    for (let v = lo; v <= hi; v += step) ticks.push({ v, y: y(v) });
    return { points, line, area, ticks };
  }, [data]);

  const first = data[0];
  const last = data[data.length - 1];

  return (
    <Panel
      title="Member growth"
      subtitle={`Active members, last ${data.length} months`}
      headingId="ad-growth"
      className="ad-span-2 ad-o-growth"
      action={
        changePct != null && (
          <span className={`ad-pill ${changePct >= 0 ? 'ad-pill--success' : 'ad-pill--danger'}`}>
            {changePct >= 0 ? '+' : ''}{changePct}% since {first?.label}
          </span>
        )
      }
    >
      {!chart ? (
        <EmptyState>Growth appears once there are two months of data.</EmptyState>
      ) : (
        <svg
          className="ad-chart"
          viewBox={`0 0 ${W} ${H}`}
          role="img"
          aria-label={`Active members went from ${first.count} in ${first.label} to ${last.count} in ${last.label}`}
        >
          {chart.ticks.map((t) => (
            <g key={t.v}>
              <line x1={PAD.left} x2={W - PAD.right} y1={t.y} y2={t.y} className="ad-chart__grid" />
              <text x={PAD.left - 10} y={t.y + 4} textAnchor="end" className="ad-chart__axis">{t.v}</text>
            </g>
          ))}
          {chart.points.map((p) => (
            <text key={p.label} x={p.x} y={H - 8} textAnchor="middle" className="ad-chart__axis">{p.label}</text>
          ))}
          <path d={chart.area} className="ad-chart__area" />
          <polyline points={chart.line} className="ad-chart__line" />
          {chart.points.map((p, i) => (
            <circle key={p.label} cx={p.x} cy={p.y} r={i === chart.points.length - 1 ? 5 : 4} className="ad-chart__dot" />
          ))}
          <text x={chart.points.at(-1).x} y={chart.points.at(-1).y - 12} textAnchor="middle" className="ad-chart__value">
            {last.count}
          </text>
        </svg>
      )}
    </Panel>
  );
}
