import { eq } from "drizzle-orm";
import { db } from "@erp/db";
import { users } from "@erp/db/schema";
import { listRecentLoginEvents } from "@erp/core/tenants";
import { PageHeader } from "@erp/ui/card";
import { requireSession } from "@/lib/session";
import { UsersIcon } from "@/components/icons";
import { ProfileForm } from "./profile-form";

export default async function ProfilePage() {
  const { tenantId, userId, email } = await requireSession();
  const [user, loginEvents] = await Promise.all([
    db.query.users.findFirst({
      where: eq(users.id, userId),
      with: { roles: { with: { role: true, branch: true } } },
    }),
    listRecentLoginEvents(tenantId, userId, 10),
  ]);

  return (
    <main className="mx-auto max-w-2xl p-8">
      <PageHeader title="My profile" description="Your personal account details." icon={<UsersIcon className="h-5 w-5" />} />
      <ProfileForm
        name={user?.name ?? ""}
        email={email}
        phone={user?.phone ?? ""}
        image={user?.image ?? ""}
        addressStreet={user?.addressStreet ?? ""}
        addressCity={user?.addressCity ?? ""}
        addressDistrict={user?.addressDistrict ?? ""}
        addressProvince={user?.addressProvince ?? ""}
        addressCountry={user?.addressCountry ?? ""}
        roles={(user?.roles ?? []).map((r) => ({ roleName: r.role.name, branchName: r.branch?.name ?? "All branches" }))}
        loginEvents={loginEvents.map((e) => ({ id: e.id, method: e.method, createdAt: e.createdAt.toISOString() }))}
      />
    </main>
  );
}
