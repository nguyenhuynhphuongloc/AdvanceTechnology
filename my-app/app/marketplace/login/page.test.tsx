import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import MarketplaceLoginPage from './page';
import { login } from '@/lib/commerce/client';

const replace = jest.fn();
const refresh = jest.fn();
jest.mock('next/navigation', () => ({ useRouter: () => ({ replace, refresh }) }));
jest.mock('@/lib/commerce/config', () => ({ commerceMode: true }));
jest.mock('@/lib/commerce/client', () => ({ login: jest.fn() }));

beforeEach(() => { jest.clearAllMocks(); window.history.replaceState({}, '', '/marketplace/login'); });
test('logs in with the customer actor and keeps the existing form', async () => {
  jest.mocked(login).mockResolvedValue({ user: { id: '1', email: 'buyer@example.test', role: 'customer' } });
  render(<MarketplaceLoginPage />);
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'buyer@example.test' } });
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'testpassword' } });
  fireEvent.click(screen.getByRole('button', { name: /sign in/i }));
  await waitFor(() => expect(login).toHaveBeenCalledWith('customer', 'buyer@example.test', 'testpassword'));
  expect(replace).toHaveBeenCalledWith('/marketplace/profile');
});
test('shows an authentication error', async () => {
  jest.mocked(login).mockRejectedValue(new Error('Invalid credentials'));
  render(<MarketplaceLoginPage />);
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'buyer@example.test' } });
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'badpassword' } });
  fireEvent.click(screen.getByRole('button', { name: /sign in/i }));
  expect(await screen.findByText('Invalid credentials')).toBeInTheDocument();
});
