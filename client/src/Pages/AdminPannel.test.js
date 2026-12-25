import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import AdminPannel from './AdminPannel';
import GymContext from '../context/Gym/GymContext';

const fetchFeesPendingData = jest.fn();
const setPendingData = jest.fn();
const aceeptMemberRequest = jest.fn();
const deleteMemberRequest = jest.fn();
const fetchUserImage = jest.fn();

const row = (id, name) => [name, `${name}@example.com`, '9000000001', 'Byculla Mumbai Maharashtra India', id, '05-11-2026', '05-11-2027', '2000-01-01', '26', 'O+', 'Morning', 'No', '6000', '', 'No', 'No', 'Online'];

const renderPanel = (pendingData) => render(
    <GymContext.Provider value={{ pendingData, setPendingData, fetchFeesPendingData, aceeptMemberRequest, deleteMemberRequest, fetchUserImage }}>
        <MemoryRouter initialEntries={['/admin/add/panel']}>
            <Routes>
                <Route path="/admin/add/panel" element={<AdminPannel />} />
                <Route path="/admin" element={<div>Login page</div>} />
            </Routes>
        </MemoryRouter>
    </GymContext.Provider>
);

beforeEach(() => {
    [fetchFeesPendingData, setPendingData, aceeptMemberRequest, deleteMemberRequest, fetchUserImage].forEach((fn) => fn.mockReset());
    localStorage.setItem('gymdata', 'token-123');
});

afterEach(() => localStorage.clear());

test('redirects to the login page without fetching when there is no token', async () => {
    localStorage.clear();

    renderPanel([]);

    expect(await screen.findByText('Login page')).toBeInTheDocument();
    expect(fetchFeesPendingData).not.toHaveBeenCalled();
});

test('fetches the pending applications once when a token exists and shows the loader meanwhile', () => {
    renderPanel([]);

    expect(fetchFeesPendingData).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Navyug Gym')).toBeInTheDocument();
    expect(screen.queryByText(/New Applications/)).not.toBeInTheDocument();
    expect(document.title).toBe('Navyug Gym - New Application Requests');
});

test('sentinel 1 shows the up-to-date message with a zero count', () => {
    renderPanel(1);

    expect(screen.getByText('New Applications (0)')).toBeInTheDocument();
    expect(screen.getByText("You're up to date! No new requests.")).toBeInTheDocument();
});

test('sentinel 0 (expired token) redirects to login and resets the list state', async () => {
    renderPanel(0);

    expect(await screen.findByText('Login page')).toBeInTheDocument();
    expect(setPendingData).toHaveBeenCalledWith(1);
});

test('lists every pending application with its count', () => {
    renderPanel([row('a', 'rahul'), row('b', 'priya')]);

    expect(screen.getByText('New Applications (2)')).toBeInTheDocument();
    expect(screen.getByText('Name: RAHUL')).toBeInTheDocument();
    expect(screen.getByText('Name: PRIYA')).toBeInTheDocument();
});

test('shows the stored fee and payment mode instead of asking for an amount', () => {
    renderPanel([row('file-a', 'rahul')]);

    // On the card and in the details popup
    expect(screen.getAllByText('Amount: ₹6000')).toHaveLength(2);
    expect(screen.getAllByText('Payment: Online')).toHaveLength(2);
    expect(screen.queryByLabelText('Amount')).not.toBeInTheDocument();
});

test.each([
    ['6000', 'Amount: ₹6000'],
    ['', 'Amount: From address'],
])('opening a card with stored fee "%s" shows the amount in the popup too', (storedAmount, expected) => {
    const application = row('file-a', 'rahul');
    application[12] = storedAmount;
    renderPanel([application]);

    userEvent.click(screen.getByText('Name: RAHUL'));

    expect(fetchUserImage).toHaveBeenCalledWith('file-a');
    // Once on the card and once in the popup
    expect(screen.getAllByText(expected)).toHaveLength(2);
});

test('approving sends only the member id, and only once while the request is running', async () => {
    let finish;
    aceeptMemberRequest.mockImplementation(() => new Promise((resolve) => { finish = resolve; }));
    renderPanel([row('file-a', 'rahul')]);

    userEvent.selectOptions(screen.getByLabelText('Paid Status:'), 'Yes');
    userEvent.click(screen.getByRole('button', { name: 'Submit' }));

    expect(screen.getByRole('button', { name: 'Submit' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Delete' })).toBeDisabled();
    expect(aceeptMemberRequest).toHaveBeenCalledTimes(1);
    expect(aceeptMemberRequest).toHaveBeenCalledWith('file-a');

    finish();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Submit' })).toBeEnabled());
});

test('does not approve a member marked as not paid', () => {
    renderPanel([row('file-a', 'rahul')]);

    userEvent.selectOptions(screen.getByLabelText('Paid Status:'), 'No');
    userEvent.click(screen.getByRole('button', { name: 'Submit' }));

    expect(aceeptMemberRequest).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent('Approve only after the payment is received.');
});

test('Delete removes the member by its file id', () => {
    renderPanel([row('file-a', 'rahul')]);

    userEvent.click(screen.getByRole('button', { name: 'Delete' }));

    expect(deleteMemberRequest).toHaveBeenCalledWith('file-a');
});
