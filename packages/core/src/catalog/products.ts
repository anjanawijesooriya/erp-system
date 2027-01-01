import { and, eq, inArray } from "drizzle-orm";
import { db } from "@erp/db";
import { productUomConversions, productVariants, products } from "@erp/db/schema";
import { getOrCreateUomByCode } from "./uom";
import { assertWithinLimit } from "../plans/feature-gate";
import { assertRecycleBinEnabled } from "../recycle-bin/guard";
import type { ProductInput, ProductVariantInput, UpdateProductInput } from "./schemas";

export const MAX_PRODUCT_IMAGE_BYTES = 2 * 1024 * 1024; // 2MB — stored inline as a data URI, so kept small
const PRODUCT_IMAGE_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);

export class InvalidProductImageError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InvalidProductImageError";
  }
}

/** Encodes an uploaded product image as a data URI — same storage approach as user avatars (no external image host configured). */
export function encodeProductImage(file: { mimeType: string; buffer: Buffer }): string {
  if (!PRODUCT_IMAGE_MIME_TYPES.has(file.mimeType)) {
    throw new InvalidProductImageError("Image must be a JPG, PNG, WEBP or GIF file.");
  }
  if (file.buffer.byteLength > MAX_PRODUCT_IMAGE_BYTES) {
    throw new InvalidProductImageError("Image must be 2MB or smaller.");
  }
  return `data:${file.mimeType};base64,${file.buffer.toString("base64")}`;
}

/**
 * Creates a product with its base UoM, any extra UoM conversions, and a
 * single default variant carrying the price/cost/barcode. Every product
 * has at least one variant (see schema comment on product_variants) so
 * callers never need to special-case "no variants yet".
 */
export async function createProduct(tenantId: string, input: ProductInput, image?: string | null) {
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
        image: image ?? null,
        categoryId: input.categoryId ?? null,
        itemType: input.itemType,
        baseUomId: baseUom.id,
        tracksBatches: input.tracksBatches,
      })
      .returning();
    if (!product) throw new Error("Failed to create product");

    const [defaultVariant] = await tx
      .insert(productVariants)
      .values({
        tenantId,
        productId: product.id,
        sku: input.sku,
        name: "Default",
        barcode: input.barcode,
        costPrice: input.costPrice.toString(),
        sellingPrice: input.sellingPrice.toString(),
      })
      .returning();
    if (!defaultVariant) throw new Error("Failed to create default variant");

    const createdVariants = [defaultVariant];
    for (const variant of input.additionalVariants) {
      const [created] = await tx
        .insert(productVariants)
        .values({
          tenantId,
          productId: product.id,
          sku: variant.sku,
          name: variant.name,
          attributes: variant.attributes ?? null,
          barcode: variant.barcode,
          costPrice: variant.costPrice.toString(),
          sellingPrice: variant.sellingPrice.toString(),
        })
        .returning();
      if (created) createdVariants.push(created);
    }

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

    return { product, variants: createdVariants };
  });
}

/**
 * Updates a product's own fields plus its default variant's pricing — SKU
 * is immutable once created (it's the identifier used across every
 * inventory movement and document line referencing this variant), so it's
 * not part of this input.
 */
/**
 * `image` is tri-state: omit it to leave the existing image untouched,
 * pass a data URI to replace it, or `null` to remove it.
 */
export async function updateProduct(
  tenantId: string,
  productId: string,
  input: UpdateProductInput,
  image?: string | null,
) {
  return db.transaction(async (tx) => {
    const [product] = await tx
      .update(products)
      .set({
        name: input.name,
        description: input.description,
        ...(image !== undefined ? { image } : {}),
        categoryId: input.categoryId ?? null,
        itemType: input.itemType,
        tracksBatches: input.tracksBatches,
        isActive: input.isActive,
        updatedAt: new Date(),
      })
      .where(and(eq(products.id, productId), eq(products.tenantId, tenantId)))
      .returning();
    if (!product) throw new Error("Product not found");

    // isActive cascades to every variant (deactivating the product takes
    // the whole thing off sale), but barcode/cost/price are the *Default*
    // variant's own fields — applying them to every variant would stomp on
    // whatever a multi-variant product (Small/Medium/Large, etc.) has set
    // individually via the Variants section, and collide their barcodes.
    await tx
      .update(productVariants)
      .set({ isActive: input.isActive, updatedAt: new Date() })
      .where(and(eq(productVariants.productId, productId), eq(productVariants.tenantId, tenantId)));

    await tx
      .update(productVariants)
      .set({
        barcode: input.barcode,
        costPrice: input.costPrice.toString(),
        sellingPrice: input.sellingPrice.toString(),
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(productVariants.productId, productId),
          eq(productVariants.tenantId, tenantId),
          eq(productVariants.sku, product.sku),
        ),
      );

    return product;
  });
}

