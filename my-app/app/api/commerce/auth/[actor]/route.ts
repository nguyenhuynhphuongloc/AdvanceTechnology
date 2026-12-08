import { NextRequest, NextResponse } from 'next/server';
import { commerceMode, cookieName, type Actor } from '@/lib/commerce/config';
import { maxAge, sameOrigin, sessionToken, upstream, UpstreamError } from '@/lib/commerce/server';
import { readSession } from '@/lib/commerce/session-server';

type Context = { params: Promise<{ actor: string }> };
const actors = ['customer', 'member', 'user'];
const selectedCookie = 'velin_commerce_seller';
const cookieOptions = { httpOnly: true, sameSite: 'lax' as const, secure: process.env.NODE_ENV === 'production', path: '/' };
async function actorFor(context: Context): Promise<Actor> {
  const { actor } = await context.params;
  if (!commerceMode || !actors.includes(actor)) throw new UpstreamError('Not found', 404);
  return actor as Actor;
}
function fail(error: unknown) {
  return NextResponse.json({ message: error instanceof UpstreamError ? error.message : 'Không thể xử lý yêu cầu' }, { status: error instanceof UpstreamError ? error.status : 500 });
}
export async function GET(request: NextRequest, context: Context) {
  try {
    const actor = await actorFor(context);
    return NextResponse.json(await readSession(actor, await sessionToken(actor), request.cookies.get(selectedCookie)?.value));
  } catch (error) { return fail(error); }
}
export async function POST(request: NextRequest, context: Context) {
  try {
    if (!sameOrigin(request)) throw new UpstreamError('Invalid origin', 403);
    const actor = await actorFor(context);
    const body = await request.json();
    if (body.action === 'select' && actor === 'member') {
      const token = await sessionToken(actor);
      const session = await readSession(actor, token, body.sellerId);
      if (!body.sellerId || session.selectedSeller !== body.sellerId) throw new UpstreamError('Seller không thuộc tài khoản này', 403);
      const response = NextResponse.json(session);
      response.cookies.set(selectedCookie, body.sellerId, { ...cookieOptions, maxAge: maxAge(token) });
      return response;
    }
    if (!['login', 'register', 'onboard'].includes(body.action) || (body.action === 'register' && actor !== 'customer') || (body.action === 'onboard' && actor !== 'member') || typeof body.email !== 'string' || typeof body.password !== 'string' || !body.email.trim() || !body.password || body.email.length > 320 || body.password.length > 1024) throw new UpstreamError('Thông tin không hợp lệ', 400);
    const credentials = { email: body.email.trim(), password: body.password };
    if (body.action === 'register') {
      if (typeof body.name !== 'string' || !body.name.trim() || body.name.length > 200) throw new UpstreamError('Tên không hợp lệ', 400);
      let registration: { token: string };
      try { registration = await upstream('/auth/customer/emailpass/register', { method: 'POST', body: credentials }); }
      catch (error) {
        if (!(error instanceof UpstreamError) || error.status !== 400) throw error;
        registration = await upstream('/auth/customer/emailpass', { method: 'POST', body: credentials });
      }
      const [first_name, ...last] = body.name.trim().split(/\s+/);
      try { await upstream('/store/customers', { method: 'POST', token: registration.token, store: true, body: { email: credentials.email, first_name, last_name: last.join(' ') } }); }
      catch (error) { if (error instanceof UpstreamError) throw new UpstreamError(`Chưa hoàn tất tạo hồ sơ. Hãy thử đăng ký lại với cùng thông tin. ${error.message}`, error.status); throw error; }
    }
    if (body.action === 'onboard') {
      const { name, shopName, shopSlug, description, phone, address, businessName } = body;
      if ([name, shopName, shopSlug, address, businessName].some(value => typeof value !== 'string' || !value.trim() || value.length > 200) || !/^[a-z0-9-]{3,50}$/.test(shopSlug) || (description !== undefined && (typeof description !== 'string' || description.length > 2000)) || (phone !== undefined && (typeof phone !== 'string' || phone.length > 40))) throw new UpstreamError('Thông tin seller không hợp lệ', 400);
      let registration: { token: string };
      try { registration = await upstream('/auth/member/emailpass/register', { method: 'POST', body: credentials }); }
      catch (error) {
        if (!(error instanceof UpstreamError) || error.status !== 400) throw error;
        registration = await upstream('/auth/member/emailpass', { method: 'POST', body: credentials });
      }
      const [first_name, ...last] = name.trim().split(/\s+/);
      try {
        await upstream('/vendor/sellers', { method: 'POST', token: registration.token, body: { name: shopName.trim(), handle: shopSlug, email: credentials.email, member_email: credentials.email, first_name, last_name: last.join(' '), phone: phone || undefined, description: description || undefined, currency_code: 'vnd', address: { address_1: address.trim() }, professional_details: { corporate_name: businessName.trim() } } });
      } catch (error) {
        if (error instanceof UpstreamError) throw new UpstreamError(`Chưa hoàn tất tạo seller; tài khoản có thể đã được tạo. Đăng nhập và liên hệ hỗ trợ trước khi thử lại. ${error.message}`, error.status);
        throw error;
      }
    }
    const { token } = await upstream<{ token: string }>(`/auth/${actor}/emailpass`, { method: 'POST', body: credentials });
    const age = maxAge(token);
    if (!age) throw new UpstreamError('Phiên đăng nhập không hợp lệ', 401);
    const session = await readSession(actor, token);
    const response = NextResponse.json(session);
    response.cookies.set(cookieName(actor), token, { ...cookieOptions, maxAge: age });
    if (actor === 'customer') response.cookies.set('velin_commerce_cart', '', { ...cookieOptions, maxAge: 0 });
    if (actor === 'member') {
      if (session.selectedSeller) response.cookies.set(selectedCookie, session.selectedSeller, { ...cookieOptions, maxAge: age });
      else response.cookies.set(selectedCookie, '', { ...cookieOptions, maxAge: 0 });
    }
    return response;
  } catch (error) { return fail(error); }
}
export async function DELETE(request: NextRequest, context: Context) {
  try {
    if (!sameOrigin(request)) throw new UpstreamError('Invalid origin', 403);
    const actor = await actorFor(context);
    const response = NextResponse.json({ ok: true });
    response.cookies.set(cookieName(actor), '', { ...cookieOptions, maxAge: 0 });
    if (actor === 'customer') response.cookies.set('velin_commerce_cart', '', { ...cookieOptions, maxAge: 0 });
    if (actor === 'member') response.cookies.set(selectedCookie, '', { ...cookieOptions, maxAge: 0 });
    return response;
  } catch (error) { return fail(error); }
}
