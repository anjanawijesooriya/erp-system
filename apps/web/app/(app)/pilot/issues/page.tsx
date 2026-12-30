import { listIssues } from "@erp/core/pilot";
import { PERMISSIONS, can, getUserAccessibleBranchIds } from "@erp/core/rbac";
import { PageHeader, Card, EmptyState, StatTile } from "@erp/ui/card";
import { Badge, type BadgeTone } from "@erp/ui/badge";
import { requireSession } from "@/lib/session";
import { getActiveBranchFilter } from "@/lib/active-branch";
import { getBranchOptions } from "@/lib/branch-options";
import { AlertTriangleIcon } from "@/components/icons";
import { ReportIssueForm } from "./report-form";
import { ResolutionActions } from "./status-select";

const SEVERITY_TONE: Record<string, BadgeTone> = {
  low: "slate",
  medium: "amber",
  high: "sky",
  critical: "rose",
};

const STATUS_TONE: Record<string, BadgeTone> = {
  open: "amber",
  in_progress: "sky",
  resolved: "accent",
  closed: "slate",
};

export default async function IssuesPage() {
  const { tenantId, userId } = await requireSession();
  const branchIds = await getUserAccessibleBranchIds(userId);
  const branchId = await getActiveBranchFilter(tenantId);
  const [issues, branches, canReport, canManage] = await Promise.all([
    listIssues(tenantId, branchId),
    getBranchOptions(tenantId, branchIds),
    can(userId, PERMISSIONS.ISSUE_REPORT),
    can(userId, PERMISSIONS.ISSUE_MANAGE),
  ]);

  const now = new Date();
  const open = issues.filter((i) => i.status === "open").length;
  const inProgress = issues.filter((i) => i.status === "in_progress").length;
  const critical = issues.filter((i) => i.severity === "critical" && i.status !== "resolved" && i.status !== "closed").length;
  const resolvedThisMonth = issues.filter((i) => {
    if (i.status !== "resolved" && i.status !== "closed") return false;
    const d = new Date(i.createdAt);
    return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
  }).length;

  return (
    <main className="mx-auto max-w-5xl p-8">
      <PageHeader
        title="Issues"
        description="Report a problem with the system, or triage what's been reported."
        icon={<AlertTriangleIcon className="h-5 w-5" />}
      />

      {canReport && (
        <div className="mb-6">
          <ReportIssueForm branches={branches} />
        </div>
      )}

      <div className="mb-6 grid grid-cols-2 gap-3.5 sm:grid-cols-4">
        <StatTile label="Open" value={open} tone="amber" />
        <StatTile label="In progress" value={inProgress} />
        <StatTile label="Critical" value={critical} tone="rose" />
        <StatTile label="Resolved this month" value={resolvedThisMonth} tone="accent" />
      </div>

      {issues.length === 0 ? (
        <Card>
          <EmptyState icon={<AlertTriangleIcon className="h-5 w-5" />} title="No issues reported." description="Report one above if something looks wrong." />
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-2.5">Title</th>
                <th className="px-4 py-2.5">Severity</th>
                <th className="px-4 py-2.5">Reported by</th>
                <th className="px-4 py-2.5">Date</th>
                <th className="px-4 py-2.5">Status</th>
              </tr>
            </thead>
            <tbody>
              {issues.map((i) => (
                <tr key={i.id} className="border-t border-slate-100 align-top transition-colors hover:bg-slate-50/70">
                  <td className="px-4 py-2.5">
                    <div className="font-medium text-slate-900">{i.title}</div>
                    {i.description && <div className="text-xs text-slate-500">{i.description}</div>}
                  </td>
                  <td className="px-4 py-2.5">
                    <Badge tone={SEVERITY_TONE[i.severity]}>{i.severity}</Badge>
                  </td>
                  <td className="px-4 py-2.5 text-slate-600">{i.reportedBy?.name}</td>
                  <td className="px-4 py-2.5 text-slate-600">{new Date(i.createdAt).toLocaleDateString()}</td>
                  <td className="px-4 py-2.5">
                    {canManage && i.status === "resolved" ? (
                      <ResolutionActions issueId={i.id} />
                    ) : (
                      <Badge tone={STATUS_TONE[i.status]}>{i.status.replace("_", " ")}</Badge>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </main>
  );
}
