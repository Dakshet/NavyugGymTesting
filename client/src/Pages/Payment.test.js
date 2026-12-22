import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import Payment from './Payment';

const DETAILS = {
    status: 'pending',
    name: 'Rahul Sharma',
    amount: 6000,
    upiLink: 'upi://pay?pa=gym@testbank&am=6000.00',
    qrCode: 'data:image/png;base64,AAAA',
    whatsappLink: 'https://wa.me/919000000000?text=Hello',
};

const respondWith = (body, ok = true) => global.fetch.mockResolvedValue({ ok, json: async () => body });

const renderPayment = () => render(
    <MemoryRouter initialEntries={['/payment/abc.def']}>
        <Routes>
            <Route path="/payment/:token" element={<Payment />} />
            <Route path="/user/home" element={<div>Waiting page</div>} />
        </Routes>
    </MemoryRouter>
);

beforeEach(() => {
    global.fetch = jest.fn();
    jest.spyOn(console, 'error').mockImplementation(() => { });
});

afterEach(() => {
    delete global.fetch;
    jest.restoreAllMocks();
});

test('loads the payment by token and shows the amount, QR code and UPI button', async () => {
    respondWith({ success: true, Data: DETAILS });
    renderPayment();

    expect(await screen.findByText('₹6,000')).toBeInTheDocument();
    expect(global.fetch.mock.calls[0][0]).toBe('http://api.test/user/payment/abc.def');
    expect(screen.getByAltText(/QR code/)).toHaveAttribute('src', DETAILS.qrCode);
    expect(screen.getByRole('link', { name: 'Pay with UPI app' })).toHaveAttribute('href', DETAILS.upiLink);
});

test('the WhatsApp step appears only after "Are you paid?" and then leads to the welcome page', async () => {
    respondWith({ success: true, Data: DETAILS });
    renderPayment();
    await screen.findByText('₹6,000');
    expect(screen.queryByRole('link', { name: /WhatsApp/ })).not.toBeInTheDocument();

    userEvent.click(screen.getByRole('button', { name: 'Are you paid?' }));

    const whatsapp = screen.getByRole('link', { name: /WhatsApp/ });
    expect(whatsapp).toHaveAttribute('href', DETAILS.whatsappLink);
    expect(whatsapp).toHaveAttribute('target', '_blank');
    userEvent.click(whatsapp);
    expect(await screen.findByText('Waiting page')).toBeInTheDocument();
});

test('an approved member sees a confirmation and no QR code', async () => {
    respondWith({ success: true, Data: { status: 'accepted', name: 'Rahul Sharma' } });
    renderPayment();

    expect(await screen.findByText(/membership is approved/i)).toBeInTheDocument();
    expect(screen.queryByAltText(/QR code/)).not.toBeInTheDocument();
});

test('shows the server message for an invalid link', async () => {
    respondWith({ success: false, Error: 'This payment link is invalid or has expired.' }, false);
    renderPayment();

    expect(await screen.findByRole('alert')).toHaveTextContent('This payment link is invalid or has expired.');
});

test('a network error can be retried', async () => {
    global.fetch.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    renderPayment();
    expect(await screen.findByRole('alert')).toHaveTextContent('Network error, please try again.');

    respondWith({ success: true, Data: DETAILS });
    userEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByText('₹6,000')).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
});
