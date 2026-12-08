import { randomUUID } from 'node:crypto';
import sharp from 'sharp';
import { NextRequest, NextResponse } from 'next/server';
import { commerceMode } from '@/lib/commerce/config';
import { sameOrigin, sessionToken, UpstreamError } from '@/lib/commerce/server';
import { readSession } from '@/lib/commerce/session-server';

export async function POST(request: NextRequest) {
  try {
    if (!commerceMode) throw new UpstreamError('Not found', 404);
    if (!sameOrigin(request)) throw new UpstreamError('Invalid origin', 403);
    const token = await sessionToken('member');
    const seller = request.cookies.get('velin_commerce_seller')?.value;
    const session = await readSession('member', token, seller);
    if (!seller || session.selectedSeller !== seller) throw new UpstreamError('Hãy chọn seller hợp lệ', 403);
    const length = Number(request.headers.get('content-length'));
    if (!Number.isSafeInteger(length) || length <= 0 || length > 6 * 1024 * 1024) throw new UpstreamError('Ảnh phải nhỏ hơn 5 MB', 400);
    const input = await request.formData();
    const file = input.get('file');
    if (!(file instanceof File) || file.size > 5 * 1024 * 1024 || file.size === 0 || !['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) throw new UpstreamError('Chọn ảnh JPEG, PNG hoặc WebP nhỏ hơn 5 MB', 400);
    const bytes = Buffer.from(await file.arrayBuffer());
    let format: string | undefined;
    try { format = (await sharp(bytes, { limitInputPixels: 40000000 }).metadata()).format; } catch { throw new UpstreamError('Nội dung ảnh không hợp lệ', 400); }
    const expected: Record<string, string> = { 'image/jpeg': 'jpeg', 'image/png': 'png', 'image/webp': 'webp' };
    if (format !== expected[file.type]) throw new UpstreamError('Nội dung ảnh không khớp định dạng', 400);
    const form = new FormData();
    form.append('files', new Blob([bytes], { type: file.type }), `${randomUUID()}.${format === 'jpeg' ? 'jpg' : format}`);
    let response: Response;
    try { response = await fetch(new URL('/vendor/uploads', process.env.COMMERCE_BACKEND_URL || 'http://localhost:19000'), { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'x-seller-id': seller }, body: form, signal: AbortSignal.timeout(30000) }); }
    catch { throw new UpstreamError('Không kết nối được dịch vụ tải ảnh', 503); }
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new UpstreamError(typeof data.message === 'string' ? data.message : 'Tải ảnh thất bại', response.status);
    if (!Array.isArray(data.files) || typeof data.files[0]?.url !== 'string') throw new UpstreamError('Dịch vụ không trả về đường dẫn ảnh', 502);
    return NextResponse.json({ url: data.files[0].url });
  } catch (error) {
    return NextResponse.json({ message: error instanceof UpstreamError ? error.message : 'Không thể tải ảnh' }, { status: error instanceof UpstreamError ? error.status : 500 });
  }
}
