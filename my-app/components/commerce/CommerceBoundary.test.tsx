import { render, screen } from '@testing-library/react';
import CommerceBoundary from './CommerceBoundary';

let pathname = '/seller/products';
jest.mock('next/navigation', () => ({ usePathname: () => pathname }));
jest.mock('@/lib/commerce/config', () => ({ commerceMode: true }));

test('does not mount a legacy page before integration', () => {
  const legacy = jest.fn(() => <div>Legacy page</div>);
  const LegacyPage = legacy;
  render(<CommerceBoundary allowed={['/seller/profile']}><LegacyPage /></CommerceBoundary>);
  expect(legacy).not.toHaveBeenCalled();
  expect(screen.getByText('Chức năng đang được tích hợp')).toBeInTheDocument();
});
test('allows migrated pages', () => {
  pathname = '/seller/profile';
  render(<CommerceBoundary allowed={['/seller/profile']}><div>Profile</div></CommerceBoundary>);
  expect(screen.getByText('Profile')).toBeInTheDocument();
});
