import { fetchAdminSellerProfiles } from "./api";

describe("fetchAdminSellerProfiles", () => {
  const originalFetch = global.fetch;
  afterEach(() => {
    global.fetch = originalFetch;
  });

  it.each([
    { response: [], expected: { items: [], total: 0 } },
    {
      response: [{ id: "seller-1" }],
      expected: { items: [{ id: "seller-1" }], total: 1 },
    },
    {
      response: { items: [{ id: "seller-1" }], total: 12 },
      expected: { items: [{ id: "seller-1" }], total: 12 },
    },
  ])(
    "normalizes the list response: $response",
    async ({ response, expected }) => {
      global.fetch = jest
        .fn()
        .mockResolvedValue({ ok: true, json: async () => response });
      await expect(fetchAdminSellerProfiles("test-token")).resolves.toEqual(
        expected,
      );
      expect(global.fetch).toHaveBeenCalledWith(
        expect.stringContaining("/api/v1/admin/seller-profiles"),
        expect.objectContaining({
          headers: expect.objectContaining({
            Authorization: "Bearer test-token",
          }),
        }),
      );
    },
  );
});
