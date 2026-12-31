import { mapDashboard, maskPhone, initials, endsIn, percent, formatINR } from './mapDashboard';

const NOW = new Date(2026, 10, 9, 22, 0); // 9 Nov 2026, 10 pm

describe('helpers', () => {
  test('percent guards divide-by-zero', () => {
    expect(percent(5, 0)).toBe(0);
    expect(percent(92, 172)).toBe(53);
  });

  test('maskPhone hides the middle digits', () => {
    expect(maskPhone('9876544521')).toBe('98XXX X4521');
    expect(maskPhone('+91 98765 44521')).toBe('91XXX X4521');
    expect(maskPhone('')).toBe('');
  });

  test('initials uses first two words', () => {
    expect(initials('rohan patil')).toBe('RP');
    expect(initials('  Sneha  ')).toBe('S');
    expect(initials('A B C')).toBe('AB');
  });

  test('endsIn labels and urgency', () => {
    expect(endsIn(new Date(2026, 10, 10), NOW)).toMatchObject({ label: 'Ends tomorrow', urgency: 'critical' });
    expect(endsIn(new Date(2026, 10, 12), NOW)).toMatchObject({ label: 'Ends in 3 days', urgency: 'warning' });
    expect(endsIn(new Date(2026, 10, 15), NOW)).toMatchObject({ label: 'Ends in 6 days', urgency: 'normal' });
    expect(endsIn(new Date(2026, 10, 1), NOW)).toMatchObject({ label: 'Ended', urgency: 'critical' });
  });

  test('formatINR uses Indian grouping', () => {
    expect(formatINR(118500)).toBe('₹1,18,500');
  });
});

describe('mapDashboard', () => {
  test('maps the real Navyug numbers', () => {
    const d = mapDashboard(
      {
        members: { total: 172, insiders: 158, outsiders: 14, newThisMonth: 12 },
        sessions: { morning: 92, evening: 80 },
        ageGroups: [{ label: '20 to 29', count: 92 }],
        growth: [{ month: '2026-06', count: 128 }, { month: '2026-11', count: 172 }],
        plan: { daysLeft: 21, totalDays: 30 },
      },
      NOW,
    );
    expect(d.members.insiderPct).toBe(92);
    expect(d.sessions.morningPct).toBe(53);
    expect(d.ageGroups[0].pct).toBe(53);
    expect(d.growthChangePct).toBe(34);
    expect(d.growth.map((g) => g.label)).toEqual(['Jun', 'Nov']);
    expect(d.plan.pctLeft).toBe(70);
  });

  test('survives an empty or partial response', () => {
    const d = mapDashboard({}, NOW);
    expect(d.members.total).toBe(0);
    expect(d.requests.items).toEqual([]);
    expect(d.growthChangePct).toBeNull();
    expect(d.fees.pendingAmountLabel).toBe('₹0');
  });
});
