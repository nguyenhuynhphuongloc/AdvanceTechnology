import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import InventoryPage from "./page";
import { fetchAdminInventory, updateInventoryQuantity } from "@/lib/admin/api";
jest.mock("@/components/admin/AdminSessionGate", () => ({
  useAdminToken: () => "test-token",
}));
jest.mock("@/lib/admin/api", () => ({
  fetchAdminInventory: jest.fn(),
  updateInventoryQuantity: jest.fn(),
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
const item = {
  id: "stock-1",
  sku: "SKU-1",
  productId: "product-1",
  variantId: "variant-1",
  stock: 10,
  reservedStock: 3,
  availableStock: 7,
  status: "in-stock" as const,
  updatedAt: "2026-01-01",
};
beforeEach(() => {
  jest.clearAllMocks();
  jest
    .mocked(fetchAdminInventory)
    .mockResolvedValue({ items: [item], total: 1 });
  jest.mocked(updateInventoryQuantity).mockResolvedValue(item);
});
it("filters inventory by SKU", async () => {
  render(<InventoryPage />);
  await screen.findByText("SKU-1");
  fireEvent.change(screen.getByLabelText("Search inventory"), {
    target: { value: "other" },
  });
  expect(screen.getByText("No inventory found")).toBeInTheDocument();
});
it("rejects stock below reserved units before sending a request", async () => {
  render(<InventoryPage />);
  fireEvent.click(await screen.findByRole("button", { name: "Edit" }));
  fireEvent.change(screen.getByLabelText("Stock"), { target: { value: "2" } });
  fireEvent.submit(
    screen.getByRole("button", { name: "Save stock" }).closest("form")!,
  );
  expect(screen.getByRole("alert")).toHaveTextContent(
    "at least equal to reserved stock",
  );
  expect(updateInventoryQuantity).not.toHaveBeenCalled();
});
it("saves valid stock through the existing API and refreshes", async () => {
  render(<InventoryPage />);
  fireEvent.click(await screen.findByRole("button", { name: "Edit" }));
  fireEvent.change(screen.getByLabelText("Stock"), { target: { value: "12" } });
  fireEvent.submit(
    screen.getByRole("button", { name: "Save stock" }).closest("form")!,
  );
  await waitFor(() =>
    expect(updateInventoryQuantity).toHaveBeenCalledWith(
      "test-token",
      "stock-1",
      12,
    ),
  );
  await waitFor(() =>
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
  );
  expect(fetchAdminInventory).toHaveBeenCalledTimes(2);
});
