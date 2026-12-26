import { and, eq, inArray } from "drizzle-orm";
import { db } from "@erp/db";
import { productUomConversions, productVariants, products } from "@erp/db/schema";
import { getOrCreateUomByCode } from "./uom";
import { assertWithinLimit } from "../plans/feature-gate";
import type { ProductInput, UpdateProductInput } from "./schemas";

/**
 * Creates a product with its base UoM, any extra UoM conversions, and a
 * single default variant carrying the price/cost/barcode. Every product
 * has at least one variant (see schema comment on product_variants) so
 * callers never need to special-case "no variants yet".
 */
export async function createProduct(tenantId: string, input: ProductInput) {
  await assertWithinLimit(tenantId, "maxProducts");

  return db.transaction(async (tx) => {
    const baseUom = await getOrCreateUomByCode(tx, tenantId, input.baseUomCode);
    if (!baseUom) throw new Error("Failed to resolve base unit of measure");

    const [product] = await tx
      .insert(products)
      .values({
        tenantId,
        sku: input.sku,
        name: input.name,
        description: input.description,
        categoryId: input.categoryId ?? null,
        itemType: input.itemType,
        baseUomId: baseUom.id,
        tracksBatches: input.tracksBatches,
      })
      .returning();
    if (!product) throw new Error("Failed to create product");

    await tx.insert(productVariants).values({
      tenantId,
      productId: product.id,
      sku: input.sku,
      name: "Default",
      barcode: input.barcode,
      costPrice: input.costPrice.toString(),
      sellingPrice: input.sellingPrice.toString(),
    });

    for (const conversion of input.conversions) {
      if (conversion.uomCode === input.baseUomCode) continue; // base unit has an implicit factor of 1
      const uom = await getOrCreateUomByCode(tx, tenantId, conversion.uomCode);
      if (!uom) continue;
      await tx.insert(productUomConversions).values({
        tenantId,
        productId: product.id,
        uomId: uom.id,
        factor: conversion.factor.toString(),
      });
    }

    return product;
  });
}

/**
 * Updates a product's own fields plus its default variant's pricing — SKU
 * is immutable once created (it's the identifier used across every
 * inventory movement and document line referencing this variant), so it's
 * not part of this input.
 */
export async function updateProduct(tenantId: string, productId: string, input: UpdateProductInput) {
  return db.transaction(async (tx) => {
    const [product] = await tx
      .update(products)
      .set({
        name: input.name,
        description: input.description,
        categoryId: input.categoryId ?? null,
        itemType: input.itemType,
        tracksBatches: input.tracksBatches,
        isActive: input.isActive,
        updatedAt: new Date(),
      })
      .where(and(eq(products.id, productId), eq(products.tenantId, tenantId)))
      .returning();
    if (!product) throw new Error("Product not found");

    await tx
      .update(productVariants)
      .set({
        barcode: input.barcode,
        costPrice: input.costPrice.toString(),
        sellingPrice: input.sellingPrice.toString(),
        isActive: input.isActive,
        updatedAt: new Date(),
      })
      .where(and(eq(productVariants.productId, productId), eq(productVariants.tenantId, tenantId)));

    return product;
  });
}

/** Soft-delete ("move to recycle bin") / restore — flips the product and its variants' isActive flag; never a hard delete, so stock/sales history stays intact. */
export async function setProductActive(tenantId: string, productId: string, isActive: boolean) {
  return db.transaction(async (tx) => {
    const [product] = await tx
      .update(products)
      .set({ isActive, updatedAt: new Date() })
      .where(and(eq(products.id, productId), eq(products.tenantId, tenantId)))
      .returning();
    if (!product) throw new Error("Product not found");

    await tx
      .update(productVariants)
      .set({ isActive, updatedAt: new Date() })
      .where(and(eq(productVariants.productId, productId), eq(productVariants.tenantId, tenantId)));

    return product;
  });
}

export async function listProducts(tenantId: string) {
  return db.query.products.findMany({
    where: eq(products.tenantId, tenantId),
    orderBy: (p, { asc }) => [asc(p.name)],
    with: {
      variants: true,
      category: true,
    },
  });
}

/** Which of these variants belong to a "stock" product vs. a "service" one — used to skip stock movements for service line items (e.g. in a POS sale's auto-delivery). */
export async function getVariantItemTypes(tenantId: string, variantIds: string[]): Promise<Map<string, "stock" | "service">> {
  if (variantIds.length === 0) return new Map();
  const rows = await db
    .select({ variantId: productVariants.id, itemType: products.itemType })
    .from(productVariants)
    .innerJoin(products, eq(products.id, productVariants.productId))
    .where(and(eq(productVariants.tenantId, tenantId), inArray(productVariants.id, variantIds)));
  return new Map(rows.map((r) => [r.variantId, r.itemType]));
}

export async function getProductVariantBySkuOrBarcode(tenantId: string, code: string) {
  return db.query.productVariants.findFirst({
    where: (v, { or: orOp }) =>
      and(eq(v.tenantId, tenantId), orOp(eq(v.sku, code), eq(v.barcode, code))),
  });
}
