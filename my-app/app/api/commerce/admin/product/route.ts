import { NextRequest, NextResponse } from 'next/server';
import { commerceMode } from '@/lib/commerce/config';
import { sameOrigin, sessionToken, upstream, UpstreamError } from '@/lib/commerce/server';

export async function POST(request: NextRequest) {
  try {
    if (!commerceMode) throw new UpstreamError('Not found', 404);
    if (!sameOrigin(request)) throw new UpstreamError('Invalid origin', 403);
    const { productId, action, message } = await request.json();
    if (typeof productId !== 'string' || !/^prod_[a-zA-Z0-9]+$/.test(productId) || !['confirm', 'reject'].includes(action) || (message !== undefined && (typeof message !== 'string' || message.length > 500))) throw new UpstreamError('Thông tin không hợp lệ', 400);
    const token = await sessionToken('user');
    return NextResponse.json(await upstream(`/admin/products/${productId}/${action}`, { method: 'POST', token, body: action === 'reject' ? { message: message || undefined } : {} }));
  } catch (error) {
    return NextResponse.json({ message: error instanceof UpstreamError ? error.message : 'Không thể kiểm duyệt sản phẩm' }, { status: error instanceof UpstreamError ? error.status : 500 });
  }
}
