import { formatCommercePrice } from './catalog';

test('formats real major-unit amounts without assuming VND or inventing prices', () => {
  expect(formatCommercePrice(84, 'eur')).toBe(new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'EUR' }).format(84));
  expect(formatCommercePrice(84000, 'vnd')).toBe(new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(84000));
  expect(formatCommercePrice(undefined, 'eur')).toBe('Giá chưa có');
  expect(formatCommercePrice(NaN, 'eur')).toBe('Giá chưa có');
  expect(formatCommercePrice(10, 'bad-currency')).toBe('Giá chưa có');
});
