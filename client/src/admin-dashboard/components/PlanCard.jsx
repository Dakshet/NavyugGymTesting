import { Link } from 'react-router-dom';

/** The gym's software subscription. variant: 'sidebar' (desktop) | 'banner' (mobile page). */
export function PlanCard({ plan, variant = 'sidebar' }) {
  const tone = plan.daysLeft <= 7 ? 'danger' : 'warning';
  return (
    <div className={`ad-plan ad-plan--${variant}`}>
      <div className="ad-plan__row">
        <span className="ad-plan__label">Software plan</span>
        <span className={`ad-plan__days ad-plan__days--${tone}`}>{plan.daysLeft} days left</span>
      </div>
      {variant === 'sidebar' && (
        <div
          className="ad-plan__track"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={plan.totalDays}
          aria-valuenow={plan.daysLeft}
          aria-label="Days left on plan"
        >
          <div className={`ad-plan__fill ad-plan__fill--${tone}`} style={{ width: `${plan.pctLeft}%` }} />
        </div>
      )}
      <Link to="/admin/plan" className="ad-plan__cta">Renew plan</Link>
    </div>
  );
}
