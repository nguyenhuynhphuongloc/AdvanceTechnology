'use client';
import { useEffect, useState } from 'react';
import SellerPageHeader from '@/components/seller/SellerPageHeader';
import { commerceRequest } from '@/lib/commerce/client';
import { useSellerAuth } from '@/lib/seller/auth-context';

type Seller = { name: string; handle: string; email: string; description?: string | null; phone?: string | null; logo?: string | null; banner?: string | null; status?: string };
export default function CommerceSellerShop() {
  const { selectedSeller } = useSellerAuth();
  const [seller, setSeller] = useState<Seller | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    setSeller(null); setLoading(true); setMessage('');
    commerceRequest<{ seller: Seller }>('data/vendor-seller', { signal: controller.signal }).then(data => setSeller(data.seller)).catch(error => { if (!controller.signal.aborted) setMessage(error.message); }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [selectedSeller]);
  async function save(event: React.FormEvent) {
    event.preventDefault(); if (!seller) return;
    setBusy(true); setMessage('');
    try { const data = await commerceRequest<{ seller: Seller }>('vendor/shop', { method: 'POST', body: JSON.stringify({ name: seller.name, description: seller.description || '', phone: seller.phone || '', logo: seller.logo || null, banner: seller.banner || null }) }); setSeller(data.seller); setMessage('Đã cập nhật cửa hàng.'); }
    catch (error) { setMessage(error instanceof Error ? error.message : 'Không thể cập nhật cửa hàng'); }
    finally { setBusy(false); }
  }
  async function upload(field: 'logo' | 'banner', file?: File) {
    if (!file || !seller) return;
    setBusy(true); setMessage('');
    try { const body = new FormData(); body.append('file', file); const response = await fetch('/api/commerce/vendor/upload', { method: 'POST', body }); const data = await response.json(); if (!response.ok) throw new Error(data.message || 'Tải ảnh thất bại'); setSeller(current => current ? { ...current, [field]: data.url } : current); }
    catch (error) { setMessage(error instanceof Error ? error.message : 'Tải ảnh thất bại'); }
    finally { setBusy(false); }
  }
  const input = 'mt-1 w-full rounded border border-gray-300 p-2 font-normal';
  return <div className="max-w-2xl"><SellerPageHeader title="My Shop" subtitle="Manage your shop information" />
    {loading ? <p>Loading...</p> : seller && <form onSubmit={save} className="space-y-4 rounded-xl border border-gray-200 bg-white p-6">
      <p className="text-sm text-gray-600">{seller.handle} · {seller.email} · {seller.status}</p>
      <label className="block text-sm font-semibold">Shop name<input className={input} required maxLength={200} value={seller.name} onChange={event => setSeller({ ...seller, name: event.target.value })} /></label>
      <label className="block text-sm font-semibold">Description<textarea className={input} maxLength={2000} value={seller.description || ''} onChange={event => setSeller({ ...seller, description: event.target.value })} /></label>
      <label className="block text-sm font-semibold">Phone<input className={input} maxLength={40} value={seller.phone || ''} onChange={event => setSeller({ ...seller, phone: event.target.value })} /></label>
      {(['logo', 'banner'] as const).map(field => <div key={field}><label className="block text-sm font-semibold">{field === 'logo' ? 'Logo' : 'Banner'}<input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} className={input} onChange={event => { void upload(field, event.target.files?.[0]); event.target.value = ''; }} /></label>{seller[field] && <div className="mt-2"><img src={seller[field]!} alt={field} className="max-h-32 rounded object-contain" /><button type="button" disabled={busy} className="text-sm text-blue-700 underline" onClick={() => setSeller({ ...seller, [field]: null })}>Remove</button></div>}</div>)}
      <button className="rounded bg-blue-600 px-4 py-2 text-white disabled:opacity-50" disabled={busy}>{busy ? 'Saving...' : 'Save changes'}</button>
    </form>}{message && <p role="status" className="mt-4">{message}</p>}</div>;
}
