import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import GymContext from '../context/Gym/GymContext';
import AdminDashboardPage from './AdminDashboardPage';
import { MOBILE_TABS, NAV_SECTIONS } from './layout/navItems';

const fetchSearchUser = jest.fn();

function renderPage() {
  return render(
    <GymContext.Provider value={{ fetchSearchUser }}>
      <MemoryRouter initialEntries={['/admin/home/test']}>
        <Routes>
          <Route path="/admin/home/test" element={<AdminDashboardPage />} />
          <Route path="/admin" element={<div>login page</div>} />
          <Route path="/admin/membership/data" element={<div>members page</div>} />
          <Route path="/admin/search/result" element={<div>search page</div>} />
          <Route path="/" element={<div>signup page</div>} />
        </Routes>
      </MemoryRouter>
    </GymContext.Provider>,
  );
}

beforeEach(() => {
  localStorage.clear();
  fetchSearchUser.mockClear();
});

describe('AdminDashboardPage', () => {
  test('redirects to the admin login when there is no session token', async () => {
    renderPage();
    expect(await screen.findByText('login page')).toBeInTheDocument();
  });

  test('renders the dashboard with sample data when logged in', async () => {
    localStorage.setItem('gymdata', 'token');
    renderPage();

    expect(await screen.findByText('Total members')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /total members.*172/i })).toHaveAttribute('href', '/admin/membership/data');
    expect(document.title).toBe('Navyug Gym - Home');
  });

  test('logout clears the token and returns to the admin login', async () => {
    localStorage.setItem('gymdata', 'token');
    renderPage();
    await screen.findByText('Total members');

    userEvent.click(screen.getByRole('button', { name: /log out/i }));

    expect(await screen.findByText('login page')).toBeInTheDocument();
    expect(localStorage.getItem('gymdata')).toBeNull();
  });

  test('searching runs the existing user search and opens the results page', async () => {
    localStorage.setItem('gymdata', 'token');
    renderPage();
    await screen.findByText('Total members');

    const box = screen.getAllByRole('searchbox')[0];
    userEvent.type(box, '  rohan {enter}');

    await waitFor(() => expect(fetchSearchUser).toHaveBeenCalledWith('rohan'));
    expect(await screen.findByText('search page')).toBeInTheDocument();
  });
});

describe('navigation config', () => {
  const registeredRoutes = [
    '/admin/home/test',
    '/admin/add/panel',
    '/admin/membership/data',
    '/admin/membership/panel',
    '/admin/membership/end',
  ];

  test('every nav item points at a route registered in App.js', () => {
    const paths = NAV_SECTIONS.flatMap((s) => s.items.map((i) => i.to));
    paths.forEach((p) => expect(registeredRoutes).toContain(p));
  });

  test('every mobile tab matches a nav item', () => {
    const paths = NAV_SECTIONS.flatMap((s) => s.items.map((i) => i.to));
    MOBILE_TABS.forEach((p) => expect(paths).toContain(p));
  });
});
