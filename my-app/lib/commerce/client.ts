import type { Actor } from './config';

export class CommerceError extends Error {
  constructor(message: string, public status: number) { super(message); }
}
export type CommerceUser = { id: string; email: string; role: string; name?: string; phone?: string };
export type Membership = { seller_id: string; seller: { id: string; name: string; status: string } };
export type Session = { user: CommerceUser; memberships?: Membership[]; selectedSeller?: string | null };

export async function commerceRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const timeout = AbortSignal.timeout(15000);
  const response = await fetch(`/api/commerce/${path}`, {
    ...options, cache: 'no-store', signal: options.signal ? AbortSignal.any([options.signal, timeout]) : timeout,
    headers: { 'Content-Type': 'application/json', ...options.headers },
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new CommerceError(body.message || 'Commerce service unavailable', response.status);
  return body as T;
}
export const getSession = (actor: Actor) => commerceRequest<Session>(`auth/${actor}`);
export const login = (actor: Actor, email: string, password: string) => commerceRequest<Session>(`auth/${actor}`, { method: 'POST', body: JSON.stringify({ action: 'login', email, password }) });
export const registerCustomer = (email: string, password: string, name: string) => commerceRequest<Session>('auth/customer', { method: 'POST', body: JSON.stringify({ action: 'register', email, password, name }) });
export const onboardSeller = (data: { email: string; password: string; name: string; shopName: string; shopSlug: string; description: string; phone: string; address: string; businessName: string }) => commerceRequest<Session>('auth/member', { method: 'POST', body: JSON.stringify({ action: 'onboard', ...data }) });
export const logout = (actor: Actor) => commerceRequest<{ ok: boolean }>(`auth/${actor}`, { method: 'DELETE' });
export const selectSeller = (sellerId: string) => commerceRequest<Session>('auth/member', { method: 'POST', body: JSON.stringify({ action: 'select', sellerId }) });
