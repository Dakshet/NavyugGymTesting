import { Panel, PanelLink, EmptyState } from './Panel';

export function ExpiringPanel({ expiring, busyIds, onRemind }) {
  return (
    <Panel
      flush
      title="Memberships ending soon"
      subtitle="Next 7 days"
      headingId="ad-expiring"
      action={expiring.count > 0 && <PanelLink to="/admin/membership/end">View all</PanelLink>}
    >
      {expiring.items.length === 0 ? (
        <EmptyState>No memberships end in the next 7 days.</EmptyState>
      ) : (
        <ul className="ad-expiring">
          {expiring.items.map((e) => {
            const busy = busyIds.has(e.id);
            return (
              <li key={e.id}>
                <span className="ad-avatar ad-avatar--soft" aria-hidden="true">{e.initials}</span>
                <div className="ad-person__body">
                  <span className="ad-person__name">{e.name}</span>
                  <span className={`ad-small ad-urgency--${e.urgency}`}>{e.label}</span>
                </div>
                <button
                  type="button"
                  className="ad-btn ad-btn--outline ad-btn--sm"
                  disabled={busy || e.reminded}
                  onClick={() => onRemind(e.id)}
                >
                  {e.reminded ? 'Reminded' : busy ? 'Sending…' : 'Remind'}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}
