'use client';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { commerceRequest } from '@/lib/commerce/client';

type Address = { id: string; first_name: string; last_name: string; address_1: string; address_2?: string; city: string; province?: string; postal_code?: string; country_code: string; phone?: string };
const blank = { first_name: '', last_name: '', address_1: '', address_2: '', city: '', province: '', postal_code: '', country_code: 'vn', phone: '' };
const fields = [ ['first_name', 'First name'], ['last_name', 'Last name'], ['address_1', 'Address'], ['address_2', 'Address line 2'], ['city', 'City'], ['province', 'Province'], ['postal_code', 'Postal code'], ['country_code', 'Country code (ISO 2)'], ['phone', 'Phone'] ] as const;
export default function CustomerAddresses() {
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [form, setForm] = useState(blank);
  const [editing, setEditing] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const load = useCallback(async () => { const result = await commerceRequest<{ addresses: Address[] }>('customer/addresses'); if (!Array.isArray(result.addresses)) throw new Error('Địa chỉ trả về không hợp lệ'); setAddresses(result.addresses); }, []);
  useEffect(() => { load().catch(err => setError(err.message)).finally(() => setLoading(false)); }, [load]);
  async function submit(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setError('');
    try { await commerceRequest('customer/addresses', { method: 'POST', body: JSON.stringify({ action: editing ? 'update' : 'create', ...(editing ? { id: editing } : {}), address: form }) }); await load(); setForm(blank); setEditing(''); }
    catch (err) { setError(err instanceof Error ? err.message : 'Không thể lưu địa chỉ'); }
    finally { setBusy(false); }
  }
  async function remove(id: string) {
    if (!window.confirm('Xóa địa chỉ này?')) return;
    setBusy(true); setError('');
    try { await commerceRequest('customer/addresses', { method: 'POST', body: JSON.stringify({ action: 'delete', id }) }); await load(); }
    catch (err) { setError(err instanceof Error ? err.message : 'Không thể xóa địa chỉ'); }
    finally { setBusy(false); }
  }
  return <div className="max-w-4xl mx-auto px-4 py-6 space-y-6"><Link href="/marketplace/profile" className="text-sm text-blue-500 hover:underline">← Back to Profile</Link><h1 className="text-2xl font-bold text-gray-900">My Addresses</h1>
    {error && <p role="alert" className="text-red-700">{error}</p>}{loading ? <p>Loading...</p> : addresses.length === 0 ? <p>Chưa có địa chỉ.</p> : <div className="grid gap-4 md:grid-cols-2">{addresses.map(address => <div className="rounded-xl border bg-white p-4" key={address.id}><p className="font-semibold">{address.first_name} {address.last_name}</p><p>{address.address_1}{address.address_2 ? `, ${address.address_2}` : ''}</p><p>{[address.city, address.province, address.postal_code, address.country_code.toUpperCase()].filter(Boolean).join(', ')}</p><p>{address.phone || '—'}</p><div className="mt-3 flex gap-4"><button className="text-blue-700 underline" disabled={busy} onClick={() => { setEditing(address.id); setForm(Object.fromEntries(Object.keys(blank).map(key => [key, address[key as keyof Address] || ''])) as typeof blank); }}>Edit</button><button className="text-red-700 underline" disabled={busy} onClick={() => void remove(address.id)}>Delete</button></div></div>)}</div>}
    <form className="rounded-xl border bg-white p-5 space-y-4" onSubmit={submit}><h2 className="text-lg font-semibold">{editing ? 'Edit address' : 'Add address'}</h2><div className="grid gap-3 md:grid-cols-2">{fields.map(([key, label]) => <label key={key} className="text-sm">{label}<input className="mt-1 w-full rounded border p-2" value={form[key]} required={['first_name', 'last_name', 'address_1', 'city', 'country_code'].includes(key)} maxLength={key === 'country_code' ? 2 : 200} onChange={event => setForm(current => ({ ...current, [key]: key === 'country_code' ? event.target.value.toLowerCase() : event.target.value }))} /></label>)}</div><div className="flex gap-3"><button className="rounded bg-blue-600 px-4 py-2 text-white disabled:opacity-50" disabled={busy}>{busy ? 'Saving...' : 'Save'}</button>{editing && <button type="button" className="rounded border px-4 py-2" onClick={() => { setEditing(''); setForm(blank); }}>Cancel</button>}</div></form>
  </div>;
}
