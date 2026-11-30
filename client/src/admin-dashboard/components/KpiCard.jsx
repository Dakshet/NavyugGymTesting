import { Link } from 'react-router-dom';
import { Icon } from './Icon';

/**
 * tone: 'neutral' | 'brand' | 'warning'
 * The whole card is a link on mobile; on desktop the CTA text is shown too.
 */
export function KpiCard({ label, value, note, noteTone = 'muted', icon, tone = 'neutral', to, cta }) {
  return (
    <Link to={to} className="ad-kpi">
      <div className="ad-kpi__top">
        <span className="ad-kpi__label">{label}</span>
        <span className={`ad-kpi__icon ad-kpi__icon--${tone}`}>
          <Icon name={icon} size={18} />
        </span>
      </div>
      <div className="ad-kpi__value">{value}</div>
      <div className="ad-kpi__bottom">
        <span className={`ad-kpi__note ad-text--${noteTone}`}>{note}</span>
        {cta && <span className="ad-kpi__cta">{cta}</span>}
      </div>
    </Link>
  );
}
