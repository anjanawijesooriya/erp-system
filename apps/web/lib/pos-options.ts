import { listProducts } from "@erp/core/catalog";
import { listCustomers, WALK_IN_CUSTOMER_CODE } from "@erp/core/parties";

export interface PosVariantOption {
  id: string;
  productId: string;
  productName: string;
  variantName: string;
  sku: string;
  name: string;
  label: string;
  sellingPrice: string;
  categoryId: string | null;
  categoryName: string | null;
  itemType: "stock" | "service";
  image: string | null;
}

export async function getPosVariantOptions(tenantId: string): Promise<PosVariantOption[]> {
  const products = await listProducts(tenantId);
  return products
    .filter((p) => p.isActive)
    .flatMap((p) =>
      p.variants
        .filter((v) => v.isActive)
        .map((v) => ({
          id: v.id,
          productId: p.id,
          productName: p.name,
          variantName: v.name,
          sku: v.sku,
          name: v.name !== "Default" ? `${p.name} — ${v.name}` : p.name,
          label: `${v.sku} — ${p.name}`,
          sellingPrice: v.sellingPrice,
          categoryId: p.categoryId,
          categoryName: p.category?.name ?? null,
          itemType: p.itemType,
          image: p.image,
        })),
    );
}

/**
 * Named customers for the POS picker, excluding the synthetic "Walk-in
 * Customer" record (see getOrCreateWalkInCustomer) — the POS already has its
 * own built-in "Walk-in customer" option that resolves to that same record,
 * so listing it a second time here would just show it twice.
 */
export async function getPosCustomerOptions(tenantId: string) {
  const customers = await listCustomers(tenantId);
  return customers
    .filter((c) => c.code !== WALK_IN_CUSTOMER_CODE)
    .map((c) => ({ id: c.id, label: c.name, defaultDiscountPercent: Number(c.defaultDiscountPercent) }));
}
