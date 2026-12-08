import 'server-only';
import type { Actor } from './config';
import { upstream, UpstreamError } from './server';
import type { Membership, Session } from './client';
import { authorizedSeller } from './membership';

type Person = { id: string; email: string; first_name?: string; last_name?: string; phone?: string };
const user = (p: Person, role: string) => ({ id: p.id, email: p.email || '', role, name: [p.first_name, p.last_name].filter(Boolean).join(' '), phone: p.phone });
export async function readSession(actor: Actor, token: string, selected?: string): Promise<Session> {
  if (actor === 'customer') {
    const { customer } = await upstream<{ customer: Person }>('/store/customers/me', { token, store: true });
    return { user: user(customer, 'customer') };
  }
  if (actor === 'user') {
    const data = await upstream<{ user: Person }>('/admin/users/me', { token });
    return { user: user(data.user, 'admin') };
  }
  const { seller_members: memberships } = await upstream<{ seller_members: Membership[] }>('/vendor/sellers?limit=100', { token });
  const sellerId = authorizedSeller(memberships, selected);
  if (!sellerId) return { user: { id: '', email: '', role: 'seller' }, memberships, selectedSeller: null };
  const data = await upstream<{ seller_member: { member: Person } }>('/vendor/members/me', { token, sellerId });
  if (!data.seller_member.member) throw new UpstreamError('Không thể đọc thông tin seller', 403);
  return { user: user(data.seller_member.member, 'seller'), memberships, selectedSeller: sellerId };
}
