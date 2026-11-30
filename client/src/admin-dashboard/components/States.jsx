export function DashboardSkeleton() {
  return (
    <div className="ad-skeleton" aria-busy="true" aria-label="Loading dashboard">
      <div className="ad-grid ad-grid--kpi">
        {[0, 1, 2, 3].map((i) => <div key={i} className="ad-skel ad-skel--kpi" />)}
      </div>
      <div className="ad-grid ad-grid--main">
        <div className="ad-skel ad-skel--chart ad-span-2" />
        <div className="ad-skel ad-skel--chart" />
      </div>
    </div>
  );
}

export function ErrorState({ error, onRetry }) {
  const unauthorized = error?.status === 401 || error?.status === 403;
  return (
    <div className="ad-error" role="alert">
      <h2>{unauthorized ? 'Your session has expired' : "The dashboard didn't load"}</h2>
      <p>
        {unauthorized
          ? 'Log in again to see your gym data.'
          : 'Check that the server is running, then try again.'}
      </p>
      {!unauthorized && (
        <button type="button" className="ad-btn ad-btn--primary" onClick={onRetry}>Try again</button>
      )}
    </div>
  );
}

export function Toast({ message, onClose }) {
  if (!message) return null;
  return (
    <div className="ad-toast" role="status">
      <span>{message}</span>
      <button type="button" onClick={onClose} aria-label="Dismiss">×</button>
    </div>
  );
}
