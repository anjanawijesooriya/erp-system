export const RECYCLE_BIN_ENTITY_TYPES = ["customer", "supplier", "product"] as const;
export type RecycleBinEntityType = (typeof RECYCLE_BIN_ENTITY_TYPES)[number];

export const RECYCLE_BIN_ENTITY_LABELS: Record<RecycleBinEntityType, string> = {
  customer: "Customer",
  supplier: "Supplier",
  product: "Product",
};
