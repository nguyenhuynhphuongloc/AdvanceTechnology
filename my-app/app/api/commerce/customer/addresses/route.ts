import { NextRequest, NextResponse } from 'next/server';
import { commerceMode } from '@/lib/commerce/config';
import { sameOrigin, sessionToken, upstream, UpstreamError } from '@/lib/commerce/server';

function failure(error: unknown) {
  return NextResponse.json({ message: error instanceof UpstreamError ? error.message : 'Không thể xử lý địa chỉ' }, { status: error instanceof UpstreamError ? error.status : 500 });
}
export async function GET() {
  try {
    if (!commerceMode) throw new UpstreamError('Not found', 404);
    return NextResponse.json(await upstream('/store/customers/me/addresses', { token: await sessionToken('customer'), store: true }));
  } catch (error) { return failure(error); }
}
export async function POST(request: NextRequest) {
  try {
    if (!commerceMode) throw new UpstreamError('Not found', 404);
    if (!sameOrigin(request)) throw new UpstreamError('Invalid origin', 403);
    const body = await request.json();
    if (!['create', 'update', 'delete'].includes(body.action)) throw new UpstreamError('Thao tác không hợp lệ', 400);
    const token = await sessionToken('customer');
    if (body.action !== 'create' && (typeof body.id !== 'string' || !/^cuaddr_[a-zA-Z0-9]+$/.test(body.id))) throw new UpstreamError('ID địa chỉ không hợp lệ', 400);
    const path = body.action === 'create' ? '/store/customers/me/addresses' : `/store/customers/me/addresses/${body.id}`;
    if (body.action === 'delete') return NextResponse.json(await upstream(path, { method: 'DELETE', token, store: true }));
    const fields = ['first_name', 'last_name', 'address_1', 'address_2', 'city', 'province', 'postal_code', 'country_code', 'phone'] as const;
    if (!body.address || typeof body.address !== 'object' || fields.some(field => body.address[field] !== undefined && (typeof body.address[field] !== 'string' || body.address[field].length > 200))) throw new UpstreamError('Địa chỉ không hợp lệ', 400);
    const address = Object.fromEntries(fields.filter(field => typeof body.address[field] === 'string').map(field => [field, body.address[field].trim()]));
    if (!address.first_name || !address.last_name || !address.address_1 || !address.city || !/^[a-z]{2}$/.test(address.country_code || '')) throw new UpstreamError('Vui lòng nhập tên, địa chỉ, thành phố và mã quốc gia', 400);
    return NextResponse.json(await upstream(path, { method: 'POST', body: address, token, store: true }));
  } catch (error) { return failure(error); }
}
