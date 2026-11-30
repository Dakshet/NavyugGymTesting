import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';
import { MobileHeader } from './MobileHeader';
import { BottomNav } from './BottomNav';
import '../AdminDashboard.css';

/**
 * Shell for every admin page. Desktop (>=1024px): sidebar + top bar.
 * Mobile: dark header + bottom tab bar. Switching is pure CSS, so there is
 * no layout flash on first render.
 */
export function AdminLayout({
  adminName,
  badges,
  plan,
  notificationCount,
  onLogout,
  onSearch,
  onAddMember,
  onOpenNotifications,
  children,
}) {
  return (
    <div className="ad-root">
      <a href="#ad-main" className="ad-skip">Skip to content</a>
      <Sidebar badges={badges} plan={plan} onLogout={onLogout} />

      <div className="ad-shell">
        <Topbar
          adminName={adminName}
          notificationCount={notificationCount}
          onSearch={onSearch}
          onAddMember={onAddMember}
          onOpenNotifications={onOpenNotifications}
        />
        <MobileHeader
          notificationCount={notificationCount}
          onOpenSearch={() => onSearch?.('')}
          onOpenNotifications={onOpenNotifications}
        />
        <main id="ad-main" className="ad-main">{children}</main>
        <BottomNav badges={badges} />
      </div>
    </div>
  );
}
