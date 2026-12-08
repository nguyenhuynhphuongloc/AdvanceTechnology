'use client';
import { useEffect, useState } from 'react';
import { commerceRequest } from '@/lib/commerce/client';
import { useSellerAuth } from '@/lib/seller/auth-context';
import { commerceMode } from '@/lib/commerce/config';

type Item = { id: string; code?: string; status?: string; rating?: number; customer_note?: string };
function List({ actor, kind, seller }: { actor: 'admin' | 'vendor'; kind: 'reviews' | 'promotions'; seller?: string | null }) {
  const [rows, setRows] = useState<Item[]>([]);
  const [count, setCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    setRows([]); setCount(0); setError('');
    if (!commerceMode || (actor === 'vendor' && !seller)) return;
    const controller = new AbortController();
    setLoading(true);
    commerceRequest<{ reviews?: Item[]; promotions?: Item[]; count: number }>(`data/${actor}-${kind}`, { signal: controller.signal }).then(data => { const items = data[kind]; if (!Array.isArray(items) || typeof data.count !== 'number') throw new Error('Commerce trả về dữ liệu không hợp lệ'); setRows(items); setCount(data.count); }).catch(err => { if (!controller.signal.aborted) setError(err.message); }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [actor, kind, seller]);
  if (!commerceMode) return <p>Trang này chỉ hỗ trợ chế độ Commerce.</p>;
  return <div><h1 className="mb-4 text-3xl font-bold">{kind === 'reviews' ? 'Reviews' : 'Promotions'}</h1><p className="mb-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">Chỉ xem dữ liệu Commerce; tạo, duyệt và phân trang đang được tích hợp.</p>{loading ? <p>Loading...</p> : error ? <p role="alert" className="text-red-700">{error}</p> : <><p className="mb-3 text-sm text-gray-600">Hiển thị {rows.length} / {count} kết quả.</p><div className="overflow-x-auto rounded-xl border bg-white"><table className="w-full text-left text-sm"><thead><tr className="border-b bg-gray-50"><th className="p-3">{kind === 'reviews' ? 'Rating' : 'Code'}</th><th className="p-3">Status</th><th className="p-3">{kind === 'reviews' ? 'Review' : 'ID'}</th></tr></thead><tbody>{rows.map(row => <tr className="border-b" key={row.id}><td className="p-3">{kind === 'reviews' ? row.rating ?? '—' : row.code || '—'}</td><td className="p-3">{row.status || '—'}</td><td className="p-3">{kind === 'reviews' ? row.customer_note || '—' : row.id}</td></tr>)}</tbody></table>{count === 0 && <p className="p-6 text-gray-600">Chưa có dữ liệu.</p>}</div></>}</div>;
}
export function SellerEngagement({ kind }: { kind: 'reviews' | 'promotions' }) {
  const { selectedSeller } = useSellerAuth();
  return <List actor="vendor" kind={kind} seller={selectedSeller} />;
}
export function AdminEngagement({ kind }: { kind: 'reviews' | 'promotions' }) {
  return <List actor="admin" kind={kind} />;
}
