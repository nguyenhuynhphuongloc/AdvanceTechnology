'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import SellerPageHeader from '@/components/seller/SellerPageHeader';
import { commerceRequest } from '@/lib/commerce/client';
import { variantPlan, type Attribute, type Selection, type DescriptiveSelection } from '@/lib/commerce/product-options';
import ImageGalleryEditor from './ImageGalleryEditor';
import DescriptiveAttributes from './DescriptiveAttributes';

export default function CreateProduct() {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [variantTitle, setVariantTitle] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [images, setImages] = useState<string[]>([]);
  const [thumbnail, setThumbnail] = useState('');
  const [attributes, setAttributes] = useState<Attribute[]>([]);
  const [categories, setCategories] = useState<{ id: string; name: string; is_active: boolean }[]>([]);
  const [categoryId, setCategoryId] = useState('');
  const [selections, setSelections] = useState<Selection[]>([]);
  const [descriptive, setDescriptive] = useState<DescriptiveSelection[]>([]);
  const [definitionsLoading, setDefinitionsLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<{ id: string; status: string } | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    async function all<T>(resource: string, field: string): Promise<T[]> {
      const items: T[] = [];
      while (true) {
        const page = await commerceRequest<{ count: number } & Record<string, unknown>>(`data/${resource}?offset=${items.length}`, { signal: controller.signal });
        const entries = page[field] as T[];
        items.push(...entries);
        if (!entries.length || items.length >= page.count) return items;
      }
    }
    Promise.all([all<Attribute>('vendor-attributes', 'product_attributes'), all<{ id: string; name: string; is_active: boolean }>('vendor-categories', 'product_categories')]).then(([a, c]) => { setAttributes(a); setCategories(c); }).catch(err => { if (!controller.signal.aborted) setError(err.message); }).finally(() => { if (!controller.signal.aborted) setDefinitionsLoading(false); });
    return () => controller.abort();
  }, []);
  let preview: string[] = [];
  let optionError = '';
  try { preview = variantPlan(attributes, selections, categoryId).variants.map(item => item.title); } catch (err) { optionError = err instanceof Error ? err.message : 'Thuộc tính không hợp lệ'; }
  async function submit(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setError('');
    try { const urls = imageUrl.trim() ? [...images, imageUrl.trim()] : images; const data = await commerceRequest<{ product: { id: string; status: string } }>('vendor/product', { method: 'POST', body: JSON.stringify({ title, description, categoryId: categoryId || undefined, selections, descriptive, variantTitle: variantTitle.trim() || undefined, images: urls, thumbnail: thumbnail || urls[0] }) }); setResult(data.product); }
    catch (err) { setError(err instanceof Error ? err.message : 'Không thể tạo sản phẩm'); }
    finally { setBusy(false); }
  }
  const available = attributes.filter(a => a.is_active && a.is_variant_axis && a.type === 'multi_select' && (!a.categories?.length || a.categories.some(c => c.id === categoryId)));
  const descriptions = attributes.filter(a => a.is_active && !a.is_variant_axis && ['text', 'unit', 'single_select', 'toggle', 'multi_select'].includes(a.type) && (!a.categories?.length || a.categories.some(c => c.id === categoryId)));
  function setDescriptionValue(id: string, value: DescriptiveSelection | null) { setDescriptive(current => [...current.filter(item => item.id !== id), ...(value ? [value] : [])]); }
  const input = 'mt-1 w-full rounded border p-2 font-normal';
  return <div><SellerPageHeader title="Add Product" subtitle="Create a product proposal" /><p className="mb-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">Chọn thuộc tính do hệ thống cung cấp để tạo biến thể; giá và tồn được cấu hình sau trong offer.</p>{result ? <div className="rounded-xl border bg-white p-6"><p role="status">Đã tạo đề xuất {result.id}, trạng thái {result.status}.</p><Link className="mt-3 inline-block text-blue-700 underline" href="/seller/products">Back to Products</Link></div> : <form onSubmit={submit} className="max-w-2xl space-y-4 rounded-xl border bg-white p-6"><label className="block text-sm font-semibold">Product name<input value={title} onChange={event => setTitle(event.target.value)} maxLength={200} required className={input} /></label><label className="block text-sm font-semibold">Description<textarea value={description} onChange={event => setDescription(event.target.value)} maxLength={2000} className={input} /></label><label className="block text-sm font-semibold">Category<select value={categoryId} className={input} onChange={event => { const next = event.target.value; const compatible = (id: string) => { const attribute = attributes.find(item => item.id === id); return !!attribute && (!attribute.categories?.length || attribute.categories.some(category => category.id === next)); }; const axes = selections.filter(item => compatible(item.id)); const details = descriptive.filter(item => compatible(item.id)); if ((axes.length !== selections.length || details.length !== descriptive.length) && !window.confirm("Changing category removes incompatible attribute selections. Continue?")) return; setCategoryId(next); setSelections(axes); setDescriptive(details); }}><option value="">Không chọn</option>{categories.filter(c => c.is_active).map(category => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label>
  <DescriptiveAttributes attributes={descriptions} values={descriptive} onChange={setDescriptionValue} /><fieldset><legend className="font-semibold">Thuộc tính biến thể</legend>{definitionsLoading && <p>Đang tải thuộc tính...</p>}{available.map(attribute => { const selection = selections.find(item => item.id === attribute.id); return <div key={attribute.id} className="mt-3 rounded border p-3"><label className="font-semibold"><input type="checkbox" checked={!!selection} onChange={event => setSelections(current => event.target.checked ? [...current, { id: attribute.id, valueIds: [] }] : current.filter(item => item.id !== attribute.id))} /> {attribute.name}</label>{selection && <div className="mt-2 flex flex-wrap gap-3">{attribute.values.filter(value => value.is_active).map(value => <label key={value.id} className="text-sm"><input type="checkbox" checked={selection.valueIds.includes(value.id)} onChange={event => setSelections(current => current.map(item => item.id !== attribute.id ? item : { ...item, valueIds: event.target.checked ? [...item.valueIds, value.id] : item.valueIds.filter(id => id !== value.id) }))} /> {value.name}</label>)}</div>}</div>; })}</fieldset>
  {selections.length ? <div><p className="font-semibold">Xem trước {preview.length} biến thể</p>{optionError ? <p role="alert" className="text-red-700">{optionError}</p> : <ul className="list-disc pl-5 text-sm">{preview.map(item => <li key={item}>{item}</li>)}</ul>}</div> : <label className="block text-sm font-semibold">Tên biến thể mặc định (tùy chọn)<input value={variantTitle} onChange={event => setVariantTitle(event.target.value)} maxLength={100} placeholder="Ví dụ: Tiêu chuẩn" className={input} /></label>}<ImageGalleryEditor images={images} thumbnail={thumbnail} onChange={(urls, main) => { setImages(urls); setThumbnail(main); }} /><label className="block text-sm font-semibold">Đường dẫn ảnh bổ sung (tùy chọn)<input type="url" value={imageUrl} onChange={event => setImageUrl(event.target.value)} maxLength={2048} placeholder="https://..." className={input} /></label>{error && <p role="alert" className="text-red-700">{error}</p>}<button disabled={busy || definitionsLoading || !!optionError} className="rounded bg-blue-600 px-4 py-2 text-white disabled:opacity-50">{busy ? 'Submitting...' : 'Submit proposal'}</button></form>}</div>;
}
