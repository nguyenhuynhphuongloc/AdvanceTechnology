import { NextRequest, NextResponse } from 'next/server';
import { commerceMode } from '@/lib/commerce/config';
import { sameOrigin, sessionToken, upstream, UpstreamError } from '@/lib/commerce/server';

export async function POST(request: NextRequest) {
  try {
    if (!commerceMode) throw new UpstreamError('Not found', 404);
    if (!sameOrigin(request)) throw new UpstreamError('Invalid origin', 403);
    const { sellerId, regionId } = await request.json();
    if (typeof sellerId !== 'string' || !/^sel_[a-zA-Z0-9]+$/.test(sellerId) || typeof regionId !== 'string' || !/^reg_[a-zA-Z0-9]+$/.test(regionId)) throw new UpstreamError('Seller hoặc region không hợp lệ', 400);
    const token = await sessionToken('user');
    return NextResponse.json(await upstream(`/admin/sellers/${sellerId}/regions`, { method: 'POST', token, body: { add: [regionId] } }));
  } catch (error) {
    return NextResponse.json({ message: error instanceof UpstreamError ? error.message : 'Không thể gán region' }, { status: error instanceof UpstreamError ? error.status : 500 });
  }
}
