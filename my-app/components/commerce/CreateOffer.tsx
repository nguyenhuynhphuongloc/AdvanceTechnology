'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import SellerPageHeader from '@/components/seller/SellerPageHeader';
import { commerceRequest } from '@/lib/commerce/client';
import { useSellerAuth } from '@/lib/seller/auth-context';

type Product = { id: string; title: string; status: string; variants?: { id: string; title: string }[] };
type Option = { id: string; name: string };
type Region = { id: string; name: string; currency_code: string };
export default function CreateOffer() {
  const { selectedSeller } = useSellerAuth();
  const [products, setProducts] = useState<Product[]>([]);
  const [productOffset, setProductOffset] = useState(0);
  const [productCount, setProductCount] = useState(0);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [profiles, setProfiles] = useState<Option[]>([]);
  const [locations, setLocations] = useState<Option[]>([]);
  const [regions, setRegions] = useState<Region[]>([]);
  const [productId, setProductId] = useState(''); const [variantId, setVariantId] = useState('');
  const [profileId, setProfileId] = useState(''); const [locationId, setLocationId] = useState('');
  const [sku, setSku] = useState(''); const [currency, setCurrency] = useState(''); const [amount, setAmount] = useState(''); const [quantity, setQuantity] = useState('0');
  const [loading, setLoading] = useState(true); const [busy, setBusy] = useState(false); const [error, setError] = useState(''); const [created, setCreated] = useState(false);
  useEffect(() => { setProductOffset(0); setProductId(''); setVariantId(''); setSelectedProduct(null); }, [selectedSeller]);
  useEffect(() => {
    if (!selectedSeller) return;
    const controller = new AbortController(), options = { signal: controller.signal };
    Promise.all([commerceRequest<{ shipping_profiles: Option[] }>('data/vendor-profiles', options), commerceRequest<{ stock_locations: Option[] }>('data/vendor-locations', options), commerceRequest<{ regions: Region[] }>('data/vendor-regions', options)]).then(([s, l, r]) => { const supported = r.regions.filter(region => ['vnd', 'eur', 'usd'].includes(region.currency_code)); setProfiles(s.shipping_profiles); setLocations(l.stock_locations); setRegions(supported); setCurrency(supported[0]?.currency_code || ''); }).catch(err => { if (!controller.signal.aborted) setError(err.message); }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [selectedSeller]);
  useEffect(() => {
    if (!selectedSeller) return;
    const controller = new AbortController();
    commerceRequest<{ products: Product[]; count: number }>(`data/vendor-products?offset=${productOffset}`, { signal: controller.signal }).then(data => { setProducts(data.products.filter(product => product.status === 'published' && product.variants?.length)); setProductCount(data.count); }).catch(err => { if (!controller.signal.aborted) setError(err.message); });
    return () => controller.abort();
  }, [selectedSeller, productOffset]);
  async function submit(event: React.FormEvent) {
    event.preventDefault(); setError(''); setBusy(true);
    try { await commerceRequest('vendor/offer', { method: 'POST', body: JSON.stringify({ productId, variantId, profileId, locationId, sku: sku.trim(), currency, amount, quantity: Number(quantity) }) }); setCreated(true); }
    catch (err) { setError(err instanceof Error ? err.message : 'Không thể tạo offer'); }
    finally { setBusy(false); }
  }
  const current = selectedProduct;
  const input = 'mt-1 w-full rounded border p-2 font-normal';
  return <div><SellerPageHeader title="Create Offer" subtitle="List an approved product variant" /><p className="mb-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">Offer dùng giá và tồn của seller tại kho được chọn. Shipping và region phải được cấu hình phù hợp; chưa hỗ trợ chỉnh sửa offer tại đây.</p>{loading ? <p>Loading...</p> : created ? <div className="rounded-xl border bg-white p-6"><p role="status">Đã tạo seller offer.</p><Link href="/seller/products" className="mt-3 inline-block text-blue-700 underline">Back to Products</Link></div> : <form onSubmit={submit} className="max-w-2xl space-y-4 rounded-xl border bg-white p-6">
    <label className="block text-sm font-semibold">Product<select className={input} value={productId} required onChange={event => { setProductId(event.target.value); setSelectedProduct(products.find(product => product.id === event.target.value) || null); setVariantId(''); }}><option value="">Chọn product đã duyệt</option>{selectedProduct && !products.some(product => product.id === selectedProduct.id) && <option value={selectedProduct.id}>{selectedProduct.title}</option>}{products.map(product => <option key={product.id} value={product.id}>{product.title}</option>)}</select></label><div className="flex gap-2"><button type="button" className="rounded border px-3 py-2 disabled:opacity-50" disabled={productOffset === 0} onClick={() => setProductOffset(Math.max(0, productOffset - 20))}>Previous products</button><button type="button" className="rounded border px-3 py-2 disabled:opacity-50" disabled={productOffset + 20 >= productCount} onClick={() => setProductOffset(productOffset + 20)}>Next products</button><span className="self-center text-sm">{productOffset + 1}–{Math.min(productOffset + 20, productCount)} / {productCount}</span></div>
    <label className="block text-sm font-semibold">Variant<select className={input} value={variantId} required onChange={event => setVariantId(event.target.value)}><option value="">Chọn variant</option>{current?.variants?.map(variant => <option key={variant.id} value={variant.id}>{variant.title}</option>)}</select></label>
    <label className="block text-sm font-semibold">Shipping profile<select className={input} value={profileId} required onChange={event => setProfileId(event.target.value)}><option value="">Chọn shipping profile</option>{profiles.map(profile => <option key={profile.id} value={profile.id}>{profile.name}</option>)}</select></label>
    <label className="block text-sm font-semibold">Stock location<select className={input} value={locationId} required onChange={event => setLocationId(event.target.value)}><option value="">Chọn kho</option>{locations.map(location => <option key={location.id} value={location.id}>{location.name}</option>)}</select></label>
    <label className="block text-sm font-semibold">Seller SKU<input className={input} value={sku} required maxLength={80} pattern="[A-Za-z0-9_-]+" onChange={event => setSku(event.target.value)} /></label>
    {!regions.length && <p className="text-amber-800">Chưa có region được gán với currency được hỗ trợ (VND, EUR, USD). Liên hệ Admin để cấu hình trước khi tạo offer.</p>}
    <div className="grid gap-3 md:grid-cols-3"><label className="text-sm font-semibold">Currency<select className={input} value={currency} required onChange={event => setCurrency(event.target.value)}><option value="">Chọn currency</option>{[...new Set(regions.map(region => region.currency_code))].map(code => <option key={code} value={code}>{code.toUpperCase()}</option>)}</select></label><label className="text-sm font-semibold">Price<input className={input} type="number" min={currency === 'vnd' ? '1' : '0.01'} step={currency === 'vnd' ? '1' : '0.01'} value={amount} required onChange={event => setAmount(event.target.value)} /></label><label className="text-sm font-semibold">Stock<input className={input} type="number" min="0" max="1000000" step="1" value={quantity} required onChange={event => setQuantity(event.target.value)} /></label></div>
    {error && <p role="alert" className="text-red-700">{error}</p>}<button disabled={busy || !regions.length} className="rounded bg-blue-600 px-4 py-2 text-white disabled:opacity-50">{busy ? 'Creating...' : 'Create offer'}</button>
  </form>}</div>;
}
