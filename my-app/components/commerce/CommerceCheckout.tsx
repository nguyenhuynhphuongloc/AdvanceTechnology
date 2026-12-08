'use client';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button, Card, CardContent, CardHeader, CardTitle } from '@/components/marketplace/MarketplaceUI';
import { commerceRequest } from '@/lib/commerce/client';
import { formatCommercePrice } from '@/lib/commerce/catalog';

type Address = { id: string; first_name: string; last_name: string; address_1: string; city: string; country_code: string };
type ShippingOption = { id: string; name: string; calculated_price?: { calculated_amount?: number; currency_code?: string } };
type Data = { cart: { id: string; total: number; currency_code: string; shipping_address?: unknown; items: unknown[]; completed_at?: string | null }; addresses: Address[]; shipping: Record<string, ShippingOption[]>; manualEnabled: boolean; sellerNames?: Record<string, string> };
export default function CommerceCheckout() {
  const router = useRouter();
  const [data, setData] = useState<Data | null>(null);
  const [address, setAddress] = useState('');
  const [selections, setSelections] = useState<Record<string, string>>({});
  const [shippingReady, setShippingReady] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const load = useCallback(async () => {
    const [checkout, cart] = await Promise.all([commerceRequest<Data>('customer/checkout'), commerceRequest<{ sellers?: Record<string, { id: string; name: string }> }>('customer/cart')]);
    const sellerNames = Object.fromEntries(Object.values(cart.sellers || {}).map(seller => [seller.id, seller.name]));
    setData({ ...checkout, sellerNames });
  }, []);
  useEffect(() => { load().catch(err => setError(err.message)).finally(() => setLoading(false)); }, [load]);
  async function perform(action: 'address' | 'shipping' | 'complete', extra: Record<string, unknown> = {}) {
    setBusy(true); setError(''); setMessage('');
    try {
      const result = await commerceRequest<{ order_group?: { id: string; seller_count: number } }>('customer/checkout', { method: 'POST', body: JSON.stringify({ action, ...extra }) });
      if (action === 'complete') { setMessage(`Đã tạo nhóm đơn ${result.order_group?.id}. Thanh toán thử nghiệm chỉ được ủy quyền.`); router.push('/marketplace/orders'); return; }
      await load();
      if (action === 'address') { setSelections({}); setShippingReady(false); }
      if (action === 'shipping') { setShippingReady(true); setMessage('Đã cập nhật phương thức giao hàng.'); }
    } catch (err) { setError(err instanceof Error ? err.message : 'Checkout không thành công'); }
    finally { setBusy(false); }
  }
  const sellers = Object.keys(data?.shipping || {});
  return <div className="container mx-auto max-w-4xl px-4 py-8 space-y-6"><h1 className="text-3xl font-bold">Checkout</h1><p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">Chỉ dùng provider thử nghiệm của môi trường local. Đây không phải COD hoặc giao dịch thanh toán thật.</p>{error && <p role="alert" className="text-red-700">{error}</p>}{message && <p role="status">{message}</p>}{loading ? <p>Loading...</p> : data && <><Card><CardHeader><CardTitle>Shipping Address</CardTitle></CardHeader><CardContent className="space-y-3">{!data.addresses.length ? <p>Chưa có địa chỉ. <Link className="text-blue-700 underline" href="/marketplace/addresses">Thêm địa chỉ</Link></p> : <><label>Address <select className="ml-2 rounded border p-2" value={address} onChange={event => setAddress(event.target.value)}><option value="">Chọn địa chỉ</option>{data.addresses.map(item => <option key={item.id} value={item.id}>{item.first_name} {item.last_name} · {item.address_1}, {item.city} ({item.country_code.toUpperCase()})</option>)}</select></label><Button variant="outline" disabled={!address || busy} onClick={() => void perform('address', { addressId: address })}>Use address</Button></>}</CardContent></Card>
    <Card><CardHeader><CardTitle>Shipping Options</CardTitle></CardHeader><CardContent className="space-y-3">{!data.cart.shipping_address ? <p>Chọn địa chỉ trước.</p> : !sellers.length ? <p>Không có phương thức giao hàng phù hợp.</p> : <>{sellers.map(seller => <label className="block" key={seller}>Seller {data.sellerNames?.[seller] || seller}<select className="ml-2 rounded border p-2" value={selections[seller] || ''} onChange={event => { setShippingReady(false); setSelections(previous => ({ ...previous, [seller]: event.target.value })); }}><option value="">Chọn shipping</option>{data.shipping[seller].map(option => <option key={option.id} value={option.id}>{option.name} — {formatCommercePrice(option.calculated_price?.calculated_amount, option.calculated_price?.currency_code)}</option>)}</select></label>)}<Button variant="outline" disabled={busy || sellers.some(seller => !selections[seller])} onClick={() => void perform('shipping', { selections })}>Apply shipping</Button></>}</CardContent></Card>
    <Card><CardHeader><CardTitle>Order Summary</CardTitle></CardHeader><CardContent className="space-y-3"><p>Total: {formatCommercePrice(data.cart.total, data.cart.currency_code)}</p>{!data.manualEnabled && <p>Provider thử nghiệm chưa được bật trong cấu hình local.</p>}<Button disabled={busy || !shippingReady || !data.manualEnabled || !data.cart.items?.length} onClick={() => { if (window.confirm('Tạo đơn giả lập bằng provider thử nghiệm?')) void perform('complete'); }}>Place test order</Button></CardContent></Card></>}</div>;
}
