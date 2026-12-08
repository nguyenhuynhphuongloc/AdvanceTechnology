import { NextRequest, NextResponse } from 'next/server';
import { commerceMode } from '@/lib/commerce/config';
import { sessionToken, upstream, UpstreamError } from '@/lib/commerce/server';
import { readSession } from '@/lib/commerce/session-server';

export async function GET(request: NextRequest, context: { params: Promise<{ resource: string }> }) {
  try {
    if (!commerceMode) throw new UpstreamError('Not found', 404);
    const { resource } = await context.params;
    const paging = () => {
      const raw = request.nextUrl.searchParams.get('offset');
      if (raw === null) return '';
      const value = Number(raw);
      if (!/^\d+$/.test(raw) || !Number.isSafeInteger(value) || value > 10000) throw new UpstreamError('Trang không hợp lệ', 400);
      return `?limit=20&offset=${value}`;
    };
    let data: unknown;
    if (resource === 'store-products') data = await upstream('/store/products', { store: true });
    else if (resource === 'customer-orders') {
      const token = await sessionToken('customer');
      data = await upstream('/store/orders', { token, store: true });
    }
    else if (resource === 'store-regions') data = await upstream('/store/regions', { store: true });
    else if (resource === 'store-sellers') {
      const handle = request.nextUrl.searchParams.get('handle') || '';
      const q = request.nextUrl.searchParams.get('q') || '';
      const offset = Number(request.nextUrl.searchParams.get('offset') || 0);
      if ((handle && !/^[a-z0-9][a-z0-9-]{0,199}$/.test(handle)) || q.length > 120 || !Number.isSafeInteger(offset) || offset < 0 || offset > 10000) throw new UpstreamError('Tham số cửa hàng không hợp lệ', 400);
      const params = new URLSearchParams({ limit: '20', offset: String(offset) });
      if (handle) params.set('handle', handle);
      if (q.trim()) params.set('q', q.trim());
      data = await upstream(`/store/sellers?${params}`, { store: true });
    }
    else if (resource === 'store-offers') {
      const region = request.nextUrl.searchParams.get('region_id') || '';
      const q = request.nextUrl.searchParams.get('q') || '';
      const order = request.nextUrl.searchParams.get('order') || '-created_at';
      const seller = request.nextUrl.searchParams.get('seller_id') || '';
      const offset = Number(request.nextUrl.searchParams.get('offset') || 0);
      if (!/^reg_[a-zA-Z0-9]+$/.test(region) || (seller && !/^sel_[a-zA-Z0-9]+$/.test(seller)) || q.length > 120 || !['created_at', '-created_at'].includes(order) || !Number.isSafeInteger(offset) || offset < 0 || offset > 10000) throw new UpstreamError('Tham số tìm kiếm không hợp lệ', 400);
      const params = new URLSearchParams({ region_id: region, limit: '20', offset: String(offset), order, fields: '+calculated_price,+inventory_quantity,+product.title,+product.thumbnail,+product.handle' });
      if (q.trim()) params.set('q', q.trim());
      if (seller) params.set('seller_id', seller);
      data = await upstream(`/store/offers?${params}`, { store: true });
    }
    else if (resource === 'store-product') {
      const handle = request.nextUrl.searchParams.get('handle') || '';
      const region = request.nextUrl.searchParams.get('region_id') || '';
      const offset = Number(request.nextUrl.searchParams.get('offset') || 0);
      if (!/^[a-z0-9][a-z0-9-]{0,199}$/.test(handle) || !/^reg_[a-zA-Z0-9]+$/.test(region) || !Number.isSafeInteger(offset) || offset < 0 || offset > 10000) throw new UpstreamError('Thông tin sản phẩm không hợp lệ', 400);
      const productQuery = new URLSearchParams({ handle, limit: '1' });
      const products = await upstream<{ products: { id: string }[] }>(`/store/products?${productQuery}`, { store: true });
      const product = products.products[0];
      if (!product) throw new UpstreamError('Không tìm thấy sản phẩm', 404);
      const offerQuery = new URLSearchParams({ product_id: product.id, region_id: region, limit: '20', offset: String(offset), fields: '+calculated_price,+inventory_quantity,+product.title,+product.thumbnail,+product.handle' });
      const result = await upstream<{ offers: unknown[] }>(`/store/offers?${offerQuery}`, { store: true });
      data = { product, offers: result.offers };
    }
    else if (['admin-products', 'admin-sellers', 'admin-product-changes', 'admin-order-groups', 'admin-commission-rates', 'admin-payouts', 'admin-reviews', 'admin-promotions'].includes(resource)) {
      const token = await sessionToken('user');
      const routes: Record<string, string> = { 'admin-products': '/admin/products', 'admin-sellers': '/admin/sellers', 'admin-product-changes': '/admin/product-changes', 'admin-order-groups': '/admin/order-groups', 'admin-commission-rates': '/admin/commission-rates', 'admin-payouts': '/admin/payouts', 'admin-reviews': '/admin/reviews', 'admin-promotions': '/admin/promotions' };
      data = await upstream(routes[resource] + paging(), { token });
    } else if (['vendor-products', 'vendor-product', 'vendor-attributes', 'vendor-categories', 'vendor-seller', 'vendor-offers', 'vendor-inventory', 'vendor-orders', 'vendor-locations', 'vendor-profiles', 'vendor-regions', 'vendor-reviews', 'vendor-promotions'].includes(resource)) {
      const token = await sessionToken('member');
      const selected = request.cookies.get('velin_commerce_seller')?.value;
      const session = await readSession('member', token, selected);
      if (!selected || session.selectedSeller !== selected) throw new UpstreamError('Hãy chọn seller hợp lệ', 403);
      const routes: Record<string, string> = { 'vendor-products': '/vendor/products', 'vendor-attributes': '/vendor/product-attributes', 'vendor-categories': '/vendor/product-categories', 'vendor-seller': '/vendor/sellers/me', 'vendor-offers': '/vendor/offers', 'vendor-inventory': '/vendor/inventory-items', 'vendor-orders': '/vendor/orders', 'vendor-locations': '/vendor/stock-locations', 'vendor-profiles': '/vendor/shipping-profiles', 'vendor-regions': '/vendor/regions', 'vendor-reviews': '/vendor/reviews', 'vendor-promotions': '/vendor/promotions' };
      if (resource === 'vendor-product') {
        const id = request.nextUrl.searchParams.get('id') || '';
        if (!/^prod_[a-zA-Z0-9]+$/.test(id)) throw new UpstreamError('Sản phẩm không hợp lệ', 400);
        data = await upstream(`/vendor/products/${id}`, { token, sellerId: selected });
      } else data = await upstream(routes[resource] + paging(), { token, sellerId: selected });
    } else throw new UpstreamError('Not found', 404);
    return NextResponse.json(data);
  } catch (error) {
    return NextResponse.json({ message: error instanceof UpstreamError ? error.message : 'Không thể xử lý yêu cầu' }, { status: error instanceof UpstreamError ? error.status : 500 });
  }
}
