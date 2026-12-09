'use client';
import { useEffect, useState } from 'react';
import { commerceRequest } from '@/lib/commerce/client';
import type { Attribute, DescriptiveSelection } from '@/lib/commerce/product-options';
import DescriptiveAttributes from './DescriptiveAttributes';

type LinkedValue = { id: string; name: string; attribute?: { id: string; type: string; is_variant_axis: boolean } };
export default function EditProductAttributes({ productId, categories, linked }: { productId: string; categories: { id: string }[]; linked: LinkedValue[] }) {
  const [attributes, setAttributes] = useState<Attribute[]>([]);
  const [values, setValues] = useState<DescriptiveSelection[]>([]);
  const [busy, setBusy] = useState('');
  const [message, setMessage] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      const definitions: Attribute[] = [];
      while (true) {
        const page = await commerceRequest<{ product_attributes: Attribute[]; count: number }>(`data/vendor-attributes?offset=${definitions.length}`, { signal: controller.signal });
        definitions.push(...page.product_attributes);
        if (!page.product_attributes.length || definitions.length >= page.count) break;
      }
      setAttributes(definitions.filter(item => item.is_active && !item.is_variant_axis && (!item.categories?.length || item.categories.some(category => categories.some(current => current.id === category.id)))));
      const mapped: DescriptiveSelection[] = [];
      for (const attribute of definitions.filter(item => !item.is_variant_axis)) {
        const current = linked.filter(value => value.attribute?.id === attribute.id);
        if (!current.length) continue;
        if (attribute.type === 'text' || attribute.type === 'unit') mapped.push({ id: attribute.id, value: current[0].name });
        else if (attribute.type === 'toggle') mapped.push({ id: attribute.id, value: current[0].name === 'true' });
        else mapped.push({ id: attribute.id, valueIds: current.map(value => value.id) });
      }
      setValues(mapped);
    }
    load().catch(error => { if (!controller.signal.aborted) setMessage(error.message); });
    return () => controller.abort();
  }, [productId, categories, linked]);
  async function save(selection: DescriptiveSelection) {
    setBusy(selection.id); setMessage('');
    try { const result = await commerceRequest<{ product_change: { status: string } }>('vendor/product-attributes', { method: 'POST', body: JSON.stringify({ productId, selection }) }); setMessage(result.product_change.status === 'confirmed' ? 'Đã cập nhật thuộc tính.' : 'Đã gửi thay đổi thuộc tính để duyệt.'); }
    catch (error) { setMessage(error instanceof Error ? error.message : 'Không thể cập nhật thuộc tính'); }
    finally { setBusy(''); }
  }
  return <div className="max-w-2xl space-y-3 rounded-xl border bg-white p-6"><DescriptiveAttributes attributes={attributes} values={values} onChange={(id, value) => setValues(current => [...current.filter(item => item.id !== id), ...(value ? [value] : [])])} />{attributes.length ? values.map(value => <button key={value.id} type="button" disabled={!!busy} className="mr-2 rounded border px-3 py-2 text-sm disabled:opacity-50" onClick={() => void save(value)}>Lưu {attributes.find(item => item.id === value.id)?.name}</button>) : <p className="text-sm text-gray-600">Không có thuộc tính mô tả phù hợp.</p>}{message && <p role="status">{message}</p>}</div>;
}
