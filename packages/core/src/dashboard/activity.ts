import { desc, eq } from "drizzle-orm";
import { db } from "@erp/db";
import { customers, salesInvoices, stockMovements, productVariants, products } from "@erp/db/schema";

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
export async function listRecentActivity(tenantId: string, limit = 12): Promise<ActivityEvent[]> {
  const [invoices, newCustomers, movements] = await Promise.all([
    db.query.salesInvoices.findMany({
      where: eq(salesInvoices.tenantId, tenantId),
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
      .where(eq(stockMovements.tenantId, tenantId))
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
