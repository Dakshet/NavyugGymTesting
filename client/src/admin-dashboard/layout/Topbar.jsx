import { useState } from 'react';
import { Icon } from '../components/Icon';

export function Topbar({ adminName, notificationCount = 0, onSearch, onAddMember, onOpenNotifications }) {
  const [query, setQuery] = useState('');

  const submit = (e) => {
    e.preventDefault();
    const q = query.trim();
    if (q) onSearch?.(q);
  };

  return (
    <header className="ad-topbar">
      <form className="ad-search" role="search" onSubmit={submit}>
        <Icon name="search" size={17} />
        <label htmlFor="ad-search-input" className="ad-sr-only">Search members</label>
        <input
          id="ad-search-input"
          type="search"
          placeholder="Search members by name or phone"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          autoComplete="off"
        />
      </form>

      <div className="ad-topbar__actions">
        <button
          type="button"
          className="ad-iconbtn"
          onClick={onOpenNotifications}
          aria-label={notificationCount > 0 ? `Notifications, ${notificationCount} new` : 'Notifications'}
        >
          <Icon name="bell" />
          {notificationCount > 0 && <span className="ad-dot" aria-hidden="true" />}
        </button>

        <button type="button" className="ad-btn ad-btn--primary" onClick={onAddMember}>
          <Icon name="plus" size={16} strokeWidth={2.5} />
          Add member
        </button>

        <div className="ad-profile">
          <span className="ad-avatar" aria-hidden="true">{adminName?.[0]?.toUpperCase() ?? 'A'}</span>
          <span className="ad-profile__text">
            <strong>{adminName}</strong>
            <small>Admin</small>
          </span>
        </div>
      </div>
    </header>
  );
}
