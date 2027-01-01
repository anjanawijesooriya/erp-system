import { listProducts } from "@erp/core/catalog";

export interface VariantOption {
  id: string;
  label: string;
}

export async function getVariantOptions(tenantId: string): Promise<VariantOption[]> {
  const products = await listProducts(tenantId);
  return products.flatMap((p) =>
    p.variants
      // A product with real variants (Size, Color, ...) also carries a
      // "Default" variant as a leftover base record — it was never meant to
      // be transacted against once actual variants exist, only the real
      // ones are stockable. A single-variant product's Default *is* the
      // item, so it stays the only option there.
      .filter((v) => p.variants.length === 1 || v.name !== "Default")
      .map((v) => ({ id: v.id, label: `${v.sku} — ${p.name}` })),
  );
}
