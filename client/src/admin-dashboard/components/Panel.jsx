import { Link } from 'react-router-dom';

export function Panel({ title, subtitle, action, flush = false, className = '', children, headingId }) {
  return (
    <section className={`ad-panel ${flush ? 'ad-panel--flush' : ''} ${className}`} aria-labelledby={headingId}>
      {(title || action) && (
        <div className="ad-panel__head">
          <div>
            <h2 id={headingId} className="ad-panel__title">{title}</h2>
            {subtitle && <p className="ad-panel__subtitle">{subtitle}</p>}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function PanelLink({ to, children }) {
  return <Link className="ad-link" to={to}>{children}</Link>;
}

export function EmptyState({ children }) {
  return <p className="ad-empty">{children}</p>;
}
