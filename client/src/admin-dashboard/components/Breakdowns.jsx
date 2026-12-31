import { Panel } from './Panel';

export function AgeBreakdown({ groups }) {
  return (
    <Panel title="Members by age" headingId="ad-age">
      <ul className="ad-bars">
        {groups.map((g) => (
          <li key={g.label}>
            <div className="ad-bars__row">
              <span>{g.label}</span>
              <span><b>{g.count}</b> <span className="ad-text--muted">({g.pct}%)</span></span>
            </div>
            <div className="ad-bars__track" role="img" aria-label={`${g.label}: ${g.count} members`}>
              <div className="ad-bars__fill" style={{ width: `${g.pct}%` }} />
            </div>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

export function MemberTypeCard({ members }) {
  const { insiders, outsiders, insiderPct, outsiderPct } = members;
  return (
    <Panel title="Member type" headingId="ad-type">
      <div className="ad-split" role="img" aria-label={`${insiders} insiders, ${outsiders} outsiders`}>
        <div className="ad-split__ink" style={{ width: `${insiderPct}%` }} />
        <div className="ad-split__brand" style={{ width: `${outsiderPct}%` }} />
      </div>
      <div className="ad-statpair">
        <div><strong>{insiders}</strong><span>Insiders</span></div>
        <div><strong>{outsiders}</strong><span>Outsiders</span></div>
      </div>
    </Panel>
  );
}
