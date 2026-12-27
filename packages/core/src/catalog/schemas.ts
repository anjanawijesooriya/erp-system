import { z } from "zod";

export const uomInput = z.object({
  name: z.string().min(1).max(100),
  code: z.string().min(1).max(20),
});
export type UomInput = z.infer<typeof uomInput>;

export const uomConversionInput = z.object({
  uomCode: z.string().min(1),
  factor: z.coerce.number().positive(),
});

export const PRODUCT_ITEM_TYPES = ["stock", "service"] as const;

export const productVariantInput = z.object({
  name: z.string().min(1).max(200),
  sku: z.string().min(1).max(64),
  attributes: z.record(z.string()).optional(),
  barcode: z.string().max(64).optional(),
  costPrice: z.coerce.number().nonnegative().optional().default(0),
  sellingPrice: z.coerce.number().nonnegative().optional().default(0),
  openingQuantity: z.coerce.number().nonnegative().optional().default(0),
});
export type ProductVariantInput = z.infer<typeof productVariantInput>;

export const productInput = z.object({
  sku: z.string().min(1).max(64),
  name: z.string().min(1).max(200),
  description: z.string().max(2000).optional(),
  categoryId: z.string().uuid().nullable().optional(),
  itemType: z.enum(PRODUCT_ITEM_TYPES).optional().default("stock"),
  baseUomCode: z.string().min(1),
  tracksBatches: z.boolean().optional().default(false),
  costPrice: z.coerce.number().nonnegative().optional().default(0),
  sellingPrice: z.coerce.number().nonnegative().optional().default(0),
  barcode: z.string().max(64).optional(),
  conversions: z.array(uomConversionInput).optional().default([]),
  additionalVariants: z.array(productVariantInput).optional().default([]),
});
export type ProductInput = z.infer<typeof productInput>;

export const updateProductInput = z.object({
  name: z.string().min(1).max(200),
  description: z.string().max(2000).optional(),
  categoryId: z.string().uuid().nullable().optional(),
  itemType: z.enum(PRODUCT_ITEM_TYPES).optional().default("stock"),
  tracksBatches: z.boolean().optional().default(false),
  isActive: z.boolean().optional().default(true),
  costPrice: z.coerce.number().nonnegative().optional().default(0),
  sellingPrice: z.coerce.number().nonnegative().optional().default(0),
  barcode: z.string().max(64).optional(),
});
export type UpdateProductInput = z.infer<typeof updateProductInput>;
