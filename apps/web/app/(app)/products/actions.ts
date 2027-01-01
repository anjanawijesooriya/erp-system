"use server";

import { revalidatePath } from "next/cache";
import {
  addProductVariant,
  createCategory,
  createProduct,
  deleteProductVariant,
  encodeProductImage,
  productInput,
  productVariantInput,
  setProductActive,
  setProductVariantActive,
  updateProduct,
  updateProductInput,
  updateProductVariantPricing,
} from "@erp/core/catalog";
import { RecycleBinDisabledError } from "@erp/core/recycle-bin";
import { createAdjustment } from "@erp/core/inventory";
import { importProductsFromExcel } from "@erp/core/import";
import { assertCan, assertCanTenantWide, PERMISSIONS } from "@erp/core/rbac";
import { requireSession } from "@/lib/session";

const BRANCH_ACCESS_ERROR = "Only staff with access to all branches can manage products.";

/** Reads the optional "image" file field, encoding it as a data URI — throws InvalidProductImageError on a bad file. Returns undefined when no file was chosen. */
async function readProductImage(formData: FormData): Promise<string | undefined> {
  const file = formData.get("image");
  if (!(file instanceof File) || file.size === 0) return undefined;
  const buffer = Buffer.from(await file.arrayBuffer());
  return encodeProductImage({ mimeType: file.type, buffer });
}

