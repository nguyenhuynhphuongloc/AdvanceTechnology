import { NextRequest, NextResponse } from 'next/server';
import { commerceMode } from '@/lib/commerce/config';
import { sameOrigin, sessionToken, upstream, UpstreamError } from '@/lib/commerce/server';

export async function POST(request: NextRequest) {
  try {
    if (!commerceMode) throw new UpstreamError('Not found', 404);
    if (!sameOrigin(request)) throw new UpstreamError('Invalid origin', 403);
    const { sellerId, action, reason } = await request.json();
    if (typeof sellerId !== 'string' || !/^sel_[a-zA-Z0-9]+$/.test(sellerId) || !['approve', 'suspend', 'unsuspend'].includes(action) || (reason !== undefined && (typeof reason !== 'string' || reason.length > 500))) throw new UpstreamError('Thông tin không hợp lệ', 400);
    const token = await sessionToken('user');
    const result = await upstream(`/admin/sellers/${sellerId}/${action}`, { method: 'POST', token, body: action === 'suspend' ? { reason: reason || undefined } : {} });
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json({ message: error instanceof UpstreamError ? error.message : 'Không thể xử lý yêu cầu' }, { status: error instanceof UpstreamError ? error.status : 500 });
  }
}
