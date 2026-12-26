import { listWidgetPreferences } from "@erp/core/dashboard";
import { PageHeader } from "@erp/ui/card";
import { requireSession } from "@/lib/session";
import { CogIcon } from "@/components/icons";
import { DashboardWidgetsForm } from "./dashboard-widgets-form";

export default async function DashboardSettingsPage() {
  const { tenantId, userId } = await requireSession();
  const prefs = await listWidgetPreferences(tenantId, userId);

  return (
    <main className="mx-auto max-w-2xl p-8">
      <PageHeader
        title="Customize dashboard"
        description="Choose which widgets show on your dashboard and in what order. This only affects your own view."
        icon={<CogIcon className="h-5 w-5" />}
      />
      <DashboardWidgetsForm prefs={prefs} />
    </main>
  );
}