/** Soft-delete ("move to recycle bin") / restore — flips the product and its variants' isActive flag; never a hard delete, so stock/sales history stays intact. */
export async function setProductActive(tenantId: string, productId: string, isActive: boolean, deletedByUserId?: string) {
  if (!isActive) await assertRecycleBinEnabled(tenantId);
  return db.transaction(async (tx) => {
    const [product] = await tx
      .update(products)
      .set({ isActive, deletedByUserId: isActive ? null : (deletedByUserId ?? null), updatedAt: new Date() })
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

/**
 * Adds an additional SKU to an existing product — e.g. "Red / Large" beside
 * its "Default" variant — matching AsipBook's attribute-based variant
 * generator, minus the bulk combination generator: a tenant adds variants
 * one at a time here rather than defining attributes and generating a
 * combination matrix, which is a UX accelerator rather than a functional
 * gap (the data model already supports any number of variants per product).
 */
export async function addProductVariant(tenantId: string, productId: string, input: ProductVariantInput) {
  const product = await db.query.products.findFirst({
    where: and(eq(products.id, productId), eq(products.tenantId, tenantId)),
  });
  if (!product) throw new Error("Product not found");

  const [variant] = await db
    .insert(productVariants)
    .values({
      tenantId,
      productId,
      sku: input.sku,
      name: input.name,
      attributes: input.attributes ?? null,
      barcode: input.barcode,
      costPrice: input.costPrice.toString(),
      sellingPrice: input.sellingPrice.toString(),
    })
    .returning();
  if (!variant) throw new Error("Failed to add variant");
  return variant;
}

/**
 * Hard-deletes a single variant — unlike the product-level delete, there's
 * no recycle bin for individual variants, so this is immediate. Refuses to
 * delete the Default variant (its SKU == the product's own, immutable SKU —
 * see updateProduct's variant-scoping comment) or a product's only variant,
 * since every stock item needs at least one sellable line. The caller should
 * catch a thrown FK error and report it ("still referenced elsewhere").
 */
export async function deleteProductVariant(tenantId: string, productId: string, variantId: string) {
  const [product, allVariants] = await Promise.all([
    db.query.products.findFirst({ where: and(eq(products.id, productId), eq(products.tenantId, tenantId)) }),
    db.query.productVariants.findMany({ where: and(eq(productVariants.productId, productId), eq(productVariants.tenantId, tenantId)) }),
  ]);
  if (!product) throw new Error("Product not found");

  const variant = allVariants.find((v) => v.id === variantId);
  if (!variant) throw new Error("Variant not found");
  if (variant.sku === product.sku) throw new Error("The Default variant can't be deleted — deactivate or delete the product instead.");
  if (allVariants.length <= 1) throw new Error("A product needs at least one variant.");

  await db.delete(productVariants).where(and(eq(productVariants.id, variantId), eq(productVariants.tenantId, tenantId)));
}

export async function setProductVariantActive(tenantId: string, variantId: string, isActive: boolean) {
  const [variant] = await db
    .update(productVariants)
    .set({ isActive, updatedAt: new Date() })
    .where(and(eq(productVariants.id, variantId), eq(productVariants.tenantId, tenantId)))
    .returning();
  if (!variant) throw new Error("Variant not found");
  return variant;
}

export async function updateProductVariantPricing(
  tenantId: string,
  variantId: string,
  input: { costPrice: number; sellingPrice: number },
) {
  const [variant] = await db
    .update(productVariants)
    .set({ costPrice: input.costPrice.toString(), sellingPrice: input.sellingPrice.toString(), updatedAt: new Date() })
    .where(and(eq(productVariants.id, variantId), eq(productVariants.tenantId, tenantId)))
    .returning();
  if (!variant) throw new Error("Variant not found");
  return variant;
}

export async function listProducts(tenantId: string) {
  return db.query.products.findMany({
    where: eq(products.tenantId, tenantId),
    orderBy: (p, { asc }) => [asc(p.name)],
    with: {
      variants: { orderBy: (v, { asc }) => [asc(v.createdAt)] },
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
