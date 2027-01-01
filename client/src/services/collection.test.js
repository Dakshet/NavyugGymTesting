import { PERIOD, getIstToday, getPeriodRange, listYears } from './collectionPeriod';
import { buildCollectionMessage } from './collectionMessage';

const TODAY = { year: 2027, month: 1 };
const sum = (entries, amount) => ({ entries, amount });

describe('getPeriodRange', () => {
    test.each([
        ['a month', { period: PERIOD.MONTH, year: 2026, month: 3 }, '2026-03-01', '2026-03-31', 'March 2026'],
        ['February of a leap year', { period: PERIOD.MONTH, year: 2028, month: 2 }, '2028-02-01', '2028-02-29', 'February 2028'],
        ['last month in January', { period: PERIOD.LAST_MONTH }, '2026-12-01', '2026-12-31', 'December 2026'],
        ['a year', { period: PERIOD.YEAR, year: 2023 }, '2023-01-01', '2023-12-31', 'the year 2023'],
        ['two dates', { period: PERIOD.DATES, from: '2026-07-20', to: '2026-12-20' }, '2026-07-20', '2026-12-20', '20 July 2026 to 20 December 2026'],
    ])('%s', (_, choice, from, to, title) => {
        expect(getPeriodRange(choice, TODAY)).toEqual({ from, to, title });
    });

    test('last month in the middle of the year', () => {
        expect(getPeriodRange({ period: PERIOD.LAST_MONTH }, { year: 2027, month: 7 })).toMatchObject({ from: '2027-06-01', to: '2027-06-30' });
    });

    test.each([[{ from: '', to: '' }], [{ from: '2026-07-20', to: '' }], [{ from: '2026-12-20', to: '2026-07-20' }]])('is null for %p', (dates) => {
        expect(getPeriodRange({ period: PERIOD.DATES, ...dates }, TODAY)).toBeNull();
    });
});

test('the month is the one in India', () => {
    expect(getIstToday(new Date('2026-12-31T19:00:00Z'))).toEqual({ year: 2027, month: 1 });
});

test('years start at 2023, newest first', () => {
    expect(listYears(2027)).toEqual([2027, 2026, 2025, 2024, 2023]);
});

describe('buildCollectionMessage', () => {
    test('a period of some months', () => {
        const report = {
            total: sum(3, 12000), newMembers: sum(2, 9000), renewals: sum(1, 3000),
            charges: [{ fee: 3000, ...sum(2, 6000) }, { fee: 6000, ...sum(1, 6000) }],
            months: [{ month: '2026-07', ...sum(1, 3000), renewals: 1 }, { month: '2026-08', ...sum(0, 0), renewals: 0 }, { month: '2026-09', ...sum(2, 9000), renewals: 0 }],
        };

        expect(buildCollectionMessage(report, '1 July 2026 to 30 September 2026')).toBe([
            'Dear Sir,', '',
            'Please find below the collection report for 1 July 2026 to 30 September 2026.', '',
            '*Total Entries:* 3',
            '*Total Amount Collected:* ₹12,000', '',
            '*New members:* 2 (₹9,000)',
            '*Renewals:* 1 (₹3,000)', '',
            '*Breakdown of Charges:*',
            '• 2 entries @ ₹3,000 = ₹6,000',
            '• 1 entry @ ₹6,000 = ₹6,000', '',
            '*Month-wise Collection:*',
            'July: 1 entry (1 renewal), ₹3,000',
            'August: 0 entries, ₹0',
            'September: 2 entries, ₹9,000',
            '*Grand Total: 3 entries, ₹12,000*', '',
            'Note: Counted by the date on which the fee was paid.', '',
            'Regards.',
        ].join('\n'));
    });

    test('one month has no month-wise part, and lakhs are written the Indian way', () => {
        const report = { total: sum(101, 303000), newMembers: sum(101, 303000), renewals: sum(0, 0), charges: [], months: [{ month: '2026-06', ...sum(101, 303000), renewals: 0 }] };
        const message = buildCollectionMessage(report, 'June 2026');

        expect(message).toContain('₹3,03,000');
        expect(message).not.toContain('Month-wise');
        expect(message).not.toContain('Breakdown');
    });

    test('names the year of each month when the period crosses a year', () => {
        const report = { total: sum(0, 0), newMembers: sum(0, 0), renewals: sum(0, 0), charges: [], months: [{ month: '2026-12', ...sum(0, 0), renewals: 0 }, { month: '2027-01', ...sum(0, 0), renewals: 0 }] };

        expect(buildCollectionMessage(report, 'x')).toContain('December 2026: 0 entries');
    });
});
