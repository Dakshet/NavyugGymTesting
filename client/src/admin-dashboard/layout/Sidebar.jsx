import { NavLink } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { PlanCard } from '../components/PlanCard';
import { NAV_SECTIONS } from './navItems';

export function Brand({ compact = false }) {
  return (
    <div className={`ad-brand ${compact ? 'ad-brand--compact' : ''}`}>
      <span className="ad-brand__mark" aria-hidden="true">N</span>
      <span className="ad-brand__name">NAVYUG GYM</span>
    </div>
  );
}

export function Sidebar({ badges = {}, plan, onLogout }) {
  return (
    <nav className="ad-sidebar" aria-label="Admin">
      <Brand />

      {NAV_SECTIONS.map((section) => (
        <div className="ad-sidebar__section" key={section.title}>
          <div className="ad-sidebar__title">{section.title}</div>
          {section.items.map((item) => {
            const badge = item.badgeKey ? badges[item.badgeKey] : null;
            const count = item.countKey ? badges[item.countKey] : null;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) => `ad-navlink ${isActive ? 'is-active' : ''}`}
              >
                <Icon name={item.icon} />
                <span className="ad-navlink__label">{item.label}</span>
                {badge > 0 && (
                  <span className={`ad-badge ad-badge--${item.badgeTone}`} aria-label={`${badge} pending`}>
                    {badge}
                  </span>
                )}
                {count != null && <span className="ad-navlink__count">{count}</span>}
              </NavLink>
            );
          })}
        </div>
      ))}

      <div className="ad-sidebar__footer">
        {plan && <PlanCard plan={plan} variant="sidebar" />}
        <button type="button" className="ad-navlink ad-navlink--button" onClick={onLogout}>
          <Icon name="logout" />
          <span className="ad-navlink__label">Log out</span>
        </button>
      </div>
    </nav>
  );
}
