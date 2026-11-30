/**
 * Turns the raw API summary into display-ready data.
 * Pure functions only, so they are easy to unit test.
 *
 * Expected API response (GET /user/admin/dashboard-summary):
 * {
 *   members:   { total, insiders, outsiders, newThisMonth },
 *   sessions:  { morning, evening },
 *   ageGroups: [{ label: "15 to 19", count: 66 }, ...],
 *   growth:    [{ month: "2026-06", count: 128 }, ...]   // oldest → newest
 *   requests:  { count, items: [{ id, name, phone, batch, plan, requestedAt }] },
 *   fees:      { pendingAmount, pendingMembers },
 *   expiring:  { count, items: [{ id, name, endsAt }] },
 *   plan:      { daysLeft, totalDays }
 * }
 */

const DAY_MS = 24 * 60 * 60 * 1000;

const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);

export const percent = (part, total) => (total > 0 ? Math.round((part / total) * 100) : 0);

export const initials = (name = '') =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');

// "9876544521" → "98XXX X4521" — admins rarely need the full number on a dashboard.
export const maskPhone = (phone = '') => {
  const digits = String(phone).replace(/\D/g, '');
  if (digits.length < 6) return digits;
  return `${digits.slice(0, 2)}XXX X${digits.slice(-4)}`;
};

const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});
export const formatINR = (amount) => inrFormatter.format(num(amount));

const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
export function relativeTime(date, now = new Date()) {
  const diffMs = new Date(date).getTime() - now.getTime();
  const mins = Math.round(diffMs / 60000);
  if (Math.abs(mins) < 60) return rtf.format(mins, 'minute');
  const hours = Math.round(mins / 60);
  if (Math.abs(hours) < 24) return rtf.format(hours, 'hour');
  return rtf.format(Math.round(hours / 24), 'day');
}

const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

export function endsIn(endsAt, now = new Date()) {
  const days = Math.round((startOfDay(new Date(endsAt)) - startOfDay(now)) / DAY_MS);
  if (days < 0) return { label: 'Ended', urgency: 'critical', days };
  if (days === 0) return { label: 'Ends today', urgency: 'critical', days };
  if (days === 1) return { label: 'Ends tomorrow', urgency: 'critical', days };
  return { label: `Ends in ${days} days`, urgency: days <= 3 ? 'warning' : 'normal', days };
}

export const monthLabel = (yyyyMm) => {
  const [y, m] = String(yyyyMm).split('-').map(Number);
  if (!y || !m) return String(yyyyMm);
  return new Date(y, m - 1, 1).toLocaleString('en-IN', { month: 'short' });
};

export function mapDashboard(raw = {}, now = new Date()) {
  const m = raw.members ?? {};
  const total = num(m.total);
  const insiders = num(m.insiders);
  const outsiders = num(m.outsiders);

  const morning = num(raw.sessions?.morning);
  const evening = num(raw.sessions?.evening);
  const sessionTotal = morning + evening;

  const ageGroups = (raw.ageGroups ?? []).map((g) => ({
    label: g.label,
    count: num(g.count),
    pct: percent(num(g.count), total),
  }));

  const growth = (raw.growth ?? []).map((g) => ({ label: monthLabel(g.month), count: num(g.count) }));
  const first = growth[0]?.count;
  const last = growth[growth.length - 1]?.count;
  const growthChangePct = growth.length > 1 && first > 0 ? Math.round(((last - first) / first) * 100) : null;

  const daysLeft = num(raw.plan?.daysLeft);
  const totalDays = num(raw.plan?.totalDays) || 30;

  return {
    members: {
      total,
      insiders,
      outsiders,
      newThisMonth: num(m.newThisMonth),
      insiderPct: percent(insiders, insiders + outsiders),
      outsiderPct: percent(outsiders, insiders + outsiders),
    },
    sessions: {
      morning,
      evening,
      total: sessionTotal,
      morningPct: percent(morning, sessionTotal),
      eveningPct: percent(evening, sessionTotal),
    },
    ageGroups,
    growth,
    growthChangePct,
    requests: {
      count: num(raw.requests?.count),
      items: (raw.requests?.items ?? []).map((r) => ({
        id: r.id,
        name: r.name,
        initials: initials(r.name),
        phoneMasked: maskPhone(r.phone),
        batch: r.batch,
        plan: r.plan,
        requestedLabel: r.requestedAt ? relativeTime(r.requestedAt, now) : '',
      })),
    },
    fees: {
      pendingAmount: num(raw.fees?.pendingAmount),
      pendingAmountLabel: formatINR(raw.fees?.pendingAmount),
      pendingMembers: num(raw.fees?.pendingMembers),
    },
    expiring: {
      count: num(raw.expiring?.count),
      items: (raw.expiring?.items ?? []).map((e) => ({
        id: e.id,
        name: e.name,
        initials: initials(e.name),
        ...endsIn(e.endsAt, now),
      })),
    },
    plan: {
      daysLeft,
      totalDays,
      pctLeft: Math.min(100, percent(daysLeft, totalDays)),
    },
  };
}
