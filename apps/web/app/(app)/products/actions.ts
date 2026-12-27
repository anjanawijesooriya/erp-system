"use server";

import { revalidatePath } from "next/cache";
import {
  addProductVariant,
  createCategory,
  createProduct,
  productInput,
  productVariantInput,
  setProductVariantActive,
  updateProduct,
  updateProductInput,
  updateProductVariantPricing,
} from "@erp/core/catalog";
import { createAdjustment } from "@erp/core/inventory";
import { importProductsFromExcel } from "@erp/core/import";
import { assertCan, PERMISSIONS } from "@erp/core/rbac";
import { requireSession } from "@/lib/session";

export async function createProductAction(
  _prevState: { error?: string } | undefined,
  formData: FormData,
): Promise<{ error?: string }> {
  const { tenantId, userId } = await requireSession();
  await assertCan(userId, PERMISSIONS.PRODUCT_MANAGE);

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
    const { variants } = await createProduct(tenantId, parsed.data);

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
  await assertCan(userId, PERMISSIONS.PRODUCT_MANAGE);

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
    await updateProduct(tenantId, productId, parsed.data);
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
  await assertCan(userId, PERMISSIONS.PRODUCT_MANAGE);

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

export async function setProductVariantActiveAction(variantId: string, isActive: boolean): Promise<{ error?: string }> {
  const { tenantId, userId } = await requireSession();
  await assertCan(userId, PERMISSIONS.PRODUCT_MANAGE);

  try {
    await setProductVariantActive(tenantId, variantId, isActive);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to update variant" };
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
  await assertCan(userId, PERMISSIONS.PRODUCT_MANAGE);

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
  await assertCan(userId, PERMISSIONS.PRODUCT_MANAGE);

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
  await assertCan(userId, PERMISSIONS.PRODUCT_MANAGE);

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
