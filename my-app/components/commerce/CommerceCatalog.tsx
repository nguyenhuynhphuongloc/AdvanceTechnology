'use client';
import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Button, Card, CardContent, Input } from '@/components/marketplace/MarketplaceUI';
import { commerceRequest } from '@/lib/commerce/client';
import { formatCommercePrice, type CommerceRegion, type StoreOffer } from '@/lib/commerce/catalog';
import { addOfferToCart } from '@/lib/commerce/cart';

export default function CommerceCatalog({ sellerId }: { sellerId?: string } = {}) {
  const [regions, setRegions] = useState<CommerceRegion[]>([]);
  const [region, setRegion] = useState('');
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  const [order, setOrder] = useState('-created_at');
  const [offset, setOffset] = useState(0);
  const [offers, setOffers] = useState<StoreOffer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyOffer, setBusyOffer] = useState('');
  const [message, setMessage] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    commerceRequest<{ regions: CommerceRegion[] }>('data/store-regions', { signal: controller.signal }).then(data => { setRegions(data.regions); setRegion(data.regions[0]?.id || ''); if (!data.regions.length) setLoading(false); }).catch(err => { if (!controller.signal.aborted) { setError(err.message); setLoading(false); } });
    return () => controller.abort();
  }, []);
  useEffect(() => {
    if (!region) return;
    const controller = new AbortController();
    setLoading(true); setError(''); setOffers([]);
    const params = new URLSearchParams({ region_id: region, q: search, offset: String(offset), order });
    if (sellerId) params.set('seller_id', sellerId);
    commerceRequest<{ offers: StoreOffer[] }>(`data/store-offers?${params}`, { signal: controller.signal }).then(data => setOffers(data.offers)).catch(err => { if (!controller.signal.aborted) setError(err.message); }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [region, search, offset, order, sellerId]);
  async function addOffer(offerId: string) {
    setBusyOffer(offerId); setMessage('');
    try {
      await addOfferToCart(offerId, region);
      setMessage('Đã thêm offer vào giỏ hàng.');
    } catch (err) { setMessage(err instanceof Error ? err.message : 'Không thể thêm vào giỏ hàng'); }
    finally { setBusyOffer(''); }
  }
  return <div className="container mx-auto px-4 py-8"><h1 className="mb-6 text-3xl font-bold">Products</h1>
    <p className="mb-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">Giá tính theo khu vực đã chọn; checkout chỉ hỗ trợ provider thử nghiệm local.</p>
    <div className="mb-6 flex flex-wrap gap-3"><form className="flex flex-1 gap-2" onSubmit={event => { event.preventDefault(); setOffset(0); setSearch(query.trim()); }}><Input aria-label="Search offers" value={query} onChange={event => setQuery(event.target.value)} placeholder="Search products..." maxLength={120} /><Button type="submit">Search</Button></form>
      <label className="text-sm">Region <select className="ml-2 rounded border p-2" value={region} onChange={event => { setRegion(event.target.value); setOffset(0); }}>{regions.map(item => <option value={item.id} key={item.id}>{item.name} ({item.currency_code.toUpperCase()})</option>)}</select></label><label className="text-sm">Sắp xếp <select className="ml-2 rounded border p-2" value={order} onChange={event => { setOrder(event.target.value); setOffset(0); }}><option value="-created_at">Mới nhất</option><option value="created_at">Cũ nhất</option></select></label></div>
    {message && <p role="status" className="mb-4 rounded bg-blue-50 p-3">{message}</p>}
    {loading ? <p>Loading...</p> : error ? <p role="alert" className="text-red-700">{error}</p> : !regions.length ? <p>Chưa cấu hình region cho cửa hàng.</p> : !offers.length ? <p>Không có offer phù hợp.</p> : <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">{offers.map(offer => <Card key={offer.id} className="overflow-hidden"><div className="relative aspect-square bg-gray-100">{offer.product?.thumbnail && <Image src={offer.product.thumbnail} alt={offer.product.title || 'Product'} fill unoptimized sizes="(min-width: 1024px) 25vw, 50vw" className="object-cover" />}</div><CardContent className="space-y-1 p-4"><h2 className="font-semibold">{offer.product?.handle ? <Link className="hover:underline" href={`/marketplace/products/${encodeURIComponent(offer.product.handle)}`}>{offer.product.title || 'Sản phẩm'}</Link> : offer.product?.title || 'Sản phẩm'}</h2><p className="text-sm text-gray-600">{offer.product_variant?.title || '—'} · {offer.seller?.name || '—'}</p><p className="font-bold text-blue-700">{formatCommercePrice(offer.calculated_price?.calculated_amount, offer.calculated_price?.currency_code)}</p>{typeof offer.calculated_price?.is_calculated_price_tax_inclusive === 'boolean' && <p className="text-xs text-gray-500">{offer.calculated_price.is_calculated_price_tax_inclusive ? 'Đã gồm thuế' : 'Chưa gồm thuế'}</p>}<p className="text-sm text-gray-600">{offer.in_stock === true ? 'Còn hàng' : offer.in_stock === false ? 'Hết hàng' : 'Chưa xác định tồn kho'}</p><Button disabled={!!busyOffer || offer.in_stock !== true || !offer.calculated_price} onClick={() => void addOffer(offer.id)}>{busyOffer === offer.id ? 'Adding...' : 'Add to cart'}</Button></CardContent></Card>)}</div>}
    <div className="mt-6 flex gap-2"><Button variant="outline" disabled={loading || offset === 0} onClick={() => setOffset(Math.max(0, offset - 20))}>Previous</Button><Button variant="outline" disabled={loading || offers.length < 20} onClick={() => setOffset(offset + 20)}>Next</Button></div>
  </div>;
}
