'use client';
import { use, useEffect, useState } from 'react';
import Link from 'next/link';
import SellerPageHeader from '@/components/seller/SellerPageHeader';
import { commerceRequest } from '@/lib/commerce/client';
import ImageGalleryEditor from './ImageGalleryEditor';
import EditProductAttributes from './EditProductAttributes';

type Product = { id: string; title: string; description?: string | null; status: string; thumbnail?: string | null; images?: { id: string; url: string }[]; variants?: { id: string; title: string }[]; categories?: { id: string }[]; product_attribute_values?: { id: string; name: string; attribute?: { id: string; type: string; is_variant_axis: boolean } }[] };
const noCategories: { id: string }[] = [];
const noLinkedValues: NonNullable<Product['product_attribute_values']> = [];
export default function EditProduct({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [images, setImages] = useState<string[]>([]);
  const [thumbnail, setThumbnail] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    commerceRequest<{ product: Product }>(`data/vendor-product?id=${encodeURIComponent(id)}`, { signal: controller.signal }).then(data => { setProduct(data.product); setImages(data.product.images?.map(image => image.url) || []); setThumbnail(data.product.thumbnail || ''); }).catch(err => { if (!controller.signal.aborted) setMessage(err.message); }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [id]);
  async function submit(event: React.FormEvent) {
    event.preventDefault(); if (!product) return;
    setBusy(true); setMessage('');
    try { const changed = JSON.stringify(images) !== JSON.stringify(product.images?.map(image => image.url) || []) || thumbnail !== (product.thumbnail || ''); const result = await commerceRequest<{ product_change: { status: string } }>('vendor/product-change', { method: 'POST', body: JSON.stringify({ productId: product.id, title: product.title, description: product.description || '', ...(changed ? { images, thumbnail } : {}) }) }); setMessage(result.product_change.status === 'confirmed' ? 'Đã cập nhật sản phẩm theo workflow Mercur.' : 'Đã gửi yêu cầu thay đổi để quản trị viên xem xét.'); }
    catch (err) { setMessage(err instanceof Error ? err.message : 'Không thể gửi thay đổi'); }
    finally { setBusy(false); }
  }
  async function editVariant(variant: { id: string; title: string }) {
    if (!product) return;
    const title = window.prompt('Tên biến thể mới:', variant.title);
    if (title === null) return;
    if (!title.trim() || title.length > 200) { setMessage('Tên biến thể không hợp lệ.'); return; }
    setBusy(true); setMessage('');
    try {
      const result = await commerceRequest<{ product_change: { status: string } }>('vendor/product-change', { method: 'POST', body: JSON.stringify({ productId: product.id, variantId: variant.id, title }) });
      if (result.product_change.status === 'confirmed') setProduct({ ...product, variants: product.variants?.map(item => item.id === variant.id ? { ...item, title: title.trim() } : item) });
      setMessage(result.product_change.status === 'confirmed' ? 'Đã cập nhật biến thể.' : 'Đã gửi thay đổi biến thể để xem xét.');
    } catch (err) { setMessage(err instanceof Error ? err.message : 'Không thể sửa biến thể'); }
    finally { setBusy(false); }
  }
  const input = 'mt-1 w-full rounded border p-2 font-normal';
  return <div><SellerPageHeader title="Edit Product" subtitle="Request product changes" /><p className="mb-4 rounded bg-amber-50 p-3 text-sm">Mercur áp dụng thay đổi sản phẩm chưa công khai trực tiếp; sản phẩm đã công khai cần qua workflow duyệt. Có thể sửa tên biến thể; xóa hoặc thay tổ hợp chưa được hỗ trợ.</p>{loading ? <p>Loading...</p> : product && <form onSubmit={submit} className="max-w-2xl space-y-4 rounded-xl border bg-white p-6"><p>Status: {product.status}</p><label className="block text-sm font-semibold">Product name<input className={input} required maxLength={200} value={product.title} onChange={event => setProduct({ ...product, title: event.target.value })} /></label><label className="block text-sm font-semibold">Description<textarea className={input} maxLength={2000} value={product.description || ''} onChange={event => setProduct({ ...product, description: event.target.value })} /></label><ImageGalleryEditor images={images} thumbnail={thumbnail} onChange={(urls, main) => { setImages(urls); setThumbnail(main); }} /><div><p className="font-semibold">Variants</p>{product.variants?.length ? <ul className="list-disc pl-5">{product.variants.map(variant => <li key={variant.id}>{variant.title} <span className="text-xs text-gray-500">{variant.id}</span> <button type="button" disabled={busy} className="text-blue-700 underline" onClick={() => void editVariant(variant)}>Edit name</button></li>)}</ul> : <p>Chưa có biến thể.</p>}</div><button disabled={busy} className="rounded bg-blue-600 px-4 py-2 text-white disabled:opacity-50">{busy ? 'Submitting...' : 'Submit change'}</button> <Link href="/seller/products" className="ml-3 text-blue-700 underline">Back</Link></form>}{product && <div className="mt-4"><EditProductAttributes productId={product.id} categories={product.categories || noCategories} linked={product.product_attribute_values || noLinkedValues} /></div>}{message && <p role="status" className="mt-4">{message}</p>}</div>;
}
