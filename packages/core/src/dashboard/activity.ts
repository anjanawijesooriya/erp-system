import { and, desc, eq, inArray } from "drizzle-orm";
import { db } from "@erp/db";
import { customers, salesInvoices, stockMovements, productVariants, products, warehouses } from "@erp/db/schema";
import { getAccessibleWarehouseIds } from "../inventory/warehouses";

export interface ActivityEvent {
  at: string;
  label: string;
  kind: "invoice" | "customer" | "stock";
}

/**
 * Approximated activity feed — there's no dedicated audit-log writer wired
 * into the app yet (the table exists but nothing populates it), so this
 * merges timestamps already captured by existing records instead of adding
 * that plumbing everywhere just for this widget.
 */
/** Customers are tenant-wide master data (no branchId on the table), so "new customer added" events always show regardless of branchId. */
export async function listRecentActivity(tenantId: string, limit = 12, branchId?: string): Promise<ActivityEvent[]> {
  const accessibleWarehouseIds = branchId ? await getAccessibleWarehouseIds(tenantId, [branchId]) : null;
  const [invoices, newCustomers, movements] = await Promise.all([
    db.query.salesInvoices.findMany({
      where: branchId
        ? and(eq(salesInvoices.tenantId, tenantId), eq(salesInvoices.branchId, branchId))
        : eq(salesInvoices.tenantId, tenantId),
      orderBy: [desc(salesInvoices.createdAt)],
      limit,
      with: { customer: true },
    }),
    db.query.customers.findMany({
      where: eq(customers.tenantId, tenantId),
      orderBy: [desc(customers.createdAt)],
      limit,
    }),
    db
      .select({
        createdAt: stockMovements.createdAt,
        movementType: stockMovements.movementType,
        direction: stockMovements.direction,
        quantity: stockMovements.quantity,
        productName: products.name,
      })
      .from(stockMovements)
      .innerJoin(productVariants, eq(productVariants.id, stockMovements.productVariantId))
      .innerJoin(products, eq(products.id, productVariants.productId))
      .innerJoin(warehouses, eq(warehouses.id, stockMovements.warehouseId))
      .where(
        and(
          eq(stockMovements.tenantId, tenantId),
          accessibleWarehouseIds ? inArray(warehouses.id, accessibleWarehouseIds) : undefined,
        ),
      )
      .orderBy(desc(stockMovements.createdAt))
      .limit(limit),
  ]);

  const events: ActivityEvent[] = [
    ...invoices.map((inv) => ({
      at: inv.createdAt.toISOString(),
      label: `Invoice ${inv.docNumber} created for ${inv.customer?.name ?? "a customer"}`,
      kind: "invoice" as const,
    })),
    ...newCustomers.map((c) => ({
      at: c.createdAt.toISOString(),
      label: `New customer added: ${c.name}`,
      kind: "customer" as const,
    })),
    ...movements.map((m) => ({
      at: m.createdAt.toISOString(),
      label: `${m.direction === "in" ? "Stock in" : "Stock out"}: ${Number(m.quantity)} × ${m.productName} (${m.movementType.replace("_", " ")})`,
      kind: "stock" as const,
    })),
  ];

  return events.sort((a, b) => b.at.localeCompare(a.at)).slice(0, limit);
}
