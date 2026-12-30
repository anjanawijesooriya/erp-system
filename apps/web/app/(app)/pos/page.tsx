import { eq } from "drizzle-orm";
import { db } from "@erp/db";
import { tenants } from "@erp/db/schema";
import { can, getUserAccessibleBranchIds, PERMISSIONS } from "@erp/core/rbac";
import { listWarehouses, listStockOnHand } from "@erp/core/inventory";
import { getOpenRegisterSession, listHeldSales } from "@erp/core/pos";
import { listCategories } from "@erp/core/catalog";
import { getDocumentBranding } from "@erp/core/tenants";
import { hasFeature } from "@erp/core/plans";
import { listCourierIntegrations, COURIER_PROVIDER_LABELS, isDhlConfigured } from "@erp/core/sales";
import { requireSession } from "@/lib/session";
import { getBranchOptions } from "@/lib/branch-options";
import { getPosCustomerOptions, getPosVariantOptions } from "@/lib/pos-options";
import { PosTerminal } from "./pos-terminal";

export default async function PosPage() {
  const { tenantId, userId } = await requireSession();
  const branchIds = await getUserAccessibleBranchIds(userId);
  const [canSell, branches, warehouses, customers, variants, stock, branding, tenant, categories, courierFeatureEnabled] =
    await Promise.all([
      can(userId, PERMISSIONS.POS_SELL),
      getBranchOptions(tenantId, branchIds),
      listWarehouses(tenantId, branchIds),
      getPosCustomerOptions(tenantId),
      getPosVariantOptions(tenantId),
      listStockOnHand(tenantId, undefined, branchIds),
      getDocumentBranding(tenantId),
      db.query.tenants.findFirst({ where: eq(tenants.id, tenantId) }),
      listCategories(tenantId),
      hasFeature(tenantId, "courier_integrations"),
    ]);

  const courierIntegrations = courierFeatureEnabled ? await listCourierIntegrations(tenantId) : [];
  const enabledCourierProviders = courierIntegrations
    .filter((i) => i.enabled)
    .map((i) => ({ value: i.provider, label: COURIER_PROVIDER_LABELS[i.provider as keyof typeof COURIER_PROVIDER_LABELS] }));
  const dhlConfigured = courierFeatureEnabled ? await isDhlConfigured(tenantId) : false;

  const branchId = branches[0]?.id;
  const openSession = branchId ? await getOpenRegisterSession(tenantId, branchId) : null;
  const heldSales = branchId ? await listHeldSales(tenantId, branchId) : [];

  return (
    <main className="mx-auto max-w-7xl p-6 sm:p-8">
      <h1 className="mb-4 text-2xl font-semibold tracking-tight text-slate-900">Point of sale</h1>

      {!canSell && (
        <p className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          You don&apos;t have permission to sell at the POS.
        </p>
      )}
      {canSell && (branches.length === 0 || warehouses.length === 0 || variants.length === 0) && (
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          Add a branch, a warehouse and at least one product with a selling price before using the POS.
        </p>
      )}
      {canSell && branches.length > 0 && warehouses.length > 0 && variants.length > 0 && (
        <PosTerminal
          branches={branches}
          warehouses={warehouses}
          customers={customers}
          variants={variants}
          enabledCourierProviders={enabledCourierProviders}
          dhlConfigured={dhlConfigured}
          categories={categories.map((c) => ({ id: c.id, name: c.name }))}
          stock={stock.map((s) => ({ warehouseId: s.warehouseId, productVariantId: s.productVariantId, quantity: s.quantity }))}
          shopName={tenant?.name ?? ""}
          shopLogo={branding.logoUrl}
          shopAddress={branding.companyAddress}
          shopPhone={branding.companyPhone}
          openSession={
            openSession
              ? { id: openSession.id, openingBalance: openSession.openingBalance, openedAt: openSession.openedAt.toISOString(), openedByName: openSession.openedBy?.name ?? "" }
              : null
          }
          initialHeldSales={heldSales.map((h) => ({
            id: h.id,
            cart: h.cart as { productVariantId: string; name: string; sku: string; quantity: number; unitPrice: number; discountPercent: number }[],
            customerId: h.customerId ?? "",
            method: h.method as "cash" | "bank" | "cheque",
            tendered: h.tendered ?? "",
            overallDiscountPercent: Number(h.overallDiscountPercent),
            createdAt: h.createdAt.toISOString(),
          }))}
        />
      )}
    </main>
  );
}
