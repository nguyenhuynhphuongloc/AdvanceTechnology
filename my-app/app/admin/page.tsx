import Link from "next/link";
import { cookies } from "next/headers";
import {
  fetchAdminOrders,
  fetchAdminUsers,
  fetchAdminShops,
  fetchAdminModerationProducts,
  fetchAdminSellerProfiles,
  fetchAdminProducts,
  fetchAdminInventory,
} from "@/lib/admin/api";
import { ADMIN_SESSION_COOKIE } from "@/lib/admin/constants";
import { StatusBadge } from "@/components/ui/StatusBadge";
import AdminStatCard from "@/components/admin/AdminStatCard";
import {
  TrendIcon,
  CartIcon,
  PackageIcon,
  UserIcon,
} from "@/components/marketplace/MarketplaceUI";

const formatPrice = (value: number) =>
  new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(
    value,
  );

function orderTone(status: string) {
  if (status === "completed" || status === "delivered")
    return "success" as const;
  if (status === "failed" || status === "cancelled") return "danger" as const;
  if (status === "awaiting_payment") return "warning" as const;
  return "accent" as const;
}

function shopStatusTone(status: string) {
  if (status === "approved" || status === "active") return "success" as const;
  if (status === "rejected" || status === "suspended") return "danger" as const;
  if (status === "pending") return "warning" as const;
  return "accent" as const;
}

