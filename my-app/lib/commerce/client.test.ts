import { commerceRequest } from './client';

describe('commerceRequest', () => {
  beforeEach(() => { global.fetch = jest.fn(); });
  afterEach(() => jest.restoreAllMocks());

  it('uses the restricted same-origin route', async () => {
    const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue({ ok: true, json: async () => ({ products: [] }) } as Response);
    await expect(commerceRequest('data/store-products')).resolves.toEqual({ products: [] });
    expect(fetchMock).toHaveBeenCalledWith('/api/commerce/data/store-products', expect.objectContaining({ cache: 'no-store' }));
  });

  it('keeps 401 and 403 distinct', async () => {
    const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValueOnce({ ok: false, status: 401, json: async () => ({ message: 'Unauthorized' }) } as Response)
      .mockResolvedValueOnce({ ok: false, status: 403, json: async () => ({ message: 'Forbidden' }) } as Response);
    await expect(commerceRequest('auth/user')).rejects.toMatchObject({ status: 401 });
    await expect(commerceRequest('auth/user')).rejects.toMatchObject({ status: 403, message: 'Forbidden' });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
