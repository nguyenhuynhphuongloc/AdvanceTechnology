import { NextRequest, NextResponse } from 'next/server';
import { commerceMode } from '@/lib/commerce/config';
import { sameOrigin, sessionToken, upstream, UpstreamError } from '@/lib/commerce/server';
import { readSession } from '@/lib/commerce/session-server';

export async function POST(request: NextRequest) {
  try {
    if (!commerceMode) throw new UpstreamError('Not found', 404);
    if (!sameOrigin(request)) throw new UpstreamError('Invalid origin', 403);
    const body = await request.json();
    if (body.action === 'update-sku') {
      if (typeof body.offerId !== 'string' || !/^offer_[a-zA-Z0-9]+$/.test(body.offerId) || typeof body.sku !== 'string' || !/^[a-zA-Z0-9_-]{1,80}$/.test(body.sku)) throw new UpstreamError('Offer hoặc SKU không hợp lệ', 400);
      const token = await sessionToken('member');
      const seller = request.cookies.get('velin_commerce_seller')?.value;
      const session = await readSession('member', token, seller);
      if (!seller || session.selectedSeller !== seller) throw new UpstreamError('Hãy chọn seller hợp lệ', 403);
      return NextResponse.json(await upstream(`/vendor/offers/${body.offerId}`, { method: 'POST', token, sellerId: seller, body: { sku: body.sku } }));
    }
    const { productId, variantId, profileId, locationId, sku, currency, amount, quantity } = body;
    if (typeof productId !== 'string' || !/^prod_[a-zA-Z0-9]+$/.test(productId) || typeof variantId !== 'string' || !/^variant_[a-zA-Z0-9]+$/.test(variantId) || typeof profileId !== 'string' || !/^sp_[a-zA-Z0-9]+$/.test(profileId) || typeof locationId !== 'string' || !/^sloc_[a-zA-Z0-9]+$/.test(locationId) || typeof sku !== 'string' || !/^[a-zA-Z0-9_-]{1,80}$/.test(sku) || !['vnd', 'eur', 'usd'].includes(currency) || typeof amount !== 'string' || !(currency === 'vnd' ? /^\d{1,10}$/ : /^\d{1,10}(\.\d{1,2})?$/).test(amount) || Number(amount) <= 0 || !Number.isSafeInteger(quantity) || quantity < 0 || quantity > 1000000) throw new UpstreamError('Thông tin offer không hợp lệ', 400);
    const token = await sessionToken('member');
    const seller = request.cookies.get('velin_commerce_seller')?.value;
    const session = await readSession('member', token, seller);
    if (!seller || session.selectedSeller !== seller) throw new UpstreamError('Hãy chọn seller hợp lệ', 403);
    const [product, profiles, locations] = await Promise.all([
      upstream<{ product: { status: string; variants: { id: string }[] } }>(`/vendor/products/${productId}`, { token, sellerId: seller }),
      upstream<{ shipping_profiles: { id: string }[] }>('/vendor/shipping-profiles?limit=100', { token, sellerId: seller }),
      upstream<{ stock_locations: { id: string }[] }>('/vendor/stock-locations?limit=100', { token, sellerId: seller }),
    ]);
    if (product.product.status !== 'published' || !product.product.variants?.some(variant => variant.id === variantId)) throw new UpstreamError('Variant chưa được công bố hoặc không hợp lệ', 403);
    if (!profiles.shipping_profiles.some(profile => profile.id === profileId) || !locations.stock_locations.some(location => location.id === locationId)) throw new UpstreamError('Shipping profile hoặc kho không thuộc seller', 403);
    return NextResponse.json(await upstream('/vendor/offers', { method: 'POST', token, sellerId: seller, body: { sku, variant_id: variantId, shipping_profile_id: profileId, manage_inventory: true, allow_backorder: false, inventory_items: [{ sku, required_quantity: 1, stock_levels: [{ location_id: locationId, stocked_quantity: quantity }] }], prices: [{ currency_code: currency, amount: Number(amount) }] } }));
  } catch (error) {
    return NextResponse.json({ message: error instanceof UpstreamError ? error.message : 'Không thể tạo offer' }, { status: error instanceof UpstreamError ? error.status : 500 });
  }
}
