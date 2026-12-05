"use client";
import { useCallback, useEffect, useState } from "react";
import { useAdminToken } from "@/components/admin/AdminSessionGate";
import { fetchAdminInventory, updateInventoryQuantity } from "@/lib/admin/api";
import type { InventoryRecord } from "@/lib/admin/types";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import AdminLoadingState from "@/components/admin/AdminLoadingState";
import AdminModal from "@/components/admin/AdminModal";
import { AdminDataTable } from "@/components/ui/AdminDataTable";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Button, Input, Label } from "@/components/marketplace/MarketplaceUI";

export default function InventoryPage() {
  const token = useAdminToken();
  const [items, setItems] = useState<InventoryRecord[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<InventoryRecord | null>(null);
  const [stock, setStock] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await fetchAdminInventory(token);
      setItems(data.items);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load inventory.");
    } finally {
      setLoading(false);
    }
  }, [token]);
  useEffect(() => {
    void load();
  }, [load]);
  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    const quantity = Number(stock);
    if (
      stock.trim() === "" ||
      !Number.isSafeInteger(quantity) ||
      quantity < editing.reservedStock
    ) {
      setSaveError(
        "Stock must be a whole number at least equal to reserved stock.",
      );
      return;
    }
    setSaving(true);
    setSaveError("");
    try {
      await updateInventoryQuantity(token, editing.id, quantity);
      setEditing(null);
      await load();
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : "Could not save stock.");
    } finally {
      setSaving(false);
    }
  }
  const query = search.trim().toLowerCase();
  const filtered = items.filter((i) =>
    [i.sku, i.productId, i.variantId].some((v) =>
      v?.toLowerCase().includes(query),
    ),
  );
  return (
    <div className="space-y-6">
      <AdminPageHeader title="Inventory" description="Manage stock levels" />
      <section className="admin-surface min-w-0 p-6">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <h2 className="font-semibold">Stock Management</h2>
          <Input
            className="sm:max-w-xs"
            aria-label="Search inventory"
            placeholder="Search inventory..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        {error ? (
          <p role="alert" className="text-sm text-red-600">
            {error}{" "}
            <button className="underline" onClick={() => void load()}>
              Retry
            </button>
          </p>
        ) : loading ? (
          <AdminLoadingState />
        ) : (
          <AdminDataTable
            rows={filtered}
            getRowKey={(i) => i.id}
            emptyTitle="No inventory found"
            columns={[
              {
                key: "sku",
                header: "SKU",
                render: (i) => (
                  <span className="font-mono text-xs">{i.sku || "—"}</span>
                ),
              },
              {
                key: "product",
                header: "Product",
                render: (i) => i.productId || "—",
              },
              { key: "variant", header: "Variant", render: (i) => i.variantId },
              {
                key: "available",
                header: "Available",
                render: (i) => i.availableStock,
              },
              {
                key: "reserved",
                header: "Reserved",
                render: (i) => i.reservedStock,
              },
              {
                key: "status",
                header: "Status",
                render: (i) => (
                  <StatusBadge
                    tone={
                      i.status === "in-stock"
                        ? "success"
                        : i.status === "low-stock"
                          ? "warning"
                          : "danger"
                    }
                  >
                    {i.status}
                  </StatusBadge>
                ),
              },
              {
                key: "actions",
                header: "Actions",
                render: (i) => (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setEditing(i);
                      setStock(String(i.stock));
                      setSaveError("");
                    }}
                  >
                    Edit
                  </Button>
                ),
              },
            ]}
          />
        )}
      </section>
      <AdminModal
        open={!!editing}
        onClose={() => {
          if (!saving) setEditing(null);
        }}
        title="Update stock"
      >
        <form onSubmit={save} className="space-y-4">
          <Label htmlFor="inventory-stock">Stock</Label>
          <Input
            id="inventory-stock"
            type="number"
            step="1"
            min={editing?.reservedStock ?? 0}
            required
            value={stock}
            onChange={(e) => setStock(e.target.value)}
          />
          <p className="text-sm text-admin-muted">
            {editing?.reservedStock ?? 0} units reserved
          </p>
          {saveError && (
            <p role="alert" className="text-sm text-red-600">
              {saveError}
            </p>
          )}
          <Button type="submit" disabled={saving}>
            {saving ? "Saving..." : "Save stock"}
          </Button>
        </form>
      </AdminModal>
    </div>
  );
}
