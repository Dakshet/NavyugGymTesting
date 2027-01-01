import React from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import GymContext from '../context/Gym/GymContext';
import CollectionReport from './CollectionReport';

const fetchCollectionReport = jest.fn();
const cancelApproval = jest.fn();
const context = { fetchCollectionReport, cancelApproval };
const sum = (entries, amount) => ({ entries, amount });

const REPORT = {
    total: sum(2, 9000), newMembers: sum(1, 3000), renewals: sum(1, 6000),
    charges: [{ fee: 3000, ...sum(1, 3000) }, { fee: 6000, ...sum(1, 6000) }],
    months: [{ month: '2027-01', ...sum(2, 9000), renewals: 1 }],
    payments: [
        { memberId: 'a', date: '05-01-2027', name: 'rahul sharma', type: 'New', amount: 3000, method: 'Cash', approvedBy: 'Gym Owner', canCancel: true },
        { memberId: 'b', date: '02-01-2027', name: 'neha rao', type: 'Renewal', amount: 6000, method: '', approvedBy: 'Gym Owner', canCancel: false },
    ],
    unreadable: 0,
    recordsFrom: '01-12-2025',
};
const EMPTY = { ...REPORT, total: sum(0, 0), newMembers: sum(0, 0), renewals: sum(0, 0), charges: [], payments: [] };

const renderPage = () => render(
    <GymContext.Provider value={context}>
        <MemoryRouter initialEntries={['/admin/collection']}>
            <Routes>
                <Route path="/admin/collection" element={<CollectionReport />} />
                <Route path="/admin" element={<div>Login page</div>} />
            </Routes>
        </MemoryRouter>
    </GymContext.Provider>
);
const click = (name) => userEvent.click(screen.getByRole('button', { name }));

beforeEach(() => {
    jest.useFakeTimers('modern').setSystemTime(new Date('2027-01-10T10:00:00Z'));
    localStorage.setItem('gymdata', 'token-123');
    fetchCollectionReport.mockReset().mockResolvedValue({ data: REPORT });
    cancelApproval.mockReset().mockResolvedValue({ data: 'ok' });
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: jest.fn().mockResolvedValue() } });
    jest.spyOn(console, 'error').mockImplementation(() => { });
});

afterEach(() => {
    localStorage.clear();
    jest.useRealTimers();
});

test('opens with the current month', async () => {
    renderPage();

    expect(await screen.findByRole('heading', { name: 'Collection for January 2027' })).toBeInTheDocument();
    expect(fetchCollectionReport).toHaveBeenCalledWith('2027-01-01', '2027-01-31');
    expect(screen.getByText('Total collected').nextSibling).toHaveTextContent('₹9,000');
    expect(screen.getByText('Renewals', { selector: 'dt' }).nextSibling).toHaveTextContent('1₹6,000');
});

test('asks for March, last month, the year 2023 and 20 July to 20 December', async () => {
    renderPage();
    await screen.findByText('Total collected');

    userEvent.selectOptions(screen.getByLabelText('Month'), 'March');
    userEvent.selectOptions(screen.getByLabelText('Year'), '2026');
    await waitFor(() => expect(fetchCollectionReport).toHaveBeenLastCalledWith('2026-03-01', '2026-03-31'));

    click('Last month');
    await waitFor(() => expect(fetchCollectionReport).toHaveBeenLastCalledWith('2026-12-01', '2026-12-31'));

    click('Year');
    userEvent.selectOptions(screen.getByLabelText('Year'), '2023');
    await waitFor(() => expect(fetchCollectionReport).toHaveBeenLastCalledWith('2023-01-01', '2023-12-31'));

    click('From - To');
    const before = fetchCollectionReport.mock.calls.length;
    fireEvent.change(screen.getByLabelText('From'), { target: { value: '2026-07-20' } });
    expect(screen.getByText('Choose both dates to see the report.')).toBeInTheDocument();
    expect(fetchCollectionReport).toHaveBeenCalledTimes(before);
    fireEvent.change(screen.getByLabelText('To'), { target: { value: '2026-12-20' } });

    expect(await screen.findByRole('heading', { name: 'Collection for 20 July 2026 to 20 December 2026' })).toBeInTheDocument();
    expect(fetchCollectionReport).toHaveBeenLastCalledWith('2026-07-20', '2026-12-20');
});

test('explains dates in the wrong order and asks nothing', async () => {
    renderPage();
    await screen.findByText('Total collected');
    click('From - To');
    const before = fetchCollectionReport.mock.calls.length;

    fireEvent.change(screen.getByLabelText('From'), { target: { value: '2026-12-20' } });
    fireEvent.change(screen.getByLabelText('To'), { target: { value: '2026-07-20' } });

    expect(screen.getByRole('alert')).toHaveTextContent('The From date must be before the To date.');
    expect(fetchCollectionReport).toHaveBeenCalledTimes(before);
});

test('a slow answer for the earlier choice does not replace the newer one', async () => {
    let answerFirst;
    fetchCollectionReport.mockReturnValueOnce(new Promise((resolve) => { answerFirst = resolve; }));
    renderPage();

    click('Last month');
    await screen.findByRole('heading', { name: 'Collection for December 2026' });
    answerFirst({ data: EMPTY });

    await waitFor(() => expect(screen.getByText('Total collected').nextSibling).toHaveTextContent('₹9,000'));
    expect(screen.queryByRole('heading', { name: 'Collection for January 2027' })).not.toBeInTheDocument();
});