export async function createProductAction(
  _prevState: { error?: string } | undefined,
  formData: FormData,
): Promise<{ error?: string }> {
  const { tenantId, userId } = await requireSession();
  try {
    await assertCanTenantWide(userId, PERMISSIONS.PRODUCT_MANAGE);
  } catch {
    return { error: BRANCH_ACCESS_ERROR };
  }

  const parsed = productInput.safeParse({
    sku: formData.get("sku"),
    name: formData.get("name"),
    description: formData.get("description") || undefined,
    categoryId: formData.get("categoryId") || undefined,
    itemType: formData.get("itemType") || undefined,
    baseUomCode: formData.get("baseUomCode"),
    tracksBatches: formData.get("tracksBatches") === "true",
    costPrice: formData.get("costPrice") || undefined,
    sellingPrice: formData.get("sellingPrice") || undefined,
    barcode: formData.get("barcode") || undefined,
    additionalVariants: JSON.parse((formData.get("additionalVariants") as string) || "[]"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues.map((i) => i.message).join("; ") };
  }

  const openingWarehouseId = formData.get("openingWarehouseId");
  const openingQuantity = Number(formData.get("openingQuantity") || 0);
  const hasAnyOpeningStock =
    typeof openingWarehouseId === "string" &&
    openingWarehouseId &&
    (openingQuantity > 0 || parsed.data.additionalVariants.some((v) => v.openingQuantity > 0));

  if (hasAnyOpeningStock) {
    await assertCan(userId, PERMISSIONS.STOCK_ADJUST);
  }

  try {
    const image = await readProductImage(formData);
    const { variants } = await createProduct(tenantId, parsed.data, image);

    if (hasAnyOpeningStock) {
      const [defaultVariant, ...additionalVariants] = variants;
      const lines = [
        ...(defaultVariant && openingQuantity > 0
          ? [{ productVariantId: defaultVariant.id, quantityDelta: openingQuantity, unitCost: Number(parsed.data.costPrice ?? 0) }]
          : []),
        ...additionalVariants.flatMap((variant, i) => {
          const qty = parsed.data.additionalVariants[i]?.openingQuantity ?? 0;
          if (qty <= 0) return [];
          return [{ productVariantId: variant.id, quantityDelta: qty, unitCost: parsed.data.additionalVariants[i]!.costPrice }];
        }),
      ];
      if (lines.length > 0) {
        await createAdjustment(tenantId, userId, {
          warehouseId: openingWarehouseId as string,
          reason: "correction",
          note: "Opening stock",
          lines,
        });
      }
    }
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to create product" };
  }

  revalidatePath("/products");
  return {};
}

export async function updateProductAction(
  _prevState: { error?: string } | undefined,
  formData: FormData,
): Promise<{ error?: string }> {
  const { tenantId, userId } = await requireSession();
  try {
    await assertCanTenantWide(userId, PERMISSIONS.PRODUCT_MANAGE);
  } catch {
    return { error: BRANCH_ACCESS_ERROR };
  }

  const productId = formData.get("productId");
  if (typeof productId !== "string" || !productId) {
    return { error: "Missing product." };
  }

  const parsed = updateProductInput.safeParse({
    name: formData.get("name"),
    description: formData.get("description") || undefined,
    categoryId: formData.get("categoryId") || null,
    itemType: formData.get("itemType") || undefined,
    tracksBatches: formData.get("tracksBatches") === "true",
    isActive: formData.get("isActive") === "true",
    costPrice: formData.get("costPrice") || undefined,
    sellingPrice: formData.get("sellingPrice") || undefined,
    barcode: formData.get("barcode") || undefined,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues.map((i) => i.message).join("; ") };
  }

  try {
    const uploaded = await readProductImage(formData);
    const image = uploaded !== undefined ? uploaded : formData.get("removeImage") === "true" ? null : undefined;
    await updateProduct(tenantId, productId, parsed.data, image);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to update product" };
  }

  revalidatePath("/products");
  return {};
}

export async function addProductVariantAction(
  _prevState: { error?: string } | undefined,
  formData: FormData,
): Promise<{ error?: string }> {
  const { tenantId, userId } = await requireSession();
  try {
    await assertCanTenantWide(userId, PERMISSIONS.PRODUCT_MANAGE);
  } catch {
    return { error: BRANCH_ACCESS_ERROR };
  }

  const productId = formData.get("productId");
  if (typeof productId !== "string" || !productId) return { error: "Missing product." };

  const attrName = (formData.get("attributeName") as string | null)?.trim();
  const attrValue = (formData.get("attributeValue") as string | null)?.trim();
  const attributes = attrName && attrValue ? { [attrName]: attrValue } : undefined;

  const parsed = productVariantInput.safeParse({
    name: formData.get("name"),
    sku: formData.get("sku"),
    attributes,
    barcode: formData.get("barcode") || undefined,
    costPrice: formData.get("costPrice") || undefined,
    sellingPrice: formData.get("sellingPrice") || undefined,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues.map((i) => i.message).join("; ") };
  }

  try {
    await addProductVariant(tenantId, productId, parsed.data);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to add variant" };
  }

  revalidatePath("/products");
  return {};
}

/** Adds one or more variants at once — the edit form's version of the create form's attribute-generator ("Size: Small, Medium, Large" -> 3 rows). Stocks each row immediately when a warehouse + quantity is given, same as creating a product with variants does. */
export async function addProductVariantsAction(
  productId: string,
  variants: {
    name: string;
    sku: string;
    attributes?: Record<string, string>;
    barcode?: string;
    costPrice: number;
    sellingPrice: number;
    openingQuantity?: number;
  }[],
  openingWarehouseId?: string,
): Promise<{ error?: string }> {
  const { tenantId, userId } = await requireSession();
  try {
    await assertCanTenantWide(userId, PERMISSIONS.PRODUCT_MANAGE);
  } catch {
    return { error: BRANCH_ACCESS_ERROR };
  }

  if (variants.length === 0) {
    return { error: "Define at least one attribute with values first." };
  }

  const hasAnyOpeningStock = !!openingWarehouseId && variants.some((v) => (v.openingQuantity ?? 0) > 0);
  if (hasAnyOpeningStock) {
    await assertCan(userId, PERMISSIONS.STOCK_ADJUST);
  }

  const stockLines: { productVariantId: string; quantityDelta: number; unitCost: number }[] = [];

  for (const variant of variants) {
    const parsed = productVariantInput.safeParse(variant);
    if (!parsed.success) {
      return { error: parsed.error.issues.map((i) => i.message).join("; ") };
    }
    try {
      const created = await addProductVariant(tenantId, productId, parsed.data);
      if (hasAnyOpeningStock && parsed.data.openingQuantity > 0) {
        stockLines.push({ productVariantId: created.id, quantityDelta: parsed.data.openingQuantity, unitCost: parsed.data.costPrice });
      }
    } catch (err) {
      return { error: err instanceof Error ? err.message : "Failed to add variant" };
    }
  }

  if (stockLines.length > 0) {
    await createAdjustment(tenantId, userId, {
      warehouseId: openingWarehouseId as string,
      reason: "correction",
      note: "Opening stock",
      lines: stockLines,
    });
  }

  revalidatePath("/products");
  return {};
}

/** Deletes a product from the Products list — soft-deletes it into the recycle bin (see @erp/core/recycle-bin), it never hard-deletes directly so stock/sales history stays intact. */
export async function deleteProductAction(productId: string): Promise<{ error?: string }> {
  const { tenantId, userId } = await requireSession();
  try {
    await assertCanTenantWide(userId, PERMISSIONS.PRODUCT_MANAGE);
  } catch {
    return { error: BRANCH_ACCESS_ERROR };
  }

  try {
    await setProductActive(tenantId, productId, false, userId);
  } catch (err) {
    if (err instanceof RecycleBinDisabledError) {
      return { error: "Recycle bin is turned off — turn it on in Settings to delete products." };
    }
    return { error: err instanceof Error ? err.message : "Failed to delete product" };
  }

  revalidatePath("/products");
  revalidatePath("/settings/recycle-bin");
  return {};
}

export async function setProductVariantActiveAction(variantId: string, isActive: boolean): Promise<{ error?: string }> {
  const { tenantId, userId } = await requireSession();
  try {
    await assertCanTenantWide(userId, PERMISSIONS.PRODUCT_MANAGE);
  } catch {
    return { error: BRANCH_ACCESS_ERROR };
  }

  try {
    await setProductVariantActive(tenantId, variantId, isActive);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to update variant" };
  }

  revalidatePath("/products");
  return {};
}

export async function deleteProductVariantAction(productId: string, variantId: string): Promise<{ error?: string }> {
  const { tenantId, userId } = await requireSession();
  try {
    await assertCanTenantWide(userId, PERMISSIONS.PRODUCT_MANAGE);
  } catch {
    return { error: BRANCH_ACCESS_ERROR };
  }

  const KNOWN_ERRORS = ["Product not found", "Variant not found", "The Default variant can't be deleted — deactivate or delete the product instead.", "A product needs at least one variant."];
  try {
    await deleteProductVariant(tenantId, productId, variantId);
  } catch (err) {
    const message = err instanceof Error ? err.message : "";
    return { error: KNOWN_ERRORS.includes(message) ? message : "Can't delete — it's still referenced elsewhere (stock, past sales, etc.)." };
  }

  revalidatePath("/products");
  return {};
}

export async function updateProductVariantPricingAction(
  variantId: string,
  costPrice: number,
  sellingPrice: number,
): Promise<{ error?: string }> {
  const { tenantId, userId } = await requireSession();
  try {
    await assertCanTenantWide(userId, PERMISSIONS.PRODUCT_MANAGE);
  } catch {
    return { error: BRANCH_ACCESS_ERROR };
  }

  try {
    await updateProductVariantPricing(tenantId, variantId, { costPrice, sellingPrice });
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to update variant" };
  }

  revalidatePath("/products");
  return {};
}

export async function createCategoryAction(name: string): Promise<{ id: string; name: string } | { error: string }> {
  const { tenantId, userId } = await requireSession();
  try {
    await assertCanTenantWide(userId, PERMISSIONS.PRODUCT_MANAGE);
  } catch {
    return { error: BRANCH_ACCESS_ERROR };
  }

  const trimmed = name.trim();
  if (!trimmed) return { error: "Category name is required." };

  try {
    const category = await createCategory(tenantId, trimmed);
    revalidatePath("/products");
    revalidatePath("/pos");
    return { id: category.id, name: category.name };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to create category" };
  }
}

export async function importProductsAction(
  _prevState: { error?: string; summary?: string } | undefined,
  formData: FormData,
): Promise<{ error?: string; summary?: string }> {
  const { tenantId, userId } = await requireSession();
  try {
    await assertCanTenantWide(userId, PERMISSIONS.PRODUCT_MANAGE);
  } catch {
    return { error: BRANCH_ACCESS_ERROR };
  }

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return { error: "Choose an .xlsx file first." };
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const result = await importProductsFromExcel(tenantId, buffer);

  revalidatePath("/products");

  const summary = `${result.created} created, ${result.errors.length} error(s).`;
  if (result.errors.length > 0) {
    const detail = result.errors
      .slice(0, 5)
      .map((e) => `row ${e.row}: ${e.message}`)
      .join(" | ");
    return { summary: `${summary} ${detail}` };
  }
  return { summary };
}
