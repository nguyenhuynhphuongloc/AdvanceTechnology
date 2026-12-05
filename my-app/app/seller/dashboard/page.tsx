"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useSellerAuth } from "@/lib/seller/auth-context";
import {
  fetchSellerOrders,
  type ShopOrderResponse,
} from "@/lib/seller/order-api";
import { fetchSellerProducts } from "@/lib/seller/product-api";
import {
  fetchSellerInventory,
  type InventoryItem,
} from "@/lib/seller/inventory-api";
import { fetchMyShop } from "@/lib/seller/shop-api";
import type { Shop } from "@/lib/seller/shop-api";
import SellerStatCard from "@/components/seller/SellerStatCard";
import SellerStatusBadge from "@/components/seller/SellerStatusBadge";
import {
  Card,
  CardHeader,
  CardContent,
  CardTitle,
  PackageIcon,
  CartIcon,
  TrendIcon,
  buttonClassName,
} from "@/components/marketplace/MarketplaceUI";

export default function SellerDashboardPage() {
  const { user } = useSellerAuth();
  const [shop, setShop] = useState<Shop | null>(null);
  const [stats, setStats] = useState({
    totalProducts: 0,
    totalOrders: 0,
    pendingOrders: 0,
    shippedOrders: 0,
    lowStockItems: 0,
    totalRevenue: 0,
  });
  const [recentOrders, setRecentOrders] = useState<ShopOrderResponse[]>([]);
  const [lowStock, setLowStock] = useState<InventoryItem[]>([]);
  const [loading, setLoading] = useState(true);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const [shopData, productsData, ordersData, inventoryData] =
        await Promise.allSettled([
          fetchMyShop(),
          fetchSellerProducts({ limit: 1 }),
          fetchSellerOrders({ limit: 100 }),
          fetchSellerInventory({ limit: 100, lowStockOnly: true }),
        ]);

      let totalProducts = 0;
      let totalOrders = 0;
      let pendingOrders = 0;
      let shippedOrders = 0;
      let lowStockItems = 0;
      let totalRevenue = 0;

      if (shopData.status === "fulfilled") setShop(shopData.value);

      if (productsData.status === "fulfilled") {
        totalProducts = productsData.value.total;
      }

      if (ordersData.status === "fulfilled") {
        setRecentOrders(ordersData.value.items.slice(0, 3));
        totalOrders = ordersData.value.total;
        pendingOrders = ordersData.value.items.filter(
          (o) => o.status === "pending" || o.status === "confirmed",
        ).length;
        shippedOrders = ordersData.value.items.filter(
          (o) => o.status === "shipped" || o.status === "delivered",
        ).length;
        totalRevenue = ordersData.value.items
          .filter((o) => o.status !== "cancelled")
          .reduce((acc, o) => acc + o.shopTotal, 0);
      }

      if (inventoryData.status === "fulfilled") {
        setLowStock(inventoryData.value.items.slice(0, 3));
        lowStockItems = inventoryData.value.items.filter(
          (i) => i.status === "low-stock" || i.status === "out-of-stock",
        ).length;
      }

      setStats({
        totalProducts,
        totalOrders,
        pendingOrders,
        shippedOrders,
        lowStockItems,
        totalRevenue,
      });
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user) loadDashboard();
  }, [user, loadDashboard]);

  const formatVND = (n: number) =>
    new Intl.NumberFormat("vi-VN").format(n) + " ₫";

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Dashboard</h1>
        <p className="mt-2 text-gray-600">
          Welcome back! Here&apos;s what&apos;s happening with your shop.
        </p>
        {shop && (
          <div className="flex items-center gap-2 mt-1.5">
            <span className="text-sm text-gray-500">{shop.name}</span>
            <SellerStatusBadge status={shop.status} size="sm" />
          </div>
        )}
      </div>

      {loading ? (
        <div
          role="status"
          aria-label="Loading dashboard"
          className="grid gap-6 sm:grid-cols-2 xl:grid-cols-4"
        >
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-28 animate-pulse rounded-xl border border-gray-200 bg-white"
            />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-4">
          <SellerStatCard
            label="Total Revenue"
            value={formatVND(stats.totalRevenue)}
            icon={<TrendIcon className="h-4 w-4" />}
          />
          <SellerStatCard
            label="Total Orders"
            value={stats.totalOrders}
            subtitle={stats.pendingOrders + " pending"}
            icon={<CartIcon className="h-4 w-4" />}
          />
          <SellerStatCard
            label="Products"
            value={stats.totalProducts}
            subtitle="Active products"
            icon={<PackageIcon className="h-4 w-4" />}
          />
          <SellerStatCard
            label="Low Stock"
            value={stats.lowStockItems}
            subtitle="Items need restock"
            accent="orange"
            icon={<PackageIcon className="h-4 w-4" />}
          />
        </div>
      )}
      <Card>
        <CardHeader>
          <CardTitle>Quick Actions</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-4">
          <Link href="/seller/products/new" className={buttonClassName()}>
            + Add Product
          </Link>
          <Link
            href="/seller/orders"
            className={buttonClassName({ variant: "outline" })}
          >
            View All Orders
          </Link>
          <Link
            href="/seller/inventory"
            className={buttonClassName({ variant: "outline" })}
          >
            Manage Inventory
          </Link>
          <Link
            href="/seller/shop"
            className={buttonClassName({ variant: "outline" })}
          >
            Edit Shop Profile
          </Link>
        </CardContent>
      </Card>
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
        <Card className="min-w-0">
          <CardHeader className="flex-row items-center justify-between gap-3">
            <CardTitle>Recent Orders</CardTitle>
            <Link
              href="/seller/orders"
              className={buttonClassName({ variant: "ghost", size: "sm" })}
            >
              View All
            </Link>
          </CardHeader>
          <CardContent>
            {recentOrders.length === 0 ? (
              <div className="py-8 text-center text-gray-500">
                <CartIcon className="mx-auto mb-2 h-12 w-12 opacity-50" />
                <p>No orders yet</p>
              </div>
            ) : (
              <div className="space-y-4">
                {recentOrders.map((order) => (
                  <Link
                    key={order.id}
                    href={"/seller/orders/" + order.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-gray-200 p-4 hover:bg-gray-50"
                  >
                    <div className="min-w-0">
                      <p className="font-medium">#{order.id.slice(0, 8)}</p>
                      <p className="mt-1 text-xs text-gray-500">
                        {new Date(order.createdAt).toLocaleDateString("vi-VN")}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-medium">
                        {formatVND(order.shopTotal)}
                      </p>
                      <SellerStatusBadge status={order.status} />
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
        <Card className="min-w-0">
          <CardHeader className="flex-row items-center justify-between gap-3">
            <CardTitle>Low Stock Alert</CardTitle>
            <Link
              href="/seller/inventory"
              className={buttonClassName({ variant: "ghost", size: "sm" })}
            >
              View All
            </Link>
          </CardHeader>
          <CardContent>
            {lowStock.length === 0 ? (
              <div className="py-8 text-center text-gray-500">
                <PackageIcon className="mx-auto mb-2 h-12 w-12 opacity-50" />
                <p>All products are well stocked</p>
              </div>
            ) : (
              <div className="space-y-4">
                {lowStock.map((item) => (
                  <Link
                    key={item.id}
                    href="/seller/inventory"
                    className="flex items-center gap-4 rounded-lg border border-orange-200 bg-orange-50 p-4"
                  >
                    <PackageIcon className="h-6 w-6 shrink-0 text-orange-500" />
                    <div className="min-w-0">
                      <p className="truncate font-medium">{item.sku}</p>
                      <p className="text-sm text-gray-600">
                        {item.availableStock} left
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
