'use client';
import { useEffect, useState } from 'react';
import AdminPageHeader from '@/components/admin/AdminPageHeader';
import { commerceRequest } from '@/lib/commerce/client';

type Product = { id: string; title: string; status: string };
type Change = { id: string; product_title?: string; seller_name?: string; status: string; type: string };
export default function AdminProductView({ changes = false }: { changes?: boolean }) {
  const [rows, setRows] = useState<(Product | Change)[]>([]);
  const [count, setCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    const load = changes
      ? commerceRequest<{ product_changes: Change[]; count: number }>('data/admin-product-changes', { signal: controller.signal }).then(data => { setRows(data.product_changes); setCount(data.count); })
      : commerceRequest<{ products: Product[]; count: number }>('data/admin-products', { signal: controller.signal }).then(data => { setRows(data.products); setCount(data.count); });
    load.catch(err => { if (!controller.signal.aborted) setError(err.message); }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [changes]);
  async function moderate(product: Product, action: 'confirm' | 'reject') {
    if (!window.confirm(`${action} ${product.title}?`)) return;
    const message = action === 'reject' ? window.prompt('Lý do từ chối (không bắt buộc):') : undefined;
    if (message === null) return;
    setBusy(product.id); setError('');
    try { const result = await commerceRequest<{ product: Product }>('admin/product', { method: 'POST', body: JSON.stringify({ productId: product.id, action, message }) }); setRows(previous => previous.map(row => row.id === result.product.id ? result.product : row)); }
    catch (err) { setError(err instanceof Error ? err.message : 'Không thể kiểm duyệt'); }
    finally { setBusy(''); }
  }
  return <div><AdminPageHeader title={changes ? 'Product Approvals' : 'Products'} subtitle="Catalog" description={changes ? 'Commerce product change inbox' : 'Commerce catalog'} /><p className="mb-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{changes ? 'Product change inbox chỉ đọc; duyệt thay đổi đang được tích hợp.' : 'Có thể duyệt hoặc từ chối product đang đề xuất; sửa và phân trang đang được tích hợp.'}</p>
    {loading ? <p>Loading...</p> : error ? <p role="alert" className="text-red-700">{error}</p> : <><p className="mb-3 text-sm text-gray-600">Hiển thị {rows.length} / {count} kết quả.</p><div className="overflow-x-auto rounded-xl border bg-white"><table className="w-full text-left text-sm"><thead><tr className="border-b bg-gray-50"><th className="p-3">Product</th><th className="p-3">Status</th><th className="p-3">{changes ? 'Seller' : 'ID'}</th></tr></thead><tbody>{rows.map(row => <tr key={row.id} className="border-b"><td className="p-3">{'title' in row ? row.title : row.product_title || '—'}</td><td className="p-3">{row.status}{'title' in row && row.status === 'proposed' && <><button disabled={!!busy} className="ml-2 text-blue-700 underline" onClick={() => void moderate(row, 'confirm')}>Approve</button><button disabled={!!busy} className="ml-2 text-red-700 underline" onClick={() => void moderate(row, 'reject')}>Reject</button></>}</td><td className="p-3">{'title' in row ? row.id : row.seller_name || '—'}</td></tr>)}</tbody></table>{count === 0 && <p className="p-6 text-gray-600">Chưa có dữ liệu.</p>}</div></>}
  </div>;
}
