'use client';
import { useEffect, useState } from 'react';
import SellerPageHeader from '@/components/seller/SellerPageHeader';
import { useSellerAuth } from '@/lib/seller/auth-context';
import { commerceRequest } from '@/lib/commerce/client';
import Link from 'next/link';

type Product = { id: string; title: string; status: string };
type Offer = { id: string; product_id: string; sku?: string; variant_id: string };
type Inventory = { id: string; sku?: string; title?: string; location_levels?: { id: string; location_id: string; stocked_quantity: number; reserved_quantity: number }[] };
type Result<T> = { count: number } & T;

export default function SellerCommerceView({ kind }: { kind: 'products' | 'inventory' }) {
  const { selectedSeller } = useSellerAuth();
  const [products, setProducts] = useState<Product[]>([]);
  const [productOffset, setProductOffset] = useState(0);
  const [productCount, setProductCount] = useState(0);
  const [offers, setOffers] = useState<Offer[]>([]);
  const [inventory, setInventory] = useState<Inventory[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [busy, setBusy] = useState(false);
  const [offset, setOffset] = useState(0);
  useEffect(() => { setOffset(0); }, [kind, selectedSeller]);
  useEffect(() => { setProductOffset(0); }, [kind, selectedSeller]);
  useEffect(() => {
    if (!selectedSeller || kind !== 'products') return;
    const controller = new AbortController();
    commerceRequest<Result<{ products: Product[] }>>(`data/vendor-products?offset=${productOffset}`, { signal: controller.signal }).then(data => { setProducts(data.products); setProductCount(data.count); }).catch(err => { if (!controller.signal.aborted) setError(err.message); });
    return () => controller.abort();
  }, [kind, selectedSeller, productOffset]);
  useEffect(() => {
    setOffers([]); setInventory([]); setTotal(0); setError('');
    if (!selectedSeller) return;
    const controller = new AbortController();
    setLoading(true);
    const options = { signal: controller.signal };
    const load = kind === 'products'
      ? commerceRequest<Result<{ offers: Offer[] }>>(`data/vendor-offers?offset=${offset}`, options).then(offerData => { setOffers(offerData.offers); setTotal(offerData.count); })
      : commerceRequest<Result<{ inventory_items: Inventory[] }>>(`data/vendor-inventory?offset=${offset}`, options).then(data => { setInventory(data.inventory_items); setTotal(data.count); });
    load.catch(err => { if (!controller.signal.aborted) setError(err.message); }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [kind, selectedSeller, offset]);
  async function adjust(item: Inventory, level: NonNullable<Inventory['location_levels']>[number]) {
    const value = window.prompt(`Số lượng thực tế cho ${item.sku || item.id} tại kho ${level.location_id}:`, String(level.stocked_quantity));
    if (value === null) return;
    const quantity = Number(value);
    if (!/^\d+$/.test(value.trim()) || !Number.isSafeInteger(quantity) || quantity < level.reserved_quantity || quantity > 1000000) { setActionError('Số lượng phải là số nguyên, không nhỏ hơn số đã giữ và không quá 1.000.000.'); return; }
    setBusy(true); setActionError('');
    try {
      const result = await commerceRequest<{ inventory_item: Inventory }>('vendor/inventory', { method: 'POST', body: JSON.stringify({ itemId: item.id, locationId: level.location_id, quantity }) });
      setInventory(previous => previous.map(entry => entry.id === result.inventory_item.id ? result.inventory_item : entry));
    } catch (err) { setActionError(err instanceof Error ? err.message : 'Không thể cập nhật tồn kho'); }
    finally { setBusy(false); }
  }
  async function editSku(offer: Offer) {
    const sku = window.prompt('SKU mới cho offer:', offer.sku || '');
    if (sku === null) return;
    if (!/^[a-zA-Z0-9_-]{1,80}$/.test(sku.trim())) { setActionError('SKU chỉ gồm chữ, số, dấu gạch nối hoặc gạch dưới.'); return; }
    setBusy(true); setActionError('');
    try {
      const result = await commerceRequest<{ offer: Offer }>('vendor/offer', { method: 'POST', body: JSON.stringify({ action: 'update-sku', offerId: offer.id, sku: sku.trim() }) });
      setOffers(previous => previous.map(item => item.id === result.offer.id ? result.offer : item));
    } catch (err) { setActionError(err instanceof Error ? err.message : 'Không thể cập nhật SKU'); }
    finally { setBusy(false); }
  }
  return <div><SellerPageHeader title={kind === 'products' ? 'Products' : 'Inventory'} subtitle={kind === 'products' ? 'Seller offers' : 'Seller inventory'} action={kind === 'products' ? <Link href="/seller/products/new" className="rounded bg-blue-600 px-4 py-2 text-white">+ Add Product</Link> : undefined} />
    <p className="mb-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{kind === 'inventory' ? 'Có thể cập nhật tồn thực tế tại các kho đã có; tạo kho đang được tích hợp.' : 'Có thể tạo đề xuất sản phẩm, tạo offer và sửa SKU. Chỉnh sửa giá offer đang được tích hợp.'}</p>
    {actionError && <p role="alert" className="mb-3 text-red-700">{actionError}</p>}
    {kind === 'products' && <Link href="/seller/offers/new" className="mb-4 inline-block text-blue-700 underline">Create offer for an approved variant</Link>}
    {!selectedSeller ? <p>Vui lòng chọn seller.</p> : loading ? <p>Loading...</p> : error ? <p role="alert" className="text-red-700">{error}</p> : <>
      {kind === 'products' && <div className="mb-4 rounded-xl border bg-white p-4"><h2 className="mb-2 font-semibold">Sản phẩm</h2>{products.map(product => <p key={product.id} className="text-sm">{product.title} — {product.status} <Link className="text-blue-700 underline" href={`/seller/products/edit/${product.id}`}>Edit</Link></p>)}{!products.length && <p className="text-sm text-gray-600">Không có sản phẩm trên trang này.</p>}<div className="mt-3 flex gap-2"><button type="button" className="rounded border px-3 py-2 disabled:opacity-50" disabled={productOffset === 0} onClick={() => setProductOffset(Math.max(0, productOffset - 20))}>Previous products</button><button type="button" className="rounded border px-3 py-2 disabled:opacity-50" disabled={productOffset + 20 >= productCount} onClick={() => setProductOffset(productOffset + 20)}>Next products</button></div></div>}
      <p className="mb-3 text-sm text-gray-600">Hiển thị {kind === 'products' ? offers.length : inventory.length} kết quả từ vị trí {offset + 1}; tổng {total}.</p>
      <div className="overflow-x-auto rounded-xl border bg-white"><table className="w-full text-left text-sm"><thead><tr className="border-b bg-gray-50"><th className="p-3">{kind === 'products' ? 'Product' : 'Item'}</th><th className="p-3">SKU</th><th className="p-3">ID</th></tr></thead><tbody>
        {kind === 'products' ? offers.map(offer => <tr key={offer.id} className="border-b"><td className="p-3"><Link className="text-blue-700 underline" href={`/seller/products/edit/${offer.product_id}`}>{products.find(product => product.id === offer.product_id)?.title || offer.product_id}</Link></td><td className="p-3">{offer.sku || '—'} <button type="button" className="ml-2 text-blue-700 underline" disabled={busy} onClick={() => void editSku(offer)}>Edit</button></td><td className="p-3">{offer.id}</td></tr>) : inventory.map(item => <tr key={item.id} className="border-b"><td className="p-3">{item.title || '—'}</td><td className="p-3">{item.sku || '—'}</td><td className="p-3">{item.location_levels?.length ? item.location_levels.map(level => <div className="mb-2" key={level.id}><span>{level.location_id}: {level.stocked_quantity} (đã giữ {level.reserved_quantity})</span><button type="button" className="ml-2 text-blue-700 underline" disabled={busy} onClick={() => void adjust(item, level)}>Update</button></div>) : 'Chưa có tồn theo kho'}</td></tr>)}
      </tbody></table>{total === 0 && <p className="p-6 text-gray-600">Chưa có dữ liệu.</p>}</div><div className="mt-4 flex gap-2"><button className="rounded border px-3 py-2 disabled:opacity-50" disabled={loading || offset === 0} onClick={() => setOffset(Math.max(0, offset - 20))}>Previous</button><button className="rounded border px-3 py-2 disabled:opacity-50" disabled={loading || offset + (kind === 'products' ? offers.length : inventory.length) >= total} onClick={() => setOffset(offset + 20)}>Next</button></div>
    </>}
  </div>;
}
