import { NextRequest, NextResponse } from 'next/server';
import { commerceMode } from '@/lib/commerce/config';
import { sameOrigin, sessionToken, upstream, UpstreamError } from '@/lib/commerce/server';
import { readSession } from '@/lib/commerce/session-server';

type Order = { id: string; fulfillment_status: string; status: string; items: { id: string; quantity: number; requires_shipping: boolean }[] };
export async function POST(request: NextRequest) {
  try {
    if (!commerceMode) throw new UpstreamError('Not found', 404);
    if (!sameOrigin(request)) throw new UpstreamError('Invalid origin', 403);
    const body = await request.json();
    if (typeof body.orderId !== 'string' || !/^order_[a-zA-Z0-9]+$/.test(body.orderId) || typeof body.locationId !== 'string' || !/^sloc_[a-zA-Z0-9]+$/.test(body.locationId)) throw new UpstreamError('Đơn hàng hoặc kho không hợp lệ', 400);
    const token = await sessionToken('member');
    const seller = request.cookies.get('velin_commerce_seller')?.value;
    const session = await readSession('member', token, seller);
    if (!seller || session.selectedSeller !== seller) throw new UpstreamError('Hãy chọn seller hợp lệ', 403);
    const [orderData, locations] = await Promise.all([
      upstream<{ order: Order }>(`/vendor/orders/${body.orderId}`, { token, sellerId: seller }),
      upstream<{ stock_locations: { id: string }[] }>('/vendor/stock-locations?limit=100', { token, sellerId: seller }),
    ]);
    if (!locations.stock_locations.some(location => location.id === body.locationId)) throw new UpstreamError('Kho không thuộc seller', 403);
    const order = orderData.order;
    if (order.fulfillment_status !== 'not_fulfilled' || order.status === 'canceled' || !order.items?.length || order.items.some(item => !item.requires_shipping || !Number.isSafeInteger(item.quantity) || item.quantity < 1)) throw new UpstreamError('Đơn không đủ điều kiện tạo fulfillment đầy đủ', 409);
    return NextResponse.json(await upstream(`/vendor/orders/${order.id}/fulfillments`, { method: 'POST', token, sellerId: seller, body: { location_id: body.locationId, requires_shipping: true, items: order.items.map(item => ({ id: item.id, quantity: item.quantity })) } }));
  } catch (error) {
    return NextResponse.json({ message: error instanceof UpstreamError ? error.message : 'Không thể tạo fulfillment' }, { status: error instanceof UpstreamError ? error.status : 500 });
  }
}
