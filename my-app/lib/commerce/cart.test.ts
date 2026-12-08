import { addOfferToCart } from './cart';
import { commerceRequest } from './client';

jest.mock('./client', () => ({ commerceRequest: jest.fn() }));
const request = jest.mocked(commerceRequest);
beforeEach(() => request.mockReset());

test('creates a cart when needed and adds the selected offer and quantity', async () => {
  request.mockResolvedValueOnce({ cart: null }).mockResolvedValueOnce({}).mockResolvedValueOnce({ cart: {} });
  await addOfferToCart('offer_test', 'reg_test', 2);
  expect(request).toHaveBeenNthCalledWith(2, 'customer/cart', expect.objectContaining({ body: JSON.stringify({ action: 'create', regionId: 'reg_test' }) }));
  expect(request).toHaveBeenNthCalledWith(3, 'customer/cart', expect.objectContaining({ body: JSON.stringify({ action: 'add', offerId: 'offer_test', quantity: 2 }) }));
});

test('does not replace a cart from another region', async () => {
  request.mockResolvedValueOnce({ cart: { region_id: 'reg_other' } });
  await expect(addOfferToCart('offer_test', 'reg_test')).rejects.toThrow('region khác');
  expect(request).toHaveBeenCalledTimes(1);
});
