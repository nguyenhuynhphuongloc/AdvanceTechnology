import { NextRequest, NextResponse } from 'next/server';
import { commerceMode } from '@/lib/commerce/config';
import { sameOrigin, sessionToken, upstream, UpstreamError } from '@/lib/commerce/server';

const cartCookie = 'velin_commerce_cart';
const cookieOptions = { httpOnly: true, sameSite: 'lax' as const, secure: process.env.NODE_ENV === 'production', path: '/' };
function failure(error: unknown) { return NextResponse.json({ message: error instanceof UpstreamError ? error.message : 'Không thể xử lý giỏ hàng' }, { status: error instanceof UpstreamError ? error.status : 500 }); }
function cartId(request: NextRequest) {
  const id = request.cookies.get(cartCookie)?.value;
  if (!id || !/^cart_[a-zA-Z0-9]+$/.test(id)) throw new UpstreamError('Chưa có giỏ hàng', 404);
  return id;
}
export async function GET(request: NextRequest) {
  try {
    if (!commerceMode) throw new UpstreamError('Not found', 404);
    const token = await sessionToken('customer');
    if (!request.cookies.get(cartCookie)?.value) return NextResponse.json({ cart: null });
    const result = await upstream<{ cart: { items: { metadata?: { offer_id?: string } }[] } }>(`/store/carts/${cartId(request)}?fields=%2Bitems.total`, { token, store: true });
    const ids = [...new Set(result.cart.items.map(item => item.metadata?.offer_id).filter((id): id is string => typeof id === 'string' && /^offer_[a-zA-Z0-9]+$/.test(id)))];
    const sellers: Record<string, { id: string; name: string }> = {};
    for (let offset = 0; offset < ids.length; offset += 50) {
      const params = new URLSearchParams({ limit: '50' });
      ids.slice(offset, offset + 50).forEach(id => params.append('id[]', id));
      const data = await upstream<{ offers: { id: string; seller?: { id: string; name: string } }[] }>(`/store/offers?${params}`, { store: true });
      for (const offer of data.offers) if (offer.seller) sellers[offer.id] = offer.seller;
    }
    return NextResponse.json({ ...result, sellers });
  } catch (error) { return failure(error); }
}
export async function POST(request: NextRequest) {
  try {
    if (!commerceMode) throw new UpstreamError('Not found', 404);
    if (!sameOrigin(request)) throw new UpstreamError('Invalid origin', 403);
    const token = await sessionToken('customer');
    const body = await request.json();
    if (body.action === 'create') {
      if (request.cookies.get(cartCookie)?.value) throw new UpstreamError('Giỏ hàng đã tồn tại', 409);
      if (typeof body.regionId !== 'string' || !/^reg_[a-zA-Z0-9]+$/.test(body.regionId)) throw new UpstreamError('Region không hợp lệ', 400);
      const result = await upstream<{ cart: { id: string } }>('/store/carts', { method: 'POST', token, store: true, body: { region_id: body.regionId } });
      const response = NextResponse.json(result);
      response.cookies.set(cartCookie, result.cart.id, { ...cookieOptions, maxAge: 30 * 24 * 60 * 60 });
      return response;
    }
    const id = cartId(request);
    if (body.action === 'reset') {
      const current = await upstream<{ cart: { items: unknown[]; completed_at?: string | null } }>(`/store/carts/${id}`, { token, store: true });
      if (current.cart.items.length && !current.cart.completed_at) throw new UpstreamError('Hãy xóa các món trước khi đổi giỏ hàng', 409);
      const response = NextResponse.json({ ok: true });
      response.cookies.set(cartCookie, '', { ...cookieOptions, maxAge: 0 });
      return response;
    }
    if (body.action === 'add') {
      if (typeof body.offerId !== 'string' || !/^offer_[a-zA-Z0-9]+$/.test(body.offerId) || !Number.isSafeInteger(body.quantity) || body.quantity < 1 || body.quantity > 100) throw new UpstreamError('Offer hoặc số lượng không hợp lệ', 400);
      return NextResponse.json(await upstream(`/store/carts/${id}/line-items`, { method: 'POST', token, store: true, body: { offer_id: body.offerId, quantity: body.quantity } }));
    }
    if (body.action === 'update' || body.action === 'remove') {
      if (typeof body.lineId !== 'string' || !/^cali_[a-zA-Z0-9]+$/.test(body.lineId)) throw new UpstreamError('Dòng giỏ hàng không hợp lệ', 400);
      if (body.action === 'update' && (!Number.isSafeInteger(body.quantity) || body.quantity < 1 || body.quantity > 100)) throw new UpstreamError('Số lượng không hợp lệ', 400);
      return NextResponse.json(await upstream(`/store/carts/${id}/line-items/${body.lineId}`, { method: body.action === 'remove' ? 'DELETE' : 'POST', token, store: true, ...(body.action === 'update' ? { body: { quantity: body.quantity } } : {}) }));
    }
    throw new UpstreamError('Thao tác không hợp lệ', 400);
  } catch (error) { return failure(error); }
}
