import { listCategories, listProducts, listUnitsOfMeasure } from "@erp/core/catalog";
import { listStockOnHand, listWarehouses } from "@erp/core/inventory";
import { can, PERMISSIONS } from "@erp/core/rbac";
import { PageHeader } from "@erp/ui/card";
import { requireSession } from "@/lib/session";
import { PackageIcon } from "@/components/icons";
import { ReportPrintHeader, ReportPrintFooter } from "@/components/report-print-header";
import { ProductsClient } from "./products-client";

const COMMON_UNITS = ["PCS", "BOX", "KG", "G", "L", "ML", "M", "DZ", "PACK", "SET"];

export default async function ProductsPage() {
  const { tenantId, userId } = await requireSession();
  const [products, canSeeCost, canManage, warehouses, tenantUnits, categories, stockOnHand] = await Promise.all([
    listProducts(tenantId),
    can(userId, PERMISSIONS.PRODUCT_COST_PRICE_VIEW),
    can(userId, PERMISSIONS.PRODUCT_MANAGE),
    listWarehouses(tenantId),
    listUnitsOfMeasure(tenantId),
    listCategories(tenantId),
    listStockOnHand(tenantId),
  ]);

  const unitCodes = Array.from(new Set([...tenantUnits.map((u) => u.code), ...COMMON_UNITS])).sort();

  const stockByVariantId = new Map<string, number>();
  for (const row of stockOnHand) {
    stockByVariantId.set(row.productVariantId, (stockByVariantId.get(row.productVariantId) ?? 0) + Number(row.quantity));
  }

  const rows = products.map((p) => {
    // The Default variant can be a zero-priced placeholder when a product's
    // real pricing lives on its variants (e.g. Size/Color added after
    // creation) — prefer the first variant that actually has a price so the
    // list doesn't show "0 / —" for a product that is in fact priced.
    const variant = p.variants.find((v) => Number(v.sellingPrice) > 0) ?? p.variants[0];
    const defaultVariant = p.variants.find((v) => v.sku === p.sku);
    return {
      id: p.id,
      sku: p.sku,
      name: p.name,
      description: p.description,
      image: p.image,
      tracksBatches: p.tracksBatches,
      isActive: p.isActive,
      // Only ever sent to the browser when the role can see it — hiding the
      // column client-side isn't enough, the value would still be sitting
      // in the page payload for anyone to read via devtools.
      costPrice: canSeeCost ? (variant?.costPrice ?? "0") : null,
      sellingPrice: variant?.sellingPrice ?? "0",
      barcode: variant?.barcode ?? null,
      categoryId: p.categoryId,
      categoryName: p.category?.name ?? null,
      itemType: p.itemType,
      defaultVariantStock: defaultVariant ? (stockByVariantId.get(defaultVariant.id) ?? 0) : 0,
      variants: p.variants.map((v) => ({
        id: v.id,
        sku: v.sku,
        name: v.name,
        attributes: (v.attributes as Record<string, string> | null) ?? null,
        barcode: v.barcode,
        costPrice: canSeeCost ? v.costPrice : null,
        sellingPrice: v.sellingPrice,
        isActive: v.isActive,
      })),
    };
  });

  return (
    <main className="mx-auto max-w-5xl p-8 print:max-w-none">
      <ReportPrintHeader title="Product Report" />
      <div className="print:hidden">
        <PageHeader title="Products" description={`${rows.length} product${rows.length === 1 ? "" : "s"}`} icon={<PackageIcon className="h-5 w-5" />} />
      </div>

      <ProductsClient
        products={rows}
        canSeeCost={canSeeCost}
        canManage={canManage}
        warehouses={warehouses.map((w) => ({ id: w.id, label: `${w.branch.name} — ${w.name}` }))}
        unitCodes={unitCodes}
        categories={categories.map((c) => ({ id: c.id, name: c.name }))}
      />
      <ReportPrintFooter />
    </main>
  );
}
