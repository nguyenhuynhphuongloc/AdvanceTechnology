import 'server-only';
import { cookies } from 'next/headers';
import { cookieName, type Actor } from './config';

export class UpstreamError extends Error {
  constructor(message: string, public status: number) { super(message); }
}
const base = () => process.env.COMMERCE_BACKEND_URL || 'http://localhost:19000';
export async function upstream<T>(path: string, options: { method?: string; body?: unknown; token?: string; sellerId?: string; store?: boolean } = {}): Promise<T> {
  const key = process.env.COMMERCE_PUBLISHABLE_KEY;
  if (options.store && !key) throw new UpstreamError('COMMERCE_PUBLISHABLE_KEY chưa được cấu hình', 503);
  let response: Response;
  try {
    response = await fetch(new URL(path, base()), {
      method: options.method || 'GET', cache: 'no-store', signal: AbortSignal.timeout(15000),
      headers: { 'Content-Type': 'application/json', ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}), ...(options.sellerId ? { 'x-seller-id': options.sellerId } : {}), ...(options.store ? { 'x-publishable-api-key': key! } : {}) },
      ...(options.body ? { body: JSON.stringify(options.body) } : {}),
    });
  } catch { throw new UpstreamError('Không kết nối được commerce backend', 503); }
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new UpstreamError(typeof body.message === 'string' ? body.message : 'Commerce request failed', response.status);
  return body as T;
}
export async function sessionToken(actor: Actor): Promise<string> {
  const token = (await cookies()).get(cookieName(actor))?.value;
  if (!token) throw new UpstreamError('Vui lòng đăng nhập', 401);
  try {
    const payload = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString());
    if (typeof payload.exp !== 'number' || payload.exp * 1000 <= Date.now()) throw new Error();
  } catch { throw new UpstreamError('Phiên đăng nhập đã hết hạn', 401); }
  return token;
}
export function maxAge(token: string) {
  try { const { exp } = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString()); return Math.max(0, Math.min(28800, exp - Math.floor(Date.now() / 1000))); } catch { return 0; }
}
export function sameOrigin(request: Request) {
  const origin = request.headers.get('origin');
  return !!origin && origin === new URL(request.url).origin;
}
