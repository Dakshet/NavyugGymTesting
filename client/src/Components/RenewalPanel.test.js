import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import GymContext from '../context/Gym/GymContext';
import AdminPannel from '../Pages/AdminPannel';
import SearchBarModal from './SearchBarModal';
import RenewalPanel from './RenewalPanel';

const RENEWAL = {
    canRenew: true, isRequested: false, requestedOn: null, paymentMode: null, endDate: '30-12-2026', daysLeft: 4, opensOn: '25-12-2026',
    daysUntilOpen: 0, newStart: '30-12-2026', newEnd: '30-12-2027', amount: 3000, qrCode: 'data:image/png;base64,AAAA',
};
const MEMBER = ['rahul sharma', 'r@example.com', '9000000001', 'Apna Boys Hostel', 'm1', '30-12-2025', '30-12-2026', '2000-01-01', '26', 'O+', 'Morning', 'Yes', '2000', 'Admin', 'No', 'No', 'Online', 'UPI', '30-12-2025', '28-12-2026'];

const context = {
    imageBase64: '', fetchUserImage: jest.fn(), setPendingData: jest.fn(), fetchFeesPendingData: jest.fn(),
    fetchRenewal: jest.fn(), renewMember: jest.fn(), cancelRenewalRequest: jest.fn(), applyRenewal: jest.fn(),
};
const onClose = jest.fn();

const renderWith = (element, value = context) => render(
    <GymContext.Provider value={value}>
        <MemoryRouter initialEntries={['/panel']}>
            <Routes>
                <Route path="/panel" element={element} />
                <Route path="/admin" element={<div>Login page</div>} />
            </Routes>
        </MemoryRouter>
    </GymContext.Provider>
);
const renderPanel = (renewal) => {
    context.fetchRenewal.mockResolvedValue({ data: { ...RENEWAL, ...renewal } });
    return renderWith(<RenewalPanel memberId="m1" onClose={onClose} />);
};
const click = async (name) => userEvent.click(await screen.findByRole('button', { name }));

beforeEach(() => {
    [...Object.values(context), onClose].forEach((fn) => fn.mockReset?.());
    localStorage.setItem('gymdata', 'token-123');
});

afterEach(() => localStorage.clear());

test('shows the new dates and fee, and choosing UPI shows the QR without saving anything', async () => {
    renderPanel();

    await click('Pay using UPI');

    expect(screen.getByRole('region', { name: 'Renew membership' })).toHaveTextContent('New start30-12-2026New end30-12-2027Fee₹3,000');
    expect(screen.getByAltText(/QR code/)).toHaveAttribute('src', RENEWAL.qrCode);
    expect(context.renewMember).not.toHaveBeenCalled();
});

test.each([
    ['Pay using UPI', 'UPI payment received, renew', 'UPI'],
    ['Pay offline (cash)', 'Cash received, renew', 'Cash'],
])('%s renews only after the payment is confirmed', async (choose, confirm, method) => {
    const member = [...MEMBER];
    context.renewMember.mockResolvedValue({ data: { member, newEnd: '30-12-2027', isReceiptSent: true } });
    const { unmount } = renderPanel();

    await click(choose);
    await click(confirm);

    expect(await screen.findByRole('status')).toHaveTextContent('Membership renewed till 30-12-2027. Receipt sent by email.');
    expect(context.renewMember).toHaveBeenCalledTimes(1);
    expect(context.renewMember).toHaveBeenCalledWith('m1', method, '30-12-2026');
    // The card would disappear with the message, so the lists wait until the popup closes
    expect(context.applyRenewal).not.toHaveBeenCalled();
    await click('OK');
    expect(onClose).toHaveBeenCalled();
    unmount();
    expect(context.applyRenewal).toHaveBeenCalledWith('m1', member);
});

test('cash shows no QR, and the method can be changed', async () => {
    renderPanel();

    await click('Pay offline (cash)');
    expect(screen.queryByAltText(/QR code/)).not.toBeInTheDocument();
    await click('Change payment method');

    expect(screen.getByRole('button', { name: 'Pay using UPI' })).toBeInTheDocument();
});

test('the buttons are disabled while the renewal is being saved', async () => {
    context.renewMember.mockReturnValue(new Promise(() => { }));
    renderPanel();
    await click('Pay offline (cash)');
    await click('Cash received, renew');

    screen.getAllByRole('button').forEach((button) => expect(button).toBeDisabled());
});

