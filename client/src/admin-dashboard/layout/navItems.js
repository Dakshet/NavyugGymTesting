// Single source of truth for admin navigation (sidebar + mobile tabs).
// Paths match the routes registered in src/App.js.
export const NAV_SECTIONS = [
  {
    title: 'Overview',
    items: [{ to: '/admin/home/test', label: 'Dashboard', shortLabel: 'Home', icon: 'dashboard', end: true }],
  },
  {
    title: 'Members',
    items: [
      { to: '/admin/add/panel', label: 'Membership requests', shortLabel: 'Requests', icon: 'userPlus', badgeKey: 'requests', badgeTone: 'danger' },
      { to: '/admin/membership/data', label: 'Members data', shortLabel: 'Members', icon: 'users', countKey: 'members' },
      { to: '/admin/membership/panel', label: 'Membership status', shortLabel: 'Status', icon: 'checkCircle' },
      { to: '/admin/membership/end', label: 'Subscription end', shortLabel: 'Ending', icon: 'calendar', badgeKey: 'expiring', badgeTone: 'warning' },
    ],
  },
];

// Mobile bottom bar: every destination fits (max 5 tabs for thumb reach), so there is no "More" tab.
export const MOBILE_TABS = [
  '/admin/home/test',
  '/admin/add/panel',
  '/admin/membership/data',
  '/admin/membership/panel',
  '/admin/membership/end',
];
