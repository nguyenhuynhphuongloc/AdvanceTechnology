import { commerceRequest } from './client';

export async function addOfferToCart(offerId: string, region: string, quantity = 1) {
  const current = await commerceRequest<{ cart: { region_id: string } | null }>('customer/cart');
  if (current.cart && current.cart.region_id !== region) throw new Error('Giỏ hàng đang dùng region khác; hãy làm trống giỏ và chọn đổi region tại trang giỏ hàng.');
  if (!current.cart) await commerceRequest('customer/cart', { method: 'POST', body: JSON.stringify({ action: 'create', regionId: region }) });
  return commerceRequest('customer/cart', { method: 'POST', body: JSON.stringify({ action: 'add', offerId, quantity }) });
}
