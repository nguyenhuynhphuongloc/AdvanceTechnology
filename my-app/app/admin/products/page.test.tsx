import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import ProductsPage from "./page";
import { fetchAdminProducts } from "@/lib/admin/api";
jest.mock("@/components/admin/AdminSessionGate", () => ({
  useAdminToken: () => "test-token",
}));
jest.mock("@/lib/admin/api", () => ({ fetchAdminProducts: jest.fn() }));
jest.mock("@/components/admin/AdminProductsManager", () => ({
  __esModule: true,
  default: () => <p>Existing product editor</p>,
}));
jest.mock("@/components/admin/AdminModal", () => ({
  __esModule: true,
  default: ({
    open,
    children,
  }: {
    open: boolean;
    children: React.ReactNode;
  }) => (open ? <div role="dialog">{children}</div> : null),
}));
const response = {
  items: [
    {
      id: "product-1",
      name: "Test Product",
      sku: "SKU-1",
      slug: "test-product",
      basePrice: 1000,
      imageUrl: "",
      isActive: true,
    },
  ],
  total: 21,
  page: 1,
  limit: 20,
};
beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(fetchAdminProducts).mockResolvedValue(response);
});
it("loads the next page when more products exist", async () => {
  render(<ProductsPage />);
  await screen.findByText("Test Product");
  fireEvent.click(screen.getByRole("button", { name: "Next" }));
  await waitFor(() =>
    expect(fetchAdminProducts).toHaveBeenLastCalledWith(
      "test-token",
      expect.objectContaining({ page: 2 }),
    ),
  );
});
it("shows a failed request and lets the user retry", async () => {
  jest
    .mocked(fetchAdminProducts)
    .mockRejectedValueOnce(new Error("Catalog unavailable"));
  render(<ProductsPage />);
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Catalog unavailable",
  );
  fireEvent.click(screen.getByRole("button", { name: "Retry" }));
  expect(await screen.findByText("Test Product")).toBeInTheDocument();
});
it("opens the existing editor from Add Product", async () => {
  render(<ProductsPage />);
  await screen.findByText("Test Product");
  fireEvent.click(screen.getByRole("button", { name: "+ Add Product" }));
  expect(screen.getByRole("dialog")).toHaveTextContent(
    "Existing product editor",
  );
});
