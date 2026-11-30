import { NavLink } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { MOBILE_TABS, NAV_SECTIONS } from './navItems';

const ALL_ITEMS = NAV_SECTIONS.flatMap((s) => s.items);

export function BottomNav({ badges = {} }) {
  const tabs = MOBILE_TABS.map((to) => ALL_ITEMS.find((i) => i.to === to)).filter(Boolean);

  return (
    <nav className="ad-bottomnav" aria-label="Admin">
      {tabs.map((item) => {
        const badge = item.badgeKey ? badges[item.badgeKey] : null;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) => `ad-tab ${isActive ? 'is-active' : ''}`}
          >
            <Icon name={item.icon} size={22} />
            <span>{item.shortLabel ?? item.label}</span>
            {badge > 0 && (
              <span className="ad-tab__badge" aria-label={`${badge} pending`}>{badge > 99 ? '99+' : badge}</span>
            )}
          </NavLink>
        );
      })}
    </nav>
  );
}