export default async function AdminDashboardPage() {
  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_SESSION_COOKIE)?.value || "";

  const [
    ordersRes,
    usersRes,
    shopsRes,
    pendingShopsRes,
    pendingProductsRes,
    sellerProfilesRes,
    productsRes,
    inventoryRes,
  ] = await Promise.all([
    fetchAdminOrders(token).catch(() => ({ items: [], total: 0 })),
    fetchAdminUsers(token).catch(() => ({ items: [], total: 0 })),
    fetchAdminShops(token).catch(() => ({ items: [], total: 0 })),
    fetchAdminShops(token, { status: "pending" }).catch(() => ({
      items: [],
      total: 0,
    })),
    fetchAdminModerationProducts(token, {
      approvalStatus: "pending",
      limit: 5,
    }).catch(() => ({ items: [], total: 0 })),
    fetchAdminSellerProfiles(token).catch(() => ({ items: [], total: 0 })),
    fetchAdminProducts(token, { limit: 1 }).catch(() => ({
      items: [],
      total: 0,
    })),
    fetchAdminInventory(token).catch(() => ({ items: [], total: 0 })),
  ]);

  const platformRevenue = ordersRes.items
    .filter((order) =>
      ["delivered", "paid", "processing", "shipped"].includes(order.status),
    )
    .reduce((sum, order) => sum + Number(order.totalAmount || 0), 0);
  const activeOrders = ordersRes.items.filter(
    (order) => !["delivered", "cancelled", "refunded"].includes(order.status),
  ).length;
  const recentOrders = ordersRes.items.slice(0, 5);
  const pendingShops = pendingShopsRes.items.slice(0, 5);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-admin-text">Dashboard</h1>
          <p className="mt-1 text-sm text-admin-muted">
            Overview of your marketplace
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/admin/shop-approvals"
            className="rounded-lg bg-admin-accent px-4 py-2 text-sm font-semibold text-white hover:opacity-90 transition-opacity"
          >
            Shop Approvals
          </Link>
          <Link
            href="/admin/product-approvals"
            className="rounded-lg border border-admin-border bg-white px-4 py-2 text-sm font-semibold text-admin-text hover:bg-gray-50 transition-colors"
          >
            Product Approvals
          </Link>
        </div>
      </div>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Link href="/admin/orders">
          <AdminStatCard
            label="Total Revenue"
            value={formatPrice(platformRevenue)}
            icon={<TrendIcon className="h-4 w-4" />}
          />
        </Link>
        <Link href="/admin/orders">
          <AdminStatCard
            label="Total Orders"
            value={ordersRes.total}
            icon={<CartIcon className="h-4 w-4" />}
          />
        </Link>
        <Link href="/admin/products">
          <AdminStatCard
            label="Total Products"
            value={productsRes.total}
            icon={<PackageIcon className="h-4 w-4" />}
          />
        </Link>
        <Link href="/admin/users">
          <AdminStatCard
            label="Total Users"
            value={usersRes.total}
            icon={<UserIcon className="h-4 w-4" />}
          />
        </Link>
      </section>
      <section className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-admin-muted">
        <Link href="/admin/seller-profiles">
          {sellerProfilesRes.total} sellers
        </Link>
        <Link href="/admin/stores">{shopsRes.total} stores</Link>
        <Link href="/admin/orders">{activeOrders} active orders</Link>
        <Link href="/admin/shop-approvals">
          {pendingShopsRes.total} pending shops
        </Link>
      </section>
      <section className="grid gap-6 xl:grid-cols-2">
        <div className="admin-surface min-w-0 p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-bold text-admin-text">
              Recent orders
            </h2>
            <Link
              href="/admin/orders"
              className="text-sm font-semibold text-admin-accent hover:opacity-80 transition-opacity"
            >
              View all →
            </Link>
          </div>
          <div className="space-y-4">
            {recentOrders.length === 0 ? (
              <p className="py-8 text-center text-sm text-admin-muted">
                No orders yet
              </p>
            ) : (
              recentOrders.map((order) => (
                <Link
                  key={order.id}
                  href={"/admin/orders/" + order.id}
                  className="flex items-center justify-between gap-4 rounded-md hover:bg-admin-surface-muted"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium">
                      {order.orderNumber || "#" + order.id.slice(0, 8)}
                    </p>
                    <p className="text-sm text-admin-muted">
                      {order.shippingAddressSnapshot?.fullName || order.buyerId}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="font-medium">
                      {formatPrice(order.totalAmount)}
                    </p>
                    <StatusBadge tone={orderTone(order.status)}>
                      {order.status}
                    </StatusBadge>
                  </div>
                </Link>
              ))
            )}
          </div>
        </div>

        <div className="admin-surface min-w-0 p-6">
          <div className="mb-4 flex items-center justify-between gap-4">
            <h2 className="font-semibold">Low Stock Alert</h2>
            <Link href="/admin/inventory" className="text-sm hover:underline">
              Manage
            </Link>
          </div>
          <div className="space-y-4">
            {inventoryRes.items
              .filter((item) => item.status !== "in-stock")
              .slice(0, 5)
              .map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-4"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium">
                      {item.sku || item.variantId}
                    </p>
                    <p className="text-sm text-admin-muted">
                      {item.reservedStock} reserved
                    </p>
                  </div>
                  <p
                    className={
                      item.availableStock === 0
                        ? "text-red-600"
                        : "text-orange-600"
                    }
                  >
                    {item.availableStock} units
                  </p>
                </div>
              ))}
            {inventoryRes.items.every((item) => item.status === "in-stock") && (
              <p className="py-8 text-center text-sm text-admin-muted">
                No low stock alerts
              </p>
            )}
          </div>
        </div>
        <div className="admin-surface min-w-0 p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-bold text-admin-text">
              Pending shop approvals
            </h2>
            <Link
              href="/admin/shop-approvals"
              className="text-sm font-semibold text-admin-accent hover:opacity-80 transition-opacity"
            >
              Review →
            </Link>
          </div>
          <div className="space-y-3">
            {pendingShops.length === 0 ? (
              <p className="rounded-xl border border-dashed border-admin-border px-4 py-8 text-center text-sm text-admin-muted">
                No pending shop approvals.
              </p>
            ) : (
              pendingShops.map((shop) => (
                <div
                  key={shop.id}
                  className="rounded-xl border border-admin-border bg-admin-surface-muted p-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-admin-text">
                        {shop.shopName}
                      </p>
                      <p className="font-mono text-xs text-admin-muted">
                        {shop.slug}
                      </p>
                    </div>
                    <StatusBadge tone={shopStatusTone(shop.status)}>
                      {shop.status}
                    </StatusBadge>
                  </div>
                </div>
              ))
            )}
            {pendingProductsRes.items.length > 0 && (
              <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3">
                <p className="text-xs font-semibold text-amber-700">
                  {pendingProductsRes.total || pendingProductsRes.items.length}{" "}
                  product
                  {(pendingProductsRes.total ||
                    pendingProductsRes.items.length) !== 1
                    ? "s"
                    : ""}{" "}
                  awaiting approval
                </p>
                <Link
                  href="/admin/product-approvals"
                  className="mt-1 block text-xs font-semibold text-amber-600 hover:underline"
                >
                  Review product approvals →
                </Link>
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
