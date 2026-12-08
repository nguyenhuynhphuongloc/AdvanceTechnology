import { NextRequest, NextResponse } from 'next/server';
import { commerceMode } from '@/lib/commerce/config';
import { sameOrigin, sessionToken, upstream, UpstreamError } from '@/lib/commerce/server';
import { readSession } from '@/lib/commerce/session-server';
import { descriptivePlan, variantPlan, type Attribute, type Selection, type DescriptiveSelection } from '@/lib/commerce/product-options';

export async function POST(request: NextRequest) {
  try {
    if (!commerceMode) throw new UpstreamError('Not found', 404);
    if (!sameOrigin(request)) throw new UpstreamError('Invalid origin', 403);
    const body = await request.json();
    if (typeof body.title !== 'string' || !body.title.trim() || body.title.length > 200 || (body.description !== undefined && (typeof body.description !== 'string' || body.description.length > 2000))) throw new UpstreamError('Thông tin sản phẩm không hợp lệ', 400);
    if (body.variantTitle !== undefined && (typeof body.variantTitle !== 'string' || !body.variantTitle.trim() || body.variantTitle.length > 100)) throw new UpstreamError('Tên biến thể không hợp lệ', 400);
    if (body.imageUrl !== undefined) {
      if (typeof body.imageUrl !== 'string' || body.imageUrl.length > 2048) throw new UpstreamError('Đường dẫn ảnh không hợp lệ', 400);
      try { if (!['http:', 'https:'].includes(new URL(body.imageUrl).protocol)) throw new Error(); } catch { throw new UpstreamError('Đường dẫn ảnh không hợp lệ', 400); }
    }
    if (body.images !== undefined && (!Array.isArray(body.images) || body.images.length > 10 || body.images.some((url: unknown) => { if (typeof url !== 'string' || url.length > 2048) return true; try { return !['http:', 'https:'].includes(new URL(url).protocol); } catch { return true; } }) || new Set(body.images).size !== body.images.length || (body.thumbnail && !body.images.includes(body.thumbnail)))) throw new UpstreamError('Danh sách ảnh không hợp lệ', 400);
    const token = await sessionToken('member');
    const seller = request.cookies.get('velin_commerce_seller')?.value;
    const session = await readSession('member', token, seller);
    if (!seller || session.selectedSeller !== seller) throw new UpstreamError('Hãy chọn seller hợp lệ', 403);
    const variantTitle = body.variantTitle?.trim() || 'Standard';
    if (body.categoryId !== undefined && (typeof body.categoryId !== 'string' || !/^pcat_[a-zA-Z0-9]+$/.test(body.categoryId))) throw new UpstreamError('Danh mục không hợp lệ', 400);
    let plan: ReturnType<typeof variantPlan> | undefined;
    let descriptive: ReturnType<typeof descriptivePlan> = [];
    if (body.selections !== undefined || body.descriptive !== undefined) {
      if (!Array.isArray(body.selections) || body.selections.some((item: Selection) => !item || typeof item.id !== 'string' || !Array.isArray(item.valueIds) || item.valueIds.some(value => typeof value !== 'string')) || (body.descriptive !== undefined && (!Array.isArray(body.descriptive) || body.descriptive.some((item: DescriptiveSelection) => !item || typeof item.id !== 'string' || (item.valueIds !== undefined && (!Array.isArray(item.valueIds) || item.valueIds.some(value => typeof value !== 'string'))))))) throw new UpstreamError('Thuộc tính không hợp lệ', 400);
      const definitions: Attribute[] = [];
      let offset = 0;
      do {
        const page = await upstream<{ product_attributes: Attribute[]; count: number }>(`/vendor/product-attributes?limit=100&offset=${offset}`, { token, sellerId: seller });
        definitions.push(...page.product_attributes); offset += page.product_attributes.length;
        if (!page.product_attributes.length || offset >= page.count) break;
      } while (true);
      try {
        plan = variantPlan(definitions, body.selections, body.categoryId); descriptive = descriptivePlan(definitions, body.descriptive || [], body.categoryId);
        const selectedIds = new Set([...plan.attributes, ...descriptive].map(item => item.id));
        const missing = definitions.find(item => item.is_active && item.is_required && (!item.categories?.length || item.categories.some(category => category.id === body.categoryId)) && !selectedIds.has(item.id));
        if (missing) throw new Error(`Cần chọn thuộc tính ${missing.name}.`);
      } catch (error) { throw new UpstreamError(error instanceof Error ? error.message : 'Thuộc tính không hợp lệ', 400); }
    }
    const images: string[] = body.images || (body.imageUrl ? [body.imageUrl] : []);
    return NextResponse.json(await upstream('/vendor/products', { method: 'POST', token, sellerId: seller, body: { title: body.title.trim(), description: body.description || undefined, ...(body.categoryId ? { categories: [{ id: body.categoryId }] } : {}), ...((plan?.attributes.length || descriptive.length) ? { attributes: [...(plan?.attributes || []), ...descriptive] } : {}), ...(plan?.attributes.length ? { variants: plan.variants } : { variants: [{ title: variantTitle }] }), ...(images.length ? { thumbnail: body.thumbnail || images[0], images: images.map(url => ({ url })) } : {}) } }));
  } catch (error) {
    return NextResponse.json({ message: error instanceof UpstreamError ? error.message : 'Không thể tạo sản phẩm' }, { status: error instanceof UpstreamError ? error.status : 500 });
  }
}