test('tells the admin when the receipt was not sent', async () => {
    context.renewMember.mockResolvedValue({ data: { member: MEMBER, newEnd: '30-12-2027', isReceiptSent: false } });
    renderPanel();
    await click('Pay offline (cash)');
    await click('Cash received, renew');

    expect(await screen.findByRole('status')).toHaveTextContent('The receipt email could not be sent.');
});

test('tells the admin when the payment is missing from the collection report', async () => {
    context.renewMember.mockResolvedValue({ data: { member: MEMBER, newEnd: '30-12-2027', isReceiptSent: true, isPaymentSaved: false } });
    renderPanel();
    await click('Pay offline (cash)');
    await click('Cash received, renew');

    expect(await screen.findByRole('status')).toHaveTextContent('The payment is not in the collection report yet.');
});

test('a refused renewal shows the reason and leaves the lists alone', async () => {
    context.renewMember.mockResolvedValue({ error: 'This member is already renewed till 30-12-2027.' });
    const { unmount } = renderPanel();
    await click('Pay offline (cash)');
    await click('Cash received, renew');

    expect(await screen.findByRole('alert')).toHaveTextContent('already renewed till 30-12-2027');
    unmount();
    expect(context.applyRenewal).not.toHaveBeenCalled();
});

test('more than five days left: shows the date and no buttons', async () => {
    renderPanel({ canRenew: false, opensOn: '14-01-2027', daysUntilOpen: 19, qrCode: null });

    expect(await screen.findByText(/Can't renew yet/)).toHaveTextContent("Can't renew yet. You can renew from 14-01-2027 (after 19 days).");
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
});

test('an expired login goes to the login page', async () => {
    context.fetchRenewal.mockResolvedValue({ error: 'expired', isExpired: true });
    renderWith(<RenewalPanel memberId="m1" onClose={onClose} />);

    expect(await screen.findByText('Login page')).toBeInTheDocument();
});

describe('a renewal asked for on the website', () => {
    const REQUESTED = { isRequested: true, requestedOn: '28-12-2026', paymentMode: 'Online' };

    test.each([
        ['Online', 'UPI payment received, renew'],
        ['Offline', 'Cash received, renew'],
    ])('goes straight to the confirmation for %s', async (paymentMode, confirm) => {
        renderPanel({ ...REQUESTED, paymentMode });

        expect(await screen.findByRole('button', { name: confirm })).toBeInTheDocument();
        expect(screen.getByText(/Asked to renew on/)).toHaveTextContent('28-12-2026');
        expect(screen.queryByAltText(/QR code/)).not.toBeInTheDocument();
    });

    test('"Not paid" removes the request and not the member', async () => {
        context.cancelRenewalRequest.mockResolvedValue({ data: 'Renewal request removed.' });
        const { unmount } = renderPanel(REQUESTED);

        await click('Not paid, remove request');

        expect(await screen.findByRole('status')).toHaveTextContent('The member is not deleted.');
        expect(context.renewMember).not.toHaveBeenCalled();
        unmount();
        expect(context.applyRenewal).toHaveBeenCalledWith('m1', null);
    });

    test('is listed with a Renewal label and no Delete button, and opens the renew section', async () => {
        context.fetchRenewal.mockResolvedValue({ data: { ...RENEWAL, ...REQUESTED } });
        renderWith(<AdminPannel />, { ...context, pendingData: [MEMBER] });

        expect(screen.getByText('Renewal')).toBeInTheDocument();
        expect(screen.getByText('Current address: Apna Boys Hostel')).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument();
        expect(context.fetchRenewal).not.toHaveBeenCalled();

        await click('Check and renew');

        expect(await screen.findByRole('button', { name: 'UPI payment received, renew' })).toBeInTheDocument();
        expect(context.fetchRenewal).toHaveBeenCalledWith('m1');
    });
});

test('the member popup offers no renewal for an application that is not approved', async () => {
    const applicant = [...MEMBER];
    applicant[11] = 'No';
    renderWith(<SearchBarModal data={applicant} dateDiff={3} openSearchBarModal setOpenSearchBarModal={() => { }} />);

    await waitFor(() => expect(context.fetchUserImage).toHaveBeenCalled());
    expect(context.fetchRenewal).not.toHaveBeenCalled();
    expect(screen.queryByText('Renew membership')).not.toBeInTheDocument();
});
