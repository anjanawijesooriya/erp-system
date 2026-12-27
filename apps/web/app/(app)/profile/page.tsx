import { eq } from "drizzle-orm";
import { db } from "@erp/db";
import { users } from "@erp/db/schema";
import { PageHeader } from "@erp/ui/card";
import { requireSession } from "@/lib/session";
import { UsersIcon } from "@/components/icons";
import { ProfileForm } from "./profile-form";

export default async function ProfilePage() {
  const { userId, email } = await requireSession();
  const user = await db.query.users.findFirst({
    where: eq(users.id, userId),
    with: { roles: { with: { role: true, branch: true } } },
  });

  return (
    <main className="mx-auto max-w-2xl p-8">
      <PageHeader title="My profile" description="Your personal account details." icon={<UsersIcon className="h-5 w-5" />} />
      <ProfileForm
        name={user?.name ?? ""}
        email={email}
        roles={(user?.roles ?? []).map((r) => ({ roleName: r.role.name, branchName: r.branch?.name ?? "All branches" }))}
      />
    </main>
  );
}
