import { Panel, PanelLink, EmptyState } from './Panel';
import { useMediaQuery, DESKTOP_QUERY } from '../hooks/useMediaQuery';

function BatchPill({ batch }) {
  const tone = batch?.toLowerCase() === 'morning' ? 'brand' : 'neutral';
  return <span className={`ad-pill ad-pill--${tone}`}>{batch}</span>;
}

function Actions({ request, busy, onApprove, onReject, block }) {
  return (
    <div className={`ad-actions ${block ? 'ad-actions--block' : ''}`}>
      <button type="button" className="ad-btn ad-btn--outline" disabled={busy} onClick={() => onReject(request.id)}>
        Reject
      </button>
      <button type="button" className="ad-btn ad-btn--dark" disabled={busy} onClick={() => onApprove(request.id)}>
        {busy ? 'Saving…' : 'Approve'}
      </button>
    </div>
  );
}

export function RequestsPanel({ requests, busyIds, onApprove, onReject, maxItems }) {
  const isDesktop = useMediaQuery(DESKTOP_QUERY);
  const limit = maxItems ?? (isDesktop ? 5 : 3);
  const items = requests.items.slice(0, limit);

  return (
    <Panel
      flush
      className="ad-span-2 ad-o-requests"
      title="Membership requests"
      subtitle={requests.count > 0 ? `${requests.count} waiting for approval` : 'All caught up'}
      headingId="ad-requests"
      action={requests.count > 0 && <PanelLink to="/admin/add/panel">View all</PanelLink>}
    >
      {items.length === 0 ? (
        <EmptyState>No new requests. New sign-ups from the website will appear here.</EmptyState>
      ) : isDesktop ? (
        <div className="ad-table-wrap">
          <table className="ad-table">
            <thead>
              <tr>
                <th scope="col">Name</th>
                <th scope="col">Phone</th>
                <th scope="col">Batch</th>
                <th scope="col">Plan</th>
                <th scope="col">Requested</th>
                <th scope="col" className="ad-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {items.map((r) => (
                <tr key={r.id}>
                  <td>
                    <div className="ad-person">
                      <span className="ad-avatar ad-avatar--soft" aria-hidden="true">{r.initials}</span>
                      <span className="ad-person__name">{r.name}</span>
                    </div>
                  </td>
                  <td className="ad-text--secondary">{r.phoneMasked}</td>
                  <td><BatchPill batch={r.batch} /></td>
                  <td className="ad-text--secondary">{r.plan}</td>
                  <td className="ad-text--muted">{r.requestedLabel}</td>
                  <td className="ad-right">
                    <Actions request={r} busy={busyIds.has(r.id)} onApprove={onApprove} onReject={onReject} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <ul className="ad-cardlist">
          {items.map((r) => (
            <li key={r.id} className="ad-reqcard">
              <div className="ad-person">
                <span className="ad-avatar ad-avatar--soft" aria-hidden="true">{r.initials}</span>
                <div className="ad-person__body">
                  <span className="ad-person__name">{r.name}</span>
                  <span className="ad-text--muted ad-small">{r.plan}, {r.requestedLabel}</span>
                </div>
                <BatchPill batch={r.batch} />
              </div>
              <Actions block request={r} busy={busyIds.has(r.id)} onApprove={onApprove} onReject={onReject} />
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
