import { listAccountantsForTenant } from "@erp/core/accountant-portal";
import { can, PERMISSIONS } from "@erp/core/rbac";
import { PageHeader, Card, EmptyState } from "@erp/ui/card";
import { Badge } from "@erp/ui/badge";
import { requireSession } from "@/lib/session";
import { ModuleGate } from "@/components/module-gate";
import { WalletIcon } from "@/components/icons";
import { InviteAccountantForm } from "./invite-form";
import { UnlinkAccountantButton } from "./unlink-button";
import { AccountantAccessSelect } from "./access-select";

function initialsOf(name: string) {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) return (parts[0]![0] + parts[1]![0]).toUpperCase();
  return name.slice(0, 2).toUpperCase();
}

const AVATAR_TONES = ["bg-brand-700", "bg-success-600", "bg-warning-600", "bg-info-600", "bg-slate-500", "bg-danger-600"];
function avatarToneFor(id: string) {
  let hash = 0;
  for (let i = 0; i < id.length; i++) hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  return AVATAR_TONES[hash % AVATAR_TONES.length];
}

export default async function AccountantsSettingsPage() {
  const { tenantId, userId } = await requireSession();
  const [links, canManage] = await Promise.all([
    listAccountantsForTenant(tenantId),
    can(userId, PERMISSIONS.TENANT_SETTINGS_MANAGE),
  ]);

  return (
    <ModuleGate tenantId={tenantId} moduleKey="accountant_portal">
      <main className="mx-auto max-w-4xl p-8">
        <PageHeader
          title="Linked accountants"
          description={
            "An accountant you invite here signs in separately at /accountant/login, and can switch between every company that's invited them from one dashboard."
          }
          icon={<WalletIcon className="h-5 w-5" />}
        />

        {canManage && (
          <div className="mb-6">
            <InviteAccountantForm />
          </div>
        )}

        {links.length === 0 ? (
          <Card>
            <EmptyState icon={<WalletIcon className="h-5 w-5" />} title="No accountants linked yet." description="Invite one above to give them view-only access to your books." />
          </Card>
        ) : (
          <Card className="overflow-hidden">
            <div className="border-b border-slate-100 px-5 py-4">
              <h3 className="text-sm font-semibold text-slate-900">Linked accountants</h3>
            </div>
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">Accountant</th>
                  <th className="px-4 py-2.5">Invited</th>
                  <th className="px-4 py-2.5">Access</th>
                  {canManage && <th className="px-4 py-2.5" />}
                </tr>
              </thead>
              <tbody>
                {links.map((l) => (
                  <tr key={l.accountantId} className="border-t border-slate-100 transition-colors hover:bg-slate-50/70">
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-2.5">
                        <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white ${avatarToneFor(l.accountantId)}`}>
                          {initialsOf(l.accountant.name)}
                        </span>
                        <div>
                          <div className="font-semibold text-slate-900">{l.accountant.name}</div>
                          <div className="text-xs text-slate-400">{l.accountant.email}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-2.5 text-slate-600">{new Date(l.createdAt).toLocaleDateString()}</td>
                    <td className="px-4 py-2.5">
                      {canManage ? (
                        <AccountantAccessSelect accountantId={l.accountantId} canPostJournals={l.canPostJournals} />
                      ) : (
                        <Badge tone={l.canPostJournals ? "sky" : "slate"}>{l.canPostJournals ? "Can post journals" : "View only"}</Badge>
                      )}
                    </td>
                    {canManage && (
                      <td className="px-4 py-2.5 text-right">
                        <UnlinkAccountantButton accountantId={l.accountantId} />
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        )}
      </main>
    </ModuleGate>
  );
}
