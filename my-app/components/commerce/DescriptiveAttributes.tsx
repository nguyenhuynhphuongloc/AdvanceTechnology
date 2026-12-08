'use client';
import type { Attribute, DescriptiveSelection } from '@/lib/commerce/product-options';

export default function DescriptiveAttributes({ attributes, values, onChange }: { attributes: Attribute[]; values: DescriptiveSelection[]; onChange: (id: string, value: DescriptiveSelection | null) => void }) {
  if (!attributes.length) return null;
  const input = 'mt-1 w-full rounded border p-2 font-normal';
  return <fieldset className="space-y-3"><legend className="font-semibold">Product attributes</legend>{attributes.map(attribute => {
    const selected = values.find(item => item.id === attribute.id);
    return <label key={attribute.id} className="block text-sm font-semibold">{attribute.name}{attribute.is_required ? ' *' : ''}
      {attribute.type === 'text' || attribute.type === 'unit' ? <input className={input} required={attribute.is_required} maxLength={500} value={typeof selected?.value === 'string' ? selected.value : ''} onChange={event => onChange(attribute.id, event.target.value ? { id: attribute.id, value: event.target.value } : null)} /> : attribute.type === 'toggle' ? <select className={input} required={attribute.is_required} value={typeof selected?.value === 'boolean' ? String(selected.value) : ''} onChange={event => onChange(attribute.id, event.target.value ? { id: attribute.id, value: event.target.value === 'true' } : null)}><option value="">Select</option><option value="true">Yes</option><option value="false">No</option></select> : <select className={input} required={attribute.is_required} multiple={attribute.type === 'multi_select'} value={attribute.type === 'multi_select' ? selected?.valueIds || [] : selected?.valueIds?.[0] || ''} onChange={event => { const ids = Array.from(event.target.selectedOptions).map(option => option.value).filter(Boolean); onChange(attribute.id, ids.length ? { id: attribute.id, valueIds: ids } : null); }}>{attribute.type === 'single_select' && <option value="">Select</option>}{attribute.values.filter(value => value.is_active).map(value => <option key={value.id} value={value.id}>{value.name}</option>)}</select>}
    </label>;
  })}</fieldset>;
}
