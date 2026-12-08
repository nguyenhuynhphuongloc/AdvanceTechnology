"use client";
import { useCallback, useEffect, useState } from "react";
import { useAdminToken } from "@/components/admin/AdminSessionGate";
import { fetchAdminProducts } from "@/lib/admin/api";
import type { AdminProductCard } from "@/lib/admin/types";
import AdminProductsManager from "@/components/admin/AdminProductsManager";
import AdminModal from "@/components/admin/AdminModal";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import AdminLoadingState from "@/components/admin/AdminLoadingState";
import { AdminDataTable } from "@/components/ui/AdminDataTable";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Button, Input } from "@/components/marketplace/MarketplaceUI";
import { commerceMode } from "@/lib/commerce/config";
import AdminProductView from "@/components/commerce/AdminProductView";

export default function AdminProductsPage() {
  return commerceMode ? <AdminProductView /> : <LegacyAdminProductsPage />;
}

function LegacyAdminProductsPage() {
  const token = useAdminToken();
  const [items, setItems] = useState<AdminProductCard[]>([]);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<"all" | "active" | "inactive">("all");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editorOpen, setEditorOpen] = useState(false);
  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await fetchAdminProducts(token, {
        search,
        status,
        page,
        limit: 20,
      });
      setItems(data.items);
      setTotal(data.total);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load products.");
    } finally {
      setLoading(false);
    }
  }, [token, search, status, page]);
  useEffect(() => {
    void load();
  }, [load]);
  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Products"
        description="Manage marketplace products"
        actions={
          <Button onClick={() => setEditorOpen(true)}>+ Add Product</Button>
        }
      />
      <section className="admin-surface min-w-0 p-6">
        <div className="mb-6 flex flex-col gap-4 sm:flex-row">
          <Input
            aria-label="Search products"
            placeholder="Search products..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
          <select
            aria-label="Product status"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value as typeof status);
              setPage(1);
            }}
            className="h-9 rounded-md border border-admin-border bg-white px-3 text-sm"
          >
            <option value="all">All Status</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </div>
        {error ? (
          <p role="alert" className="text-sm text-red-600">
            {error}{" "}
            <button onClick={() => void load()} className="underline">
              Retry
            </button>
          </p>
        ) : loading ? (
          <AdminLoadingState />
        ) : (
          <AdminDataTable
            rows={items}
            getRowKey={(p) => p.id}
            emptyTitle="No products found"
            emptyDescription="Products will appear here when added to the catalog."
            columns={[
              {
                key: "name",
                header: "Product Name",
                render: (p) => (
                  <button
                    onClick={() => setEditorOpen(true)}
                    className="text-left font-medium hover:underline"
                  >
                    {p.name}
                  </button>
                ),
              },
              {
                key: "category",
                header: "Category",
                render: (p) => p.categoryName || "—",
              },
              {
                key: "sku",
                header: "SKU",
                render: (p) => (
                  <span className="font-mono text-xs">{p.sku}</span>
                ),
              },
              {
                key: "price",
                header: "Price",
                render: (p) =>
                  new Intl.NumberFormat("vi-VN", {
                    style: "currency",
                    currency: "VND",
                  }).format(p.basePrice),
              },
              {
                key: "status",
                header: "Status",
                render: (p) => (
                  <StatusBadge tone={p.isActive ? "success" : "neutral"}>
                    {p.isActive ? "Active" : "Inactive"}
                  </StatusBadge>
                ),
              },
            ]}
          />
        )}
        <div className="mt-4 flex items-center justify-between gap-4 text-sm text-admin-muted">
          <span>{total} products</span>
          <div className="flex gap-2">
            <Button
              variant="outline"
              disabled={page === 1 || loading}
              onClick={() => setPage((p) => p - 1)}
            >
              Previous
            </Button>
            <Button
              variant="outline"
              disabled={page * 20 >= total || loading}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      </section>
      <AdminModal
        open={editorOpen}
        onClose={() => {
          setEditorOpen(false);
          void load();
        }}
        title="Manage products"
        size="lg"
      >
        <AdminProductsManager />
      </AdminModal>
    </div>
  );
}
