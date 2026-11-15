import { eq } from "drizzle-orm";
import { db } from "@erp/db";
import { tenants } from "@erp/db/schema";
import { getDocumentBranding } from "@erp/core/tenants";
import { PageHeader } from "@erp/ui/card";
import { requireSession } from "@/lib/session";
import { ReceiptIcon } from "@/components/icons";
import { BrandingForm } from "./branding-form";

export default async function InvoiceBrandingPage() {
  const { tenantId } = await requireSession();
  const [branding, tenant] = await Promise.all([
    getDocumentBranding(tenantId),
    db.query.tenants.findFirst({ where: eq(tenants.id, tenantId) }),
  ]);

  return (
    <main className="mx-auto max-w-6xl p-8">
      <PageHeader
        title="Invoice branding"
        description="Your logo, accent color, and letterhead details — applied to every printed sales invoice."
        icon={<ReceiptIcon className="h-5 w-5" />}
      />

      <BrandingForm branding={branding} tenantName={tenant?.name ?? "Your shop"} />
    </main>
  );
}
