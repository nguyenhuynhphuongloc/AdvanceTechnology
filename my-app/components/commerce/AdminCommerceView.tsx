'use client';
import { useEffect, useState } from 'react';
import AdminPageHeader from '@/components/admin/AdminPageHeader';
import { commerceRequest } from '@/lib/commerce/client';

type Seller = { id: string; name: string; email?: string; status: string };
type Rate = { id: string; name: string; code: string; type: string; value: number; is_enabled: boolean };
type Region = { id: string; name: string; currency_code: string };
export default function AdminCommerceView({ kind }: { kind: 'sellers' | 'commissions' }) {
  const [sellers, setSellers] = useState<Seller[]>([]);
  const [rates, setRates] = useState<Rate[]>([]);
  const [count, setCount] = useState(0);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState('');
  const [regions, setRegions] = useState<Region[]>([]);
  const [selection, setSelection] = useState<Record<string, string>>({});
  const [actionMessage, setActionMessage] = useState('');
  const [offset, setOffset] = useState(0);
  useEffect(() => { setOffset(0); }, [kind]);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError('');
    const options = { signal: controller.signal };
    const load = kind === 'sellers'
      ? Promise.all([commerceRequest<{ sellers: Seller[]; count: number }>(`data/admin-sellers?offset=${offset}`, options), commerceRequest<{ regions: Region[] }>('data/store-regions', options)]).then(([data, regionData]) => { setSellers(data.sellers); setCount(data.count); setRegions(regionData.regions); })
      : commerceRequest<{ commission_rates: Rate[]; count: number }>(`data/admin-commission-rates?offset=${offset}`, options).then(data => { setRates(data.commission_rates); setCount(data.count); });
    load.catch(err => { if (!controller.signal.aborted) setError(err.message); }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [kind, offset]);
  async function changeSeller(seller: Seller, action: 'approve' | 'suspend' | 'unsuspend') {
    if (!window.confirm(`${action} ${seller.name}?`)) return;
    const reason = action === 'suspend' ? window.prompt('Lý do tạm ngưng (không bắt buộc):') : undefined;
    if (reason === null) return;
    setActionMessage(''); setBusy(seller.id);
    try {
      const result = await commerceRequest<{ seller: Seller }>('admin/seller', { method: 'POST', body: JSON.stringify({ sellerId: seller.id, action, reason }) });
      setSellers(previous => previous.map(item => item.id === result.seller.id ? result.seller : item));
    } catch (err) { setActionMessage(err instanceof Error ? err.message : 'Không thể cập nhật seller'); }
    finally { setBusy(''); }
  }
  async function assignRegion(seller: Seller) {
    const regionId = selection[seller.id];
    if (!regionId) { setActionMessage('Hãy chọn region trước.'); return; }
    setBusy(seller.id); setActionMessage('');
    try { await commerceRequest('admin/seller-region', { method: 'POST', body: JSON.stringify({ sellerId: seller.id, regionId }) }); setActionMessage(`Đã gán region cho ${seller.name}.`); }
    catch (err) { setActionMessage(err instanceof Error ? err.message : 'Không thể gán region'); }
    finally { setBusy(''); }
  }
  return <div><AdminPageHeader title={kind === 'sellers' ? 'Sellers' : 'Commissions'} subtitle={kind === 'sellers' ? 'Users & Sellers' : 'Finance'} description={kind === 'sellers' ? 'Commerce seller accounts' : 'Commerce commission rate configuration'} />
    <p className="mb-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{kind === 'sellers' ? 'Có thể duyệt, tạm ngưng và gán region cho seller.' : 'Chỉ xem cấu hình hiện tại. Đây không phải báo cáo doanh thu hay payout.'}</p>
    {actionMessage && <p role="status" className="mb-3">{actionMessage}</p>}
    {loading ? <p>Loading...</p> : error ? <p role="alert" className="text-red-700">{error}</p> : <><p className="mb-3 text-sm text-gray-600">Hiển thị {kind === 'sellers' ? sellers.length : rates.length} / {count} kết quả.</p><div className="overflow-x-auto rounded-xl border bg-white"><table className="w-full text-left text-sm"><thead><tr className="border-b bg-gray-50"><th className="p-3">Name</th><th className="p-3">{kind === 'sellers' ? 'Email' : 'Type'}</th><th className="p-3">{kind === 'sellers' ? 'Status' : 'Value'}</th></tr></thead><tbody>
      {kind === 'sellers' ? sellers.map(seller => <tr key={seller.id} className="border-b"><td className="p-3">{seller.name}</td><td className="p-3">{seller.email || '—'}</td><td className="p-3">{seller.status} {seller.status === 'pending_approval' && <button disabled={!!busy} className="ml-2 text-blue-700 underline" onClick={() => void changeSeller(seller, 'approve')}>Approve</button>}{seller.status === 'open' && <button disabled={!!busy} className="ml-2 text-red-700 underline" onClick={() => void changeSeller(seller, 'suspend')}>Suspend</button>}{seller.status === 'suspended' && <button disabled={!!busy} className="ml-2 text-blue-700 underline" onClick={() => void changeSeller(seller, 'unsuspend')}>Restore</button>}<div className="mt-2"><select aria-label={`Region for ${seller.name}`} className="rounded border p-1" value={selection[seller.id] || ''} onChange={event => setSelection(previous => ({ ...previous, [seller.id]: event.target.value }))}><option value="">Chọn region</option>{regions.map(region => <option key={region.id} value={region.id}>{region.name} ({region.currency_code.toUpperCase()})</option>)}</select><button disabled={!!busy || !selection[seller.id]} className="ml-2 text-blue-700 underline disabled:opacity-50" onClick={() => void assignRegion(seller)}>Assign</button></div></td></tr>) : rates.map(rate => <tr key={rate.id} className="border-b"><td className="p-3">{rate.name}</td><td className="p-3">{rate.type}</td><td className="p-3">{rate.value}</td></tr>)}
    </tbody></table>{count === 0 && <p className="p-6 text-gray-600">Chưa có dữ liệu.</p>}</div><div className="mt-4 flex gap-2"><button className="rounded border px-3 py-2 disabled:opacity-50" disabled={loading || offset === 0} onClick={() => setOffset(Math.max(0, offset - 20))}>Previous</button><button className="rounded border px-3 py-2 disabled:opacity-50" disabled={loading || offset + (kind === 'sellers' ? sellers.length : rates.length) >= count} onClick={() => setOffset(offset + 20)}>Next</button></div></>}
  </div>;
}
