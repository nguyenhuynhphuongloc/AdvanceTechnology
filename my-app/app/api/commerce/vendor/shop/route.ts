import { NextRequest, NextResponse } from 'next/server';
import { commerceMode } from '@/lib/commerce/config';
import { sameOrigin, sessionToken, upstream, UpstreamError } from '@/lib/commerce/server';
import { readSession } from '@/lib/commerce/session-server';

export async function POST(request: NextRequest) {
  try {
    if (!commerceMode) throw new UpstreamError('Not found', 404);
    if (!sameOrigin(request)) throw new UpstreamError('Invalid origin', 403);
    const body = await request.json();
    if (typeof body.name !== 'string' || !body.name.trim() || body.name.length > 200 || typeof body.description !== 'string' || body.description.length > 2000 || typeof body.phone !== 'string' || body.phone.length > 40) throw new UpstreamError('Thông tin cửa hàng không hợp lệ', 400);
    for (const field of ['logo', 'banner']) if (body[field] !== undefined && body[field] !== null) { try { if (typeof body[field] !== 'string' || body[field].length > 2048 || !['http:', 'https:'].includes(new URL(body[field]).protocol)) throw new Error(); } catch { throw new UpstreamError('Đường dẫn ảnh không hợp lệ', 400); } }
    const token = await sessionToken('member');
    const seller = request.cookies.get('velin_commerce_seller')?.value;
    const session = await readSession('member', token, seller);
    if (!seller || session.selectedSeller !== seller) throw new UpstreamError('Hãy chọn seller hợp lệ', 403);
    return NextResponse.json(await upstream('/vendor/sellers/me', { method: 'POST', token, sellerId: seller, body: { name: body.name.trim(), description: body.description.trim() || null, phone: body.phone.trim() || null, ...(body.logo !== undefined ? { logo: body.logo } : {}), ...(body.banner !== undefined ? { banner: body.banner } : {}) } }));
  } catch (error) {
    return NextResponse.json({ message: error instanceof UpstreamError ? error.message : 'Không thể cập nhật cửa hàng' }, { status: error instanceof UpstreamError ? error.status : 500 });
  }
}
