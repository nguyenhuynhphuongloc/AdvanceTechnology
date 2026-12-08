'use client';
import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Button, Card, CardContent } from '@/components/marketplace/MarketplaceUI';
import { commerceRequest } from '@/lib/commerce/client';
import { addOfferToCart } from '@/lib/commerce/cart';
import { formatCommercePrice, type CommerceRegion, type StoreOffer } from '@/lib/commerce/catalog';

type Product = { id: string; title: string; description?: string | null; thumbnail?: string | null; images?: { id: string; url: string }[] };
export default function CommerceProductDetail({ params }: { params: Promise<{ slug: string }> }) {
  const [slug, setSlug] = useState('');
  const [regions, setRegions] = useState<CommerceRegion[]>([]);
  const [region, setRegion] = useState('');
  const [product, setProduct] = useState<Product | null>(null);
  const [offers, setOffers] = useState<StoreOffer[]>([]);
  const [selected, setSelected] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [offset, setOffset] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  useEffect(() => { params.then(value => setSlug(value.slug)); }, [params]);
  useEffect(() => {
    const controller = new AbortController();
    commerceRequest<{ regions: CommerceRegion[] }>('data/store-regions', { signal: controller.signal }).then(data => { setRegions(data.regions); setRegion(data.regions[0]?.id || ''); if (!data.regions.length) { setError('Chưa cấu hình region cho cửa hàng'); setLoading(false); } }).catch(err => { if (!controller.signal.aborted) { setError(err.message); setLoading(false); } });
    return () => controller.abort();
  }, []);
  useEffect(() => {
    if (!slug || !region) return;
    const controller = new AbortController();
    setLoading(true); setError(''); setSelected('');
    const query = new URLSearchParams({ handle: slug, region_id: region, offset: String(offset) });
    commerceRequest<{ product: Product; offers: StoreOffer[] }>(`data/store-product?${query}`, { signal: controller.signal }).then(data => { setProduct(data.product); setImageUrl(data.product.thumbnail || data.product.images?.[0]?.url || ''); setOffers(data.offers); }).catch(err => { if (!controller.signal.aborted) setError(err.message); }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [slug, region, offset]);
  async function add() {
    setBusy(true); setMessage('');
    try { await addOfferToCart(selected, region, quantity); setMessage('Đã thêm offer vào giỏ hàng.'); }
    catch (err) { setMessage(err instanceof Error ? err.message : 'Không thể thêm vào giỏ hàng'); }
    finally { setBusy(false); }
  }
  return <div className="container mx-auto px-4 py-8"><Link href="/marketplace/products" className="text-sm text-blue-600 hover:underline">← Back to Products</Link>
    {loading ? <p className="mt-6">Loading...</p> : error ? <p role="alert" className="mt-6 text-red-700">{error}</p> : product && <div className="mt-6 grid gap-8 lg:grid-cols-2"><div><div className="relative aspect-square overflow-hidden rounded-xl bg-gray-100">{imageUrl && <Image src={imageUrl} alt={product.title} fill unoptimized sizes="(min-width: 1024px) 50vw, 100vw" className="object-cover" onError={() => setImageUrl('')} />}</div>{!!product.images?.length && <div className="mt-3 flex flex-wrap gap-2">{product.images.map((item, index) => <button key={item.id} type="button" aria-label={`Xem ảnh ${index + 1}`} aria-pressed={imageUrl === item.url} onClick={() => setImageUrl(item.url)} className="relative h-16 w-16 overflow-hidden rounded border aria-pressed:border-blue-600"><Image src={item.url} alt="" fill unoptimized sizes="64px" className="object-cover" /></button>)}</div>}</div><div className="space-y-5"><h1 className="text-3xl font-bold">{product.title}</h1>{product.description && <p className="text-gray-600">{product.description}</p>}
      <label className="block text-sm">Region <select className="ml-2 rounded border p-2" value={region} onChange={event => { setRegion(event.target.value); setOffset(0); }}>{regions.map(item => <option key={item.id} value={item.id}>{item.name} ({item.currency_code.toUpperCase()})</option>)}</select></label>
      <h2 className="text-lg font-semibold">Seller offers</h2>{offers.length === 0 ? <p>Không có offer phù hợp.</p> : <div className="space-y-3">{offers.map(offer => <Card key={offer.id}><CardContent className="p-4"><label className="flex items-start gap-3"><input type="radio" name="offer" value={offer.id} checked={selected === offer.id} disabled={offer.in_stock !== true || !offer.calculated_price} onChange={() => setSelected(offer.id)} /><span><strong>{offer.seller?.name || 'Seller'}</strong> · {offer.product_variant?.title || '—'}<br /><span className="font-semibold text-blue-700">{formatCommercePrice(offer.calculated_price?.calculated_amount, offer.calculated_price?.currency_code)}</span><br /><span className="text-sm text-gray-600">{offer.in_stock === true ? 'Còn hàng' : offer.in_stock === false ? 'Hết hàng' : 'Chưa xác định tồn kho'}</span></span></label></CardContent></Card>)}</div>}
      <div className="flex gap-2"><Button variant="outline" disabled={offset === 0 || loading} onClick={() => setOffset(Math.max(0, offset - 20))}>Previous</Button><Button variant="outline" disabled={offers.length < 20 || loading} onClick={() => setOffset(offset + 20)}>Next</Button></div>
      <label className="block text-sm">Quantity <input type="number" min={1} max={100} className="ml-2 w-20 rounded border p-2" value={quantity} onChange={event => setQuantity(Number(event.target.value))} /></label><Button disabled={!selected || busy || !Number.isSafeInteger(quantity) || quantity < 1 || quantity > 100} onClick={() => void add()}>{busy ? 'Adding...' : 'Add to cart'}</Button>{message && <p role="status">{message}</p>}
    </div></div>}
  </div>;
}
