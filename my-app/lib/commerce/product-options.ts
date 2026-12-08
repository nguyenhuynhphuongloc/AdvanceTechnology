export type Attribute = { id: string; name: string; type: string; is_active: boolean; is_variant_axis: boolean; is_required?: boolean; categories?: { id: string }[]; values: { id: string; name: string; is_active: boolean }[] };
export type Selection = { id: string; valueIds: string[] };
export type DescriptiveSelection = { id: string; value?: string | boolean; valueIds?: string[] };

export function descriptivePlan(attributes: Attribute[], selections: DescriptiveSelection[], categoryId?: string) {
  if (new Set(selections.map(item => item.id)).size !== selections.length) throw new Error('Thuộc tính mô tả bị trùng.');
  return selections.map(selection => {
    const attr = attributes.find(item => item.id === selection.id && item.is_active && !item.is_variant_axis);
    if (!attr || (attr.categories?.length && !attr.categories.some(category => category.id === categoryId))) throw new Error('Thuộc tính mô tả không phù hợp với danh mục.');
    if (attr.type === 'text' || attr.type === 'unit') {
      if (typeof selection.value !== 'string' || !selection.value.trim() || selection.value.length > 500) throw new Error(`Giá trị ${attr.name} không hợp lệ.`);
      return { id: attr.id, value: selection.value.trim() };
    }
    if (attr.type === 'toggle') {
      if (typeof selection.value !== 'boolean' || !attr.values.some(value => value.is_active && value.name === String(selection.value))) throw new Error(`Giá trị ${attr.name} không hợp lệ.`);
      return { id: attr.id, value: selection.value };
    }
    if (attr.type === 'single_select' || attr.type === 'multi_select') {
      const ids = selection.valueIds || [];
      if (!ids.length || (attr.type === 'single_select' && ids.length !== 1) || new Set(ids).size !== ids.length || ids.some(id => !attr.values.some(value => value.id === id && value.is_active))) throw new Error(`Giá trị ${attr.name} không hợp lệ.`);
      return { id: attr.id, value_ids: ids };
    }
    throw new Error(`Loại ${attr.name} chưa được hỗ trợ.`);
  });
}

export function variantPlan(attributes: Attribute[], selections: Selection[], categoryId?: string) {
  if (selections.length > 4 || new Set(selections.map(item => item.id)).size !== selections.length) throw new Error('Tối đa 4 thuộc tính khác nhau.');
  let variants: { title: string; options: Record<string, string> }[] = [{ title: '', options: {} }];
  const chosen = selections.map(selection => {
    const attribute = attributes.find(item => item.id === selection.id && item.is_active && item.type === 'multi_select' && item.is_variant_axis);
    if (!attribute || (attribute.categories?.length && !attribute.categories.some(category => category.id === categoryId))) throw new Error('Thuộc tính không phù hợp với danh mục.');
    if (!selection.valueIds.length || new Set(selection.valueIds).size !== selection.valueIds.length) throw new Error('Giá trị thuộc tính phải khác nhau và không được để trống.');
    const values = selection.valueIds.map(id => attribute.values.find(value => value.id === id && value.is_active));
    if (values.some(value => !value) || new Set(values.map(value => value!.name.trim().toLowerCase())).size !== values.length) throw new Error('Giá trị thuộc tính không hợp lệ hoặc bị trùng.');
    if (variants.length * values.length > 100) throw new Error('Tối đa 100 biến thể.');
    variants = variants.flatMap(variant => values.map(value => ({ title: [variant.title, value!.name].filter(Boolean).join(' / '), options: { ...variant.options, [attribute.name]: value!.name } })));
    return { id: attribute.id, value_ids: selection.valueIds };
  });
  if (new Set(selections.map(selection => attributes.find(item => item.id === selection.id)!.name.trim().toLowerCase())).size !== selections.length) throw new Error('Tên thuộc tính bị trùng.');
  return { attributes: chosen, variants: selections.length ? variants : [] };
}
