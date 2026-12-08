import { authorizedSeller } from './membership';
import type { Membership } from './client';

const memberships = [{ seller_id: 'a' }, { seller_id: 'b' }] as Membership[];
test('selects only an authorized seller and requires a choice for multiple memberships', () => {
  expect(authorizedSeller([], undefined)).toBeNull();
  expect(authorizedSeller(memberships)).toBeNull();
  expect(authorizedSeller(memberships.slice(0, 1))).toBe('a');
  expect(authorizedSeller(memberships, 'b')).toBe('b');
  expect(authorizedSeller(memberships, 'other')).toBeNull();
});
