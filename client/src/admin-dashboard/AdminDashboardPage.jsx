import { useCallback, useContext, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import GymContext from '../context/Gym/GymContext';
import { AdminLayout } from './layout/AdminLayout';
import { useDashboardData } from './hooks/useDashboardData';
import { KpiCard } from './components/KpiCard';
import { GrowthChart } from './components/GrowthChart';
import { SessionDonut } from './components/SessionDonut';
import { AgeBreakdown, MemberTypeCard } from './components/Breakdowns';
import { RequestsPanel } from './components/RequestsPanel';
import { ExpiringPanel } from './components/ExpiringPanel';
import { DashboardSkeleton, ErrorState, Toast } from './components/States';

function greeting(date = new Date()) {
  const h = date.getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

const todayLabel = () =>
  new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });

const ROUTES = {
  members: '/admin/membership/data',
  requests: '/admin/add/panel',
  feesPending: '/admin/membership/panel',
  subscriptionEnd: '/admin/membership/end',
  searchResult: '/admin/search/result',
  addMember: '/',
  login: '/admin',
};

/** Admin home preview, served at /admin/home/test. Redirects to login when there is no session. */
export default function AdminDashboardPage({ adminName = 'Admin' }) {
  const navigate = useNavigate();
  const { fetchSearchUser } = useContext(GymContext);
  const { data, status, error, retry, busyIds, actionError, dismissActionError, approve, reject, remind } =
    useDashboardData();

  useEffect(() => {
    if (!localStorage.getItem('gymdata')) navigate(ROUTES.login);
  }, [navigate]);

  useEffect(() => {
    document.title = 'Navyug Gym - Home';
  }, []);

  const handleLogout = useCallback(() => {
    localStorage.removeItem('gymdata');
    navigate(ROUTES.login);
  }, [navigate]);

  const handleSearch = useCallback(
    (query) => {
      const name = query.trim();
      if (!name) return navigate(ROUTES.members);
      fetchSearchUser(name);
      navigate(ROUTES.searchResult);
    },
    [fetchSearchUser, navigate],
  );

  // undefined (not null) while loading, so the layout's `badges = {}` default applies.
  const badges = data
    ? {
        requests: data.requests.count,
        expiring: data.expiring.count,
        members: data.members.total,
      }
    : undefined;

  return (
    <AdminLayout
      adminName={adminName}
      badges={badges}
      notificationCount={data ? data.requests.count : 0}
      onLogout={handleLogout}
      onSearch={handleSearch}
      onAddMember={() => navigate(ROUTES.addMember)}
      onOpenNotifications={() => navigate(ROUTES.requests)}
    >
      <div className="ad-pagehead">
        <div>
          <h1 className="ad-h1">Dashboard</h1>
          <p className="ad-pagehead__sub">
            <span className="ad-only-desktop">Welcome back, {adminName}. Here's your gym today, {todayLabel()}.</span>
            <span className="ad-only-mobile">{greeting()}, {adminName}</span>
          </p>
        </div>
        <button type="button" className="ad-btn ad-btn--primary ad-only-mobile" onClick={() => navigate(ROUTES.addMember)}>
          + Add member
        </button>
      </div>

      {status === 'loading' && <DashboardSkeleton />}
      {status === 'error' && !data && <ErrorState error={error} onRetry={retry} />}

      {data && (
        <>
          <section className="ad-grid ad-grid--kpi" aria-label="Key numbers">
            <KpiCard
              label="Total members"
              value={data.members.total}
              note={data.members.newThisMonth > 0 ? `+${data.members.newThisMonth} this month` : 'No new members this month'}
              noteTone={data.members.newThisMonth > 0 ? 'success' : 'muted'}
              icon="users"
              to={ROUTES.members}
              cta="View"
            />
            <KpiCard
              label="Membership requests"
              value={data.requests.count}
              note={data.requests.count > 0 ? 'Pending approval' : 'All caught up'}
              noteTone={data.requests.count > 0 ? 'brand' : 'muted'}
              icon="userPlus"
              tone="brand"
              to={ROUTES.requests}
              cta="Review"
            />
            <KpiCard
              label="Fees pending"
              value={data.fees.pendingAmountLabel}
              note={`From ${data.fees.pendingMembers} members`}
              noteTone={data.fees.pendingAmount > 0 ? 'warning' : 'muted'}
              icon="rupee"
              tone="warning"
              to={ROUTES.feesPending}
              cta="Collect"
            />
            <KpiCard
              label="Ending in 7 days"
              value={data.expiring.count}
              note="Send renewal reminders"
              icon="calendar"
              to={ROUTES.subscriptionEnd}
              cta="View"
            />
          </section>

          {/* Mobile puts the action list right after the KPIs; desktop shows charts first. */}
          <div className="ad-grid ad-grid--main">
            <RequestsPanel requests={data.requests} busyIds={busyIds} onApprove={approve} onReject={reject} />
            <GrowthChart data={data.growth} changePct={data.growthChangePct} />
            <SessionDonut sessions={data.sessions} />
            <div className="ad-stack ad-o-stack">
              <AgeBreakdown groups={data.ageGroups} />
              <MemberTypeCard members={data.members} />
            </div>
            <div className="ad-span-3 ad-o-expiring">
              <ExpiringPanel expiring={data.expiring} busyIds={busyIds} onRemind={remind} />
            </div>
          </div>
        </>
      )}

      <Toast message={actionError} onClose={dismissActionError} />
    </AdminLayout>
  );
}
