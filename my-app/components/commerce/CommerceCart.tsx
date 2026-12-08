'use client';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { Button, Card, CardContent } from '@/components/marketplace/MarketplaceUI';
import { commerceRequest } from '@/lib/commerce/client';
import { formatCommercePrice } from '@/lib/commerce/catalog';

type Item = { id: string; title?: string; variant_title?: string; quantity: number; total?: number | null; metadata?: { offer_id?: string } };
type Cart = { id: string; currency_code: string; items: Item[]; total?: number | null };
export default function CommerceCart() {
  const [cart, setCart] = useState<Cart | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sellers, setSellers] = useState<Record<string, { id: string; name: string }>>({});
  const load = useCallback(async () => { const result = await commerceRequest<{ cart: Cart | null; sellers?: Record<string, { id: string; name: string }> }>('customer/cart'); if (result.cart && !result.sellers) throw new Error('Thiếu thông tin seller trong giỏ hàng'); setCart(result.cart); setSellers(result.sellers || {}); }, []);
  useEffect(() => { load().catch(err => setError(err.message)).finally(() => setLoading(false)); }, [load]);
  async function change(action: 'update' | 'remove', lineId: string, quantity?: number) {
    setBusy(true); setError('');
    try { await commerceRequest('customer/cart', { method: 'POST', body: JSON.stringify({ action, lineId, quantity }) }); await load(); }
    catch (err) { setError(err instanceof Error ? err.message : 'Không thể cập nhật giỏ hàng'); }
    finally { setBusy(false); }
  }
  async function reset() {
    setBusy(true); setError('');
    try { await commerceRequest('customer/cart', { method: 'POST', body: JSON.stringify({ action: 'reset' }) }); await load(); }
    catch (err) { setError(err instanceof Error ? err.message : 'Không thể đổi giỏ hàng'); }
    finally { setBusy(false); }
  }
  const groups = new Map<string, { name: string; items: Item[] }>();
  for (const item of cart?.items || []) {
    const seller = item.metadata?.offer_id ? sellers[item.metadata.offer_id] : undefined;
    const key = seller?.id || 'unavailable';
    if (!groups.has(key)) groups.set(key, { name: seller?.name || 'Seller không khả dụng', items: [] });
    groups.get(key)!.items.push(item);
  }
  return <div className="container mx-auto px-4 py-8"><h1 className="mb-6 text-3xl font-bold">Shopping Cart</h1><p className="mb-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">Chọn từng nhóm seller đang được tích hợp. Tổng giỏ hàng do Commerce tính, chưa bao gồm phí shipping chưa chọn.</p>{error && <p role="alert" className="mb-4 text-red-700">{error}</p>}{loading ? <p>Loading...</p> : !cart || cart.items.length === 0 ? <Card><CardContent className="space-y-3 p-6"><p>Giỏ hàng trống.</p>{cart && <Button variant="outline" disabled={busy} onClick={() => void reset()}>Đổi region cho giỏ mới</Button>}<Link className="block text-blue-700 underline" href="/marketplace/products">Browse products</Link></CardContent></Card> : <div className="space-y-4">{Array.from(groups, ([id, group]) => <Card key={id}><CardContent className="p-4"><h2 className="mb-3 font-semibold">{group.name}</h2>{group.items.map(item => <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 border-t py-3"><div><p className="font-semibold">{item.title || 'Product'}</p><p className="text-sm text-gray-600">{item.variant_title || '—'}</p><p>{formatCommercePrice(item.total, cart.currency_code)}</p></div><div className="flex items-center gap-2"><Button variant="outline" disabled={busy || item.quantity <= 1} onClick={() => void change('update', item.id, item.quantity - 1)}>−</Button><span aria-label="Quantity">{item.quantity}</span><Button variant="outline" disabled={busy || item.quantity >= 100} onClick={() => void change('update', item.id, item.quantity + 1)}>+</Button><Button variant="outline" disabled={busy} onClick={() => void change('remove', item.id)}>Remove</Button></div></div>)}</CardContent></Card>)}<Card><CardContent className="p-4"><p className="font-semibold">Total: {formatCommercePrice(cart.total, cart.currency_code)}</p><Link href="/marketplace/checkout" className="mt-4 inline-block rounded bg-blue-600 px-4 py-2 text-white">Checkout</Link></CardContent></Card></div>}</div>;
}