test('Copy report copies the message', async () => {
    renderPage();
    await screen.findByText('Total collected');

    click('Copy report');

    expect(await screen.findByRole('button', { name: 'Copied' })).toBeInTheDocument();
    const text = navigator.clipboard.writeText.mock.calls[0][0];
    expect(text).toContain('collection report for January 2027');
    expect(text).toContain('*Total Amount Collected:* ₹9,000');
    expect(text).not.toMatch(/rahul/i);
});

test('shows the text to copy by hand when the browser refuses', async () => {
    navigator.clipboard.writeText.mockRejectedValue(new Error('denied'));
    renderPage();
    await screen.findByText('Total collected');

    click('Copy report');

    expect((await screen.findByRole('textbox')).value).toContain('*Total Entries:* 2');
});

test('an empty period says where the records start', async () => {
    fetchCollectionReport.mockResolvedValue({ data: EMPTY });
    renderPage();

    expect(await screen.findByText('No payments in this period. The records start on 01-12-2025.')).toBeInTheDocument();
});

test('warns when some lines could not be read', async () => {
    fetchCollectionReport.mockResolvedValue({ data: { ...REPORT, unreadable: 1 } });
    renderPage();

    expect(await screen.findByRole('alert')).toHaveTextContent('1 line in the Payments sheet could not be read');
});

test('shows the error of the server and tries again', async () => {
    fetchCollectionReport.mockResolvedValueOnce({ error: 'The payment records could not be read. Please try again.' });
    renderPage();

    expect(await screen.findByRole('alert')).toHaveTextContent('could not be read');
    click('Try again');
    expect(await screen.findByText('Total collected')).toBeInTheDocument();
});

test.each([['without a login', () => localStorage.clear()], ['with an expired login', () => fetchCollectionReport.mockResolvedValue({ error: 'x', isExpired: true })]])('goes to the login page %s', async (_, prepare) => {
    prepare();
    renderPage();

    expect(await screen.findByText('Login page')).toBeInTheDocument();
});

describe('the payments list', () => {
    test('can show only the new members or only the renewals', async () => {
        renderPage();
        await screen.findByText('Total collected');
        expect(screen.getByRole('button', { name: 'All (2)' })).toHaveAttribute('aria-pressed', 'true');
        expect(screen.getByText('2 payments, ₹9,000')).toBeInTheDocument();

        click('Renewals (1)');
        expect(screen.getByText('1 renewal, ₹6,000')).toBeInTheDocument();
        expect(screen.getByText('neha rao')).toBeInTheDocument();
        expect(screen.queryByText('rahul sharma')).not.toBeInTheDocument();

        click('New (1)');
        expect(screen.getByText('1 new member, ₹3,000')).toBeInTheDocument();
        expect(screen.queryByText('neha rao')).not.toBeInTheDocument();

        click('Copy report');
        expect(navigator.clipboard.writeText.mock.calls[0][0]).toContain('*Total Entries:* 2');
        expect(await screen.findByRole('button', { name: 'Copied' })).toBeInTheDocument();
    });

    test('says so when there are no renewals', async () => {
        fetchCollectionReport.mockResolvedValue({ data: { ...REPORT, payments: REPORT.payments.slice(0, 1) } });
        renderPage();
        await screen.findByText('Total collected');

        click('Renewals (0)');

        expect(screen.getByText('No renewals in this period.')).toBeInTheDocument();
    });

    test('changing the filter closes an open question', async () => {
        renderPage();
        await screen.findByText('Total collected');
        click('Approved by mistake: rahul sharma');

        click('Renewals (1)');
        click('All (2)');

        expect(screen.queryByText(/Are you sure/)).not.toBeInTheDocument();
        expect(cancelApproval).not.toHaveBeenCalled();
    });
});

describe('Approved by mistake', () => {
    test('is offered only where the server allows it, asks first, then reloads the report', async () => {
        renderPage();
        await screen.findByText('Total collected');
        expect(screen.getAllByRole('button', { name: /^Approved by mistake/ })).toHaveLength(1);

        click('Approved by mistake: rahul sharma');
        expect(cancelApproval).not.toHaveBeenCalled();
        fetchCollectionReport.mockResolvedValue({ data: EMPTY });
        click('Yes, cancel the approval');

        expect(await screen.findByText(/No payments in this period/)).toBeInTheDocument();
        expect(cancelApproval).toHaveBeenCalledTimes(1);
        expect(cancelApproval).toHaveBeenCalledWith('a');
    });

    test('Keep it changes nothing', async () => {
        renderPage();
        await screen.findByText('Total collected');

        click('Approved by mistake: rahul sharma');
        click('Keep it');

        expect(cancelApproval).not.toHaveBeenCalled();
        expect(screen.queryByText(/Are you sure/)).not.toBeInTheDocument();
    });

    test('cannot be sent twice, and shows why it failed', async () => {
        let finish;
        cancelApproval.mockReturnValue(new Promise((resolve) => { finish = resolve; }));
        renderPage();
        await screen.findByText('Total collected');
        click('Approved by mistake: rahul sharma');

        click('Yes, cancel the approval');
        expect(screen.getByRole('button', { name: 'Yes, cancel the approval' })).toBeDisabled();
        finish({ error: 'This payment is already cancelled or the member was removed.' });

        const box = screen.getByRole('group', { name: 'Cancel the approval of rahul sharma' });
        expect(await within(box).findByRole('alert')).toHaveTextContent('already cancelled');
    });
});
