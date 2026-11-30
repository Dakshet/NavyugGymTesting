import { render, screen } from '@testing-library/react';
import App, { CHROMELESS_ROUTES } from './App';

jest.mock('./Pages/Home', () => () => <div>public home</div>);
jest.mock('./Components/Navbar', () => () => <nav>legacy navbar</nav>);
jest.mock('./Components/Footer', () => () => <footer>legacy footer</footer>);

beforeEach(() => {
  global.fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => ({ success: true }) });
});

afterEach(() => {
  localStorage.clear();
  delete global.fetch;
});

describe('/admin/home/test route', () => {
  test('renders the new dashboard without the legacy navbar and footer', async () => {
    localStorage.setItem('gymdata', 'token');
    window.history.pushState({}, '', '/admin/home/test');
    render(<App />);

    expect(await screen.findByText('Total members')).toBeInTheDocument();
    expect(screen.queryByText('legacy navbar')).not.toBeInTheDocument();
    expect(screen.queryByText('legacy footer')).not.toBeInTheDocument();
  });

  test('other routes keep the legacy navbar and footer', () => {
    window.history.pushState({}, '', '/');
    render(<App />);

    expect(screen.getByText('public home')).toBeInTheDocument();
    expect(screen.getByText('legacy navbar')).toBeInTheDocument();
    expect(screen.getByText('legacy footer')).toBeInTheDocument();
  });

  test('only the dashboard preview route is chromeless', () => {
    expect(CHROMELESS_ROUTES).toEqual(['/admin/home/test']);
  });
});
