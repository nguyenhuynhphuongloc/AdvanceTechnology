import { NextRequest, NextResponse } from 'next/server';
import { sameOrigin, sessionToken, upstream, UpstreamError } from '@/lib/commerce/server';
import { readSession } from '@/lib/commerce/session-server';
import { descriptivePlan, type Attribute, type DescriptiveSelection } from '@/lib/commerce/product-options';

export async function POST(request: NextRequest) {
  try {
    if (!sameOrigin(request)) throw new UpstreamError('Invalid origin', 403);
    const body = await request.json();
    if (typeof body.productId !== 'string' || !/^prod_[a-zA-Z0-9]+$/.test(body.productId) || !body.selection || typeof body.selection.id !== 'string' || (body.selection.valueIds !== undefined && (!Array.isArray(body.selection.valueIds) || body.selection.valueIds.some((id: unknown) => typeof id !== 'string')))) throw new UpstreamError('Thông tin thuộc tính không hợp lệ', 400);
    const token = await sessionToken('member');
    const seller = request.cookies.get('velin_commerce_seller')?.value;
    const session = await readSession('member', token, seller);
    if (!seller || session.selectedSeller !== seller) throw new UpstreamError('Hãy chọn seller hợp lệ', 403);
    const product = await upstream<{ product: { categories?: { id: string }[]; product_attribute_values?: { attribute?: { id: string } }[] } }>(`/vendor/products/${body.productId}`, { token, sellerId: seller });
    const definitions: Attribute[] = [];
    for (let offset = 0; ; ) {
      const page = await upstream<{ product_attributes: Attribute[]; count: number }>(`/vendor/product-attributes?limit=100&offset=${offset}`, { token, sellerId: seller });
      definitions.push(...page.product_attributes); offset += page.product_attributes.length;
      if (!page.product_attributes.length || offset >= page.count) break;
    }
    const definition = definitions.find(item => item.id === body.selection.id);
    const categories = product.product.categories || [];
    const categoryId = definition?.categories?.find(category => categories.some(current => current.id === category.id))?.id;
    let selection: ReturnType<typeof descriptivePlan>[number];
    try { [selection] = descriptivePlan(definitions, [body.selection as DescriptiveSelection], categoryId); }
    catch (error) { throw new UpstreamError(error instanceof Error ? error.message : 'Thuộc tính không hợp lệ', 400); }
    const exists = product.product.product_attribute_values?.some(value => value.attribute?.id === selection.id);
    return NextResponse.json(await upstream(`/vendor/products/${body.productId}/attributes/batch`, { method: 'POST', token, sellerId: seller, body: exists ? { update: [selection] } : { add: [selection] } }));
  } catch (error) {
    return NextResponse.json({ message: error instanceof UpstreamError ? error.message : 'Không thể cập nhật thuộc tính' }, { status: error instanceof UpstreamError ? error.status : 500 });
  }
}
