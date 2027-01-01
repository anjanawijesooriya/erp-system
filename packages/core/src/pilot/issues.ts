import { and, desc, eq, isNull, or } from "drizzle-orm";
import { z } from "zod";
import { db } from "@erp/db";
import { pilotIssues } from "@erp/db/schema";

export const issueInput = z.object({
  branchId: z.string().uuid().optional(),
  title: z.string().min(1).max(200),
  description: z.string().max(2000).optional(),
  severity: z.enum(["low", "medium", "high", "critical"]).default("medium"),
});
export type IssueInput = z.infer<typeof issueInput>;

export async function reportIssue(tenantId: string, userId: string, input: IssueInput) {
  const [row] = await db
    .insert(pilotIssues)
    .values({
      tenantId,
      branchId: input.branchId,
      title: input.title,
      description: input.description,
      severity: input.severity,
      reportedByUserId: userId,
    })
    .returning();
  return row;
}

export async function listIssues(tenantId: string, branchId?: string) {
  return db.query.pilotIssues.findMany({
    where: branchId
      ? and(eq(pilotIssues.tenantId, tenantId), or(eq(pilotIssues.branchId, branchId), isNull(pilotIssues.branchId)))
      : eq(pilotIssues.tenantId, tenantId),
    orderBy: [desc(pilotIssues.createdAt)],
    with: { branch: true, reportedBy: true },
  });
}

export async function getIssue(tenantId: string, issueId: string) {
  return db.query.pilotIssues.findFirst({
    where: and(eq(pilotIssues.id, issueId), eq(pilotIssues.tenantId, tenantId)),
  });
}

export class InvalidIssueTransitionError extends Error {
  constructor(from: string) {
    super(
      from === "resolved"
        ? "Something went wrong — please refresh and try again."
        : `This issue is "${from.replace("_", " ")}" — only your platform admin can move it forward. Once it's resolved, you can confirm the fix or reopen it.`,
    );
    this.name = "InvalidIssueTransitionError";
  }
}

/**
 * Tenant side of the issue workflow: report it, then once an admin marks it
 * resolved, confirm the fix (closing it) or reopen it if it isn't actually
 * fixed. Every other transition (open -> in_progress -> resolved) belongs to
 * whoever is working the issue — see updateIssueStatusAsAdmin.
 */
export async function updateIssueStatus(tenantId: string, issueId: string, status: "open" | "closed") {
  const existing = await db.query.pilotIssues.findFirst({
    where: and(eq(pilotIssues.id, issueId), eq(pilotIssues.tenantId, tenantId)),
  });
  if (!existing) throw new Error("Issue not found");
  if (existing.status !== "resolved") {
    throw new InvalidIssueTransitionError(existing.status);
  }

  const [row] = await db
    .update(pilotIssues)
    .set({ status, resolvedAt: status === "closed" ? existing.resolvedAt : null })
    .where(and(eq(pilotIssues.id, issueId), eq(pilotIssues.tenantId, tenantId)))
    .returning();
  return row;
}

/** Cross-tenant — for the super-admin panel only, no tenant filter by design. */
export async function updateIssueStatusAsAdmin(
  issueId: string,
  status: "open" | "in_progress" | "resolved" | "closed",
) {
  const [row] = await db
    .update(pilotIssues)
    .set({ status, resolvedAt: status === "resolved" || status === "closed" ? new Date() : null })
    .where(eq(pilotIssues.id, issueId))
    .returning();
  return row;
}

/** Cross-tenant — for the super-admin panel only. */
export async function listAllIssues() {
  return db.query.pilotIssues.findMany({
    orderBy: [desc(pilotIssues.createdAt)],
    with: { branch: true, reportedBy: true, tenant: true },
    limit: 200,
  });
}
