import { render, waitFor } from "@testing-library/react";
import SellerLayout from "./layout";
import { useSellerAuth } from "@/lib/seller/auth-context";
const push = jest.fn();
jest.mock("next/navigation", () => ({
  usePathname: () => "/seller/products",
  useRouter: () => ({ push }),
}));
jest.mock("@/lib/seller/auth-context", () => ({
  useSellerAuth: jest.fn(),
  SellerAuthProvider: ({ children }: { children: React.ReactNode }) => children,
}));
jest.mock("@/lib/seller/shop-api", () => ({
  fetchMyShop: jest.fn().mockResolvedValue(null),
}));

beforeEach(() => {
  push.mockClear();
});
it("waits for stored session before redirecting a deep link", () => {
  jest
    .mocked(useSellerAuth)
    .mockReturnValue({ isLoading: true, user: null, token: null, memberships: [], selectedSeller: null } as unknown as ReturnType<
      typeof useSellerAuth
    >);
  render(
    <SellerLayout>
      <h1>Products</h1>
    </SellerLayout>,
  );
  expect(push).not.toHaveBeenCalled();
});
it("redirects to login once an absent session is confirmed", async () => {
  jest
    .mocked(useSellerAuth)
    .mockReturnValue({
      isLoading: false,
      user: null,
      token: null,
      memberships: [],
      selectedSeller: null,
    } as unknown as ReturnType<typeof useSellerAuth>);
  render(
    <SellerLayout>
      <h1>Products</h1>
    </SellerLayout>,
  );
  await waitFor(() => expect(push).toHaveBeenCalledWith("/seller/login"));
});
it("preserves the requested page for a signed-in seller", async () => {
  jest
    .mocked(useSellerAuth)
    .mockReturnValue({
      isLoading: false,
      user: { id: "seller-1", email: "seller@example.test", role: "seller" },
      token: "test-token",
      logout: jest.fn(),
      memberships: [{ seller_id: "seller-1", seller: { id: "seller-1", name: "Test shop", status: "open" } }],
      selectedSeller: "seller-1",
      authError: "",
    } as unknown as ReturnType<typeof useSellerAuth>);
  const view = render(
    <SellerLayout>
      <h1>Products</h1>
    </SellerLayout>,
  );
  await waitFor(() =>
    expect(view.getByRole("heading", { name: "Products" })).toBeInTheDocument(),
  );
  expect(push).not.toHaveBeenCalled();
});
