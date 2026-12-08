import { NextRequest, NextResponse } from 'next/server';
import { commerceMode } from '@/lib/commerce/config';
import { sameOrigin, sessionToken, upstream, UpstreamError } from '@/lib/commerce/server';
import { readSession } from '@/lib/commerce/session-server';

export async function POST(request: NextRequest) {
  try {
    if (!commerceMode) throw new UpstreamError('Not found', 404);
    if (!sameOrigin(request)) throw new UpstreamError('Invalid origin', 403);
    const { itemId, locationId, quantity } = await request.json();
    if (typeof itemId !== 'string' || !/^iitem_[a-zA-Z0-9]+$/.test(itemId) || typeof locationId !== 'string' || !/^sloc_[a-zA-Z0-9]+$/.test(locationId) || !Number.isSafeInteger(quantity) || quantity < 0 || quantity > 1000000) throw new UpstreamError('Thông tin tồn kho không hợp lệ', 400);
    const token = await sessionToken('member');
    const seller = request.cookies.get('velin_commerce_seller')?.value;
    const session = await readSession('member', token, seller);
    if (!seller || session.selectedSeller !== seller) throw new UpstreamError('Hãy chọn seller hợp lệ', 403);
    return NextResponse.json(await upstream(`/vendor/inventory-items/${itemId}/location-levels/${locationId}`, { method: 'POST', token, sellerId: seller, body: { stocked_quantity: quantity } }));
  } catch (error) {
    return NextResponse.json({ message: error instanceof UpstreamError ? error.message : 'Không thể cập nhật tồn kho' }, { status: error instanceof UpstreamError ? error.status : 500 });
  }
}
