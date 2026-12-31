import { Icon } from '../components/Icon';
import { Brand } from './Sidebar';

export function MobileHeader({ notificationCount = 0, onOpenSearch, onOpenNotifications }) {
  return (
    <header className="ad-mheader">
      <Brand compact />
      <button type="button" className="ad-iconbtn ad-iconbtn--dark" onClick={onOpenSearch} aria-label="Search members">
        <Icon name="search" />
      </button>
      <button
        type="button"
        className="ad-iconbtn ad-iconbtn--dark"
        onClick={onOpenNotifications}
        aria-label={notificationCount > 0 ? `Notifications, ${notificationCount} new` : 'Notifications'}
      >
        <Icon name="bell" />
        {notificationCount > 0 && <span className="ad-dot" aria-hidden="true" />}
      </button>
    </header>
  );
}
