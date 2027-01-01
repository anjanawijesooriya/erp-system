import { listTenantsForAccountant } from "@erp/core/accountant-portal";
import { requireAccountantSession } from "@/lib/accountant-session";
import { InternalShell, InternalTopbar } from "@/components/internal-topbar";
import { accountantLogoutAction } from "./actions";
import { AccountantDashboardClient } from "./accountant-client";

export default async function AccountantDashboardPage() {
  const session = await requireAccountantSession();
  const links = await listTenantsForAccountant(session.accountantId);

  const rows = links.map(({ tenant, canPostJournals }) => ({
    id: tenant.id,
    name: tenant.name,
    canPostJournals,
  }));

  return (
    <InternalShell>
      <InternalTopbar
        label="Accountant portal"
        title="Nexora ERP"
        subtitle={`Signed in as ${session.email}`}
        logoutAction={accountantLogoutAction}
      />
      <AccountantDashboardClient tenants={rows} />
    </InternalShell>
  );
}
