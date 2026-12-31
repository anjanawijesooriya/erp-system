import { eq } from "drizzle-orm";
import { db } from "@erp/db";
import { tenants } from "@erp/db/schema";
import { getStockValuation } from "@erp/core/reports";
import { can, PERMISSIONS } from "@erp/core/rbac";
import { PageHeader } from "@erp/ui/card";
import { requireSession } from "@/lib/session";
import { AccessRestricted } from "@/components/access-restricted";
import { PackageIcon } from "@/components/icons";
import { ValuationMethodForm } from "./valuation-method-form";

export default async function InventoryValuationPage() {
  const { tenantId, userId } = await requireSession();
  if (!(await can(userId, PERMISSIONS.TENANT_SETTINGS_MANAGE))) return <AccessRestricted />;
  const [tenant, valuation] = await Promise.all([
    db.query.tenants.findFirst({ where: eq(tenants.id, tenantId) }),
    getStockValuation(tenantId),
  ]);

  return (
    <main className="mx-auto max-w-2xl p-8">
      <PageHeader
        title="Inventory valuation"
        description="How stock value on hand is costed, tenant-wide — affects the dashboard, warehouses page, and stock reports."
        icon={<PackageIcon className="h-5 w-5" />}
      />
      <ValuationMethodForm
        currentMethod={tenant?.inventoryValuationMethod ?? "weighted_average"}
        currentTotalValue={valuation.totalValue}
      />
    </main>
  );
}
