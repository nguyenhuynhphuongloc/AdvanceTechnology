import { descriptivePlan, variantPlan, type Attribute } from './product-options';

const attribute = (id: string, name: string, values: string[]): Attribute => ({ id, name, type: 'multi_select', is_active: true, is_variant_axis: true, values: values.map(value => ({ id: `${id}-${value}`, name: value, is_active: true })) });
const attrs = [attribute('color', 'Color', ['White', 'Black']), attribute('size', 'Size', ['S', 'M', 'L'])];

test('generates each selected combination exactly once', () => {
  const result = variantPlan(attrs, [{ id: 'color', valueIds: ['color-White', 'color-Black'] }, { id: 'size', valueIds: ['size-S', 'size-M', 'size-L'] }]);
  expect(result.variants.map(variant => variant.title)).toEqual(['White / S', 'White / M', 'White / L', 'Black / S', 'Black / M', 'Black / L']);
});

test('maps descriptive attributes to the upstream value contract', () => {
  const text = { ...attribute('material', 'Material', []), type: 'text', is_variant_axis: false };
  const select = { ...attribute('origin', 'Origin', ['Local', 'Imported']), type: 'single_select', is_variant_axis: false };
  expect(descriptivePlan([text, select], [{ id: 'material', value: 'Cotton' }, { id: 'origin', valueIds: ['origin-Local'] }])).toEqual([{ id: 'material', value: 'Cotton' }, { id: 'origin', value_ids: ['origin-Local'] }]);
  expect(() => descriptivePlan([select], [{ id: 'origin', valueIds: ['origin-Local', 'origin-Imported'] }])).toThrow();
});

test('rejects duplicates, empty axes, and excessive combinations', () => {
  expect(() => variantPlan(attrs, [{ id: 'color', valueIds: ['color-White', 'color-White'] }])).toThrow();
  expect(() => variantPlan(attrs, [{ id: 'color', valueIds: [] }])).toThrow();
  const large = attribute('large', 'Large', Array.from({ length: 101 }, (_, i) => String(i)));
  expect(() => variantPlan([large], [{ id: 'large', valueIds: large.values.map(value => value.id) }])).toThrow('100');
});
