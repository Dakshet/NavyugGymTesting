import { Panel } from './Panel';

const R = 64;
const C = 2 * Math.PI * R;

export function SessionDonut({ sessions }) {
  const { morning, evening, total, morningPct, eveningPct } = sessions;
  const morningLen = total > 0 ? (morning / total) * C : 0;

  return (
    <Panel title="Session split" subtitle="Members by batch" headingId="ad-sessions" className="ad-donut-panel ad-o-donut">
      <div className="ad-donut">
        <svg width="170" height="170" viewBox="0 0 170 170" role="img" aria-label={`Morning ${morning}, evening ${evening}`}>
          <circle cx="85" cy="85" r={R} className="ad-donut__track" />
          <circle
            cx="85"
            cy="85"
            r={R}
            className="ad-donut__value"
            strokeDasharray={`${morningLen} ${C}`}
            transform="rotate(-90 85 85)"
          />
          <text x="85" y="84" textAnchor="middle" className="ad-donut__total">{total}</text>
          <text x="85" y="104" textAnchor="middle" className="ad-donut__caption">members</text>
        </svg>
      </div>
      <ul className="ad-legend">
        <li><span className="ad-swatch ad-swatch--brand" />Morning<b>{morning}</b><span className="ad-legend__pct">{morningPct}%</span></li>
        <li><span className="ad-swatch ad-swatch--ink" />Evening<b>{evening}</b><span className="ad-legend__pct">{eveningPct}%</span></li>
      </ul>
    </Panel>
  );
}
