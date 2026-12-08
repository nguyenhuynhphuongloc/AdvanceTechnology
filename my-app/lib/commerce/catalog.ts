export type CommerceRegion = { id: string; name: string; currency_code: string };
export type StoreOffer = { id: string; product?: { title?: string; thumbnail?: string; handle?: string }; seller?: { name?: string }; product_variant?: { title?: string }; calculated_price?: { calculated_amount?: number | null; currency_code?: string; is_calculated_price_tax_inclusive?: boolean } | null; inventory_quantity?: number | null; in_stock?: boolean };

export function formatCommercePrice(amount: number | null | undefined, currency: string | undefined): string {
  if (typeof amount !== 'number' || !Number.isFinite(amount) || !currency) return 'Giá chưa có';
  try { return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: currency.toUpperCase() }).format(amount); }
  catch { return 'Giá chưa có'; }
}
