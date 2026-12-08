import type { Membership } from './client';

export function authorizedSeller(memberships: Membership[], selected?: string): string | null {
  if (selected) return memberships.some(member => member.seller_id === selected) ? selected : null;
  return memberships.length === 1 ? memberships[0].seller_id : null;
}
