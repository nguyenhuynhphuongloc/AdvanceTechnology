'use client';
import { useEffect, useState } from 'react';
import { commerceRequest } from '@/lib/commerce/client';
import { formatCommercePrice } from '@/lib/commerce/catalog';
import { useSellerAuth } from '@/lib/seller/auth-context';

type Order = { id: string; display_id?: number; status?: string; currency_code?: string; total?: number; payment_status?: string; fulfillment_status?: string; seller_count?: number };
function List({ actor, seller }: { actor: 'customer' | 'vendor' | 'admin'; seller?: string | null }) {
  const [rows, setRows] = useState<Order[]>([]);
  const [count, setCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [locations, setLocations] = useState<{ id: string; name: string }[]>([]);
  const [location, setLocation] = useState('');
  const [busy, setBusy] = useState('');
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    setRows([]); setCount(0); setError(''); setLocations([]); setLocation('');
    if (actor === 'vendor' && !seller) return;
    const controller = new AbortController();
    setLoading(true);
    const orders = commerceRequest<{ orders?: Order[]; order_groups?: Order[]; count: number }>(`data/${actor === 'admin' ? 'admin-order-groups' : actor + '-orders'}`, { signal: controller.signal });
    const stock = actor === 'vendor' ? commerceRequest<{ stock_locations: { id: string; name: string }[] }>('data/vendor-locations', { signal: controller.signal }) : Promise.resolve(null);
    Promise.all([orders, stock]).then(([data, stockData]) => { const items = actor === 'admin' ? data.order_groups : data.orders; if (!Array.isArray(items) || typeof data.count !== 'number' || (stockData && !Array.isArray(stockData.stock_locations))) throw new Error('Commerce trả về dữ liệu không hợp lệ'); setRows(items); setCount(data.count); if (stockData) setLocations(stockData.stock_locations); }).catch(err => { if (!controller.signal.aborted) setError(err.message); }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [actor, seller, revision]);
  async function fulfill(orderId: string) {
    if (!location || !window.confirm('Tạo fulfillment cho toàn bộ đơn hàng này?')) return;
    setBusy(orderId); setError('');
    try { await commerceRequest('vendor/fulfillment', { method: 'POST', body: JSON.stringify({ orderId, locationId: location }) }); setRevision(value => value + 1); }
    catch (err) { setError(err instanceof Error ? err.message : 'Không thể tạo fulfillment'); }
    finally { setBusy(''); }
  }
  return <div className={actor === 'customer' ? 'container mx-auto px-4 py-8' : ''}><h1 className="mb-4 text-3xl font-bold">{actor === 'admin' ? 'Order Groups' : 'Orders'}</h1><p className="mb-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{actor === 'vendor' ? 'Có thể tạo fulfillment toàn bộ đơn từ kho được chọn; tracking và phân trang đang được tích hợp.' : 'Chỉ xem danh sách Commerce; chi tiết và phân trang đang được tích hợp.'}</p>{loading ? <p>Loading...</p> : error ? <p role="alert" className="text-red-700">{error}</p> : <>{actor === 'vendor' && <label className="mb-3 block text-sm">Kho fulfillment <select className="ml-2 rounded border p-2" value={location} onChange={event => setLocation(event.target.value)}><option value="">Chọn kho</option>{locations.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>}<p className="mb-3 text-sm text-gray-600">Hiển thị {rows.length} / {count} kết quả.</p><div className="overflow-x-auto rounded-xl border bg-white"><table className="w-full text-left text-sm"><thead><tr className="border-b bg-gray-50"><th className="p-3">Order</th><th className="p-3">{actor === 'admin' ? 'Sellers' : 'Status'}</th><th className="p-3">{actor === 'admin' ? 'ID' : 'Total'}</th><th className="p-3">{actor === 'admin' ? '' : 'Payment / Fulfillment'}</th></tr></thead><tbody>{rows.map(row => <tr key={row.id} className="border-b"><td className="p-3">{row.display_id ? `#${row.display_id}` : row.id}</td><td className="p-3">{actor === 'admin' ? row.seller_count ?? '—' : row.status || '—'}</td><td className="p-3">{actor === 'admin' ? row.id : formatCommercePrice(row.total, row.currency_code)}</td><td className="p-3">{actor === 'admin' ? '' : `${row.payment_status || '—'} / ${row.fulfillment_status || '—'}`}{actor === 'vendor' && row.fulfillment_status === 'not_fulfilled' && <button className="ml-2 text-blue-700 underline disabled:opacity-50" disabled={!location || !!busy} onClick={() => void fulfill(row.id)}>Create fulfillment</button>}</td></tr>)}</tbody></table>{count === 0 && <p className="p-6 text-gray-600">Chưa có đơn hàng.</p>}</div></>}</div>;
}
export function CustomerOrders() { return <List actor="customer" />; }
export function SellerOrders() { const { selectedSeller } = useSellerAuth(); return <List actor="vendor" seller={selectedSeller} />; }
export function AdminOrderGroups() { return <List actor="admin" />; }
