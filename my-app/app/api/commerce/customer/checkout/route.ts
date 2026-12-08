import { NextRequest, NextResponse } from 'next/server';
import { commerceMode } from '@/lib/commerce/config';
import { sameOrigin, sessionToken, upstream, UpstreamError } from '@/lib/commerce/server';

type Cart = { id: string; completed_at?: string | null; shipping_address?: unknown; items?: unknown[]; shipping_methods?: { shipping_option_id: string }[]; total?: number; currency_code?: string };
type Address = { id: string; first_name: string; last_name: string; address_1: string; address_2?: string; city: string; province?: string; postal_code?: string; country_code: string; phone?: string };
type Shipping = Record<string, { id: string; name: string; calculated_price?: { calculated_amount?: number; currency_code?: string } }[]>;
const cookieOptions = { httpOnly: true, sameSite: 'lax' as const, secure: process.env.NODE_ENV === 'production', path: '/' };
function fail(error: unknown) { return NextResponse.json({ message: error instanceof UpstreamError ? error.message : 'Không thể xử lý checkout' }, { status: error instanceof UpstreamError ? error.status : 500 }); }
function cartId(request: NextRequest) {
  const id = request.cookies.get('velin_commerce_cart')?.value;
  if (!id || !/^cart_[a-zA-Z0-9]+$/.test(id)) throw new UpstreamError('Chưa có giỏ hàng', 404);
  return id;
}
async function cartFor(id: string, token: string) { return (await upstream<{ cart: Cart }>(`/store/carts/${id}?fields=%2Bitems.total`, { token, store: true })).cart; }
async function shippingFor(id: string, token: string) { return (await upstream<{ shipping_options: Shipping }>(`/store/shipping-options?cart_id=${encodeURIComponent(id)}`, { token, store: true })).shipping_options; }
export async function GET(request: NextRequest) {
  try {
    if (!commerceMode) throw new UpstreamError('Not found', 404);
    const token = await sessionToken('customer'), id = cartId(request);
    const [cart, addressData] = await Promise.all([cartFor(id, token), upstream<{ addresses: Address[] }>('/store/customers/me/addresses', { token, store: true })]);
    const shipping = cart.shipping_address && !cart.completed_at ? await shippingFor(id, token) : {};
    return NextResponse.json({ cart, addresses: addressData.addresses, shipping, manualEnabled: process.env.COMMERCE_MANUAL_CHECKOUT_ENABLED === 'true' && process.env.NODE_ENV !== 'production' });
  } catch (error) { return fail(error); }
}
export async function POST(request: NextRequest) {
  try {
    if (!commerceMode) throw new UpstreamError('Not found', 404);
    if (!sameOrigin(request)) throw new UpstreamError('Invalid origin', 403);
    const token = await sessionToken('customer'), id = cartId(request), body = await request.json();
    if (body.action === 'address') {
      if (typeof body.addressId !== 'string' || !/^cuaddr_[a-zA-Z0-9]+$/.test(body.addressId)) throw new UpstreamError('Địa chỉ không hợp lệ', 400);
      const [addressData, profile] = await Promise.all([upstream<{ addresses: Address[] }>('/store/customers/me/addresses', { token, store: true }), upstream<{ customer: { email: string } }>('/store/customers/me', { token, store: true })]);
      const selected = addressData.addresses.find(address => address.id === body.addressId);
      if (!selected) throw new UpstreamError('Không tìm thấy địa chỉ', 404);
      const { first_name, last_name, address_1, address_2, city, province, postal_code, country_code, phone } = selected;
      const address = { first_name, last_name, address_1, address_2, city, province, postal_code, country_code, phone };
      return NextResponse.json(await upstream(`/store/carts/${id}`, { method: 'POST', token, store: true, body: { email: profile.customer.email, shipping_address: address, billing_address: address } }));
    }
    if (body.action === 'shipping') {
      if (!body.selections || typeof body.selections !== 'object' || Array.isArray(body.selections)) throw new UpstreamError('Shipping không hợp lệ', 400);
      const grouped = await shippingFor(id, token), sellers = Object.keys(grouped);
      if (!sellers.length || sellers.length > 20 || Object.keys(body.selections).length !== sellers.length || sellers.some(seller => typeof body.selections[seller] !== 'string' || !grouped[seller].some(option => option.id === body.selections[seller]))) throw new UpstreamError('Hãy chọn một shipping hợp lệ cho mỗi seller', 400);
      for (const seller of sellers) await upstream(`/store/carts/${id}/shipping-methods`, { method: 'POST', token, store: true, body: { option_id: body.selections[seller] } });
      return NextResponse.json({ cart: await cartFor(id, token) });
    }
    if (body.action === 'complete') {
      if (process.env.COMMERCE_MANUAL_CHECKOUT_ENABLED !== 'true' || process.env.NODE_ENV === 'production') throw new UpstreamError('Checkout thử nghiệm chưa được bật', 403);
      const cart = await cartFor(id, token);
      if (!cart.completed_at) {
        if (!cart.items?.length || !cart.shipping_address) throw new UpstreamError('Giỏ hàng hoặc địa chỉ chưa sẵn sàng', 400);
        const grouped = await shippingFor(id, token);
        const sellers = Object.keys(grouped);
        if (!sellers.length || sellers.some(seller => !grouped[seller].some(option => cart.shipping_methods?.some(method => method.shipping_option_id === option.id)))) throw new UpstreamError('Hãy chọn shipping cho từng seller', 400);
        const collection = await upstream<{ payment_collection: { id: string } }>('/store/payment-collections', { method: 'POST', token, store: true, body: { cart_id: id } });
        await upstream(`/store/payment-collections/${collection.payment_collection.id}/payment-sessions`, { method: 'POST', token, store: true, body: { provider_id: 'pp_system_default' } });
      }
      const result = await upstream<{ type: string; order_group?: { id: string; seller_count: number }; error?: { message?: string } }>(`/store/carts/${id}/complete`, { method: 'POST', token, store: true, body: {} });
      if (result.type !== 'order_group' || !result.order_group) throw new UpstreamError(result.error?.message || 'Checkout chưa hoàn tất', 409);
      const response = NextResponse.json({ order_group: { id: result.order_group.id, seller_count: result.order_group.seller_count } });
      response.cookies.set('velin_commerce_cart', '', { ...cookieOptions, maxAge: 0 });
      return response;
    }
    throw new UpstreamError('Thao tác không hợp lệ', 400);
  } catch (error) { return fail(error); }
}
