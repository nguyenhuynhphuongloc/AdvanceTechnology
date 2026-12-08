import { NextRequest, NextResponse } from 'next/server';
import { commerceMode } from '@/lib/commerce/config';
import { sameOrigin, sessionToken, upstream, UpstreamError } from '@/lib/commerce/server';
import { readSession } from '@/lib/commerce/session-server';

export async function POST(request: NextRequest) {
  try {
    if (!commerceMode) throw new UpstreamError('Not found', 404);
    if (!sameOrigin(request)) throw new UpstreamError('Invalid origin', 403);
    const body = await request.json();
    if (typeof body.productId !== 'string' || !/^prod_[a-zA-Z0-9]+$/.test(body.productId) || typeof body.title !== 'string' || !body.title.trim() || body.title.length > 200 || (body.variantId !== undefined ? typeof body.variantId !== 'string' || !/^variant_[a-zA-Z0-9]+$/.test(body.variantId) : typeof body.description !== 'string' || body.description.length > 2000)) throw new UpstreamError('Thông tin sản phẩm không hợp lệ', 400);
    if (body.images !== undefined && (!Array.isArray(body.images) || body.images.length > 10 || body.images.some((url: unknown) => { if (typeof url !== 'string' || url.length > 2048) return true; try { return !['http:', 'https:'].includes(new URL(url).protocol); } catch { return true; } }) || new Set(body.images).size !== body.images.length || (body.thumbnail && !body.images.includes(body.thumbnail)))) throw new UpstreamError('Danh sách ảnh không hợp lệ', 400);
    const token = await sessionToken('member');
    const seller = request.cookies.get('velin_commerce_seller')?.value;
    const session = await readSession('member', token, seller);
    if (!seller || session.selectedSeller !== seller) throw new UpstreamError('Hãy chọn seller hợp lệ', 403);
    const path = body.variantId ? `/vendor/products/${body.productId}/variants/${body.variantId}` : `/vendor/products/${body.productId}`;
    return NextResponse.json(await upstream(path, { method: 'POST', token, sellerId: seller, body: body.variantId ? { title: body.title.trim() } : { title: body.title.trim(), description: body.description, ...(body.images ? { images: body.images.map((url: string) => ({ url })), thumbnail: body.thumbnail || null } : {}) } }));
  } catch (error) {
    return NextResponse.json({ message: error instanceof UpstreamError ? error.message : 'Không thể gửi thay đổi sản phẩm' }, { status: error instanceof UpstreamError ? error.status : 500 });
  }
}
