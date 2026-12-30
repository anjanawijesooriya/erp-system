-- Backfill: every existing warehouse gets an access row for its own home
-- branch, so nothing changes for today's one-warehouse-per-branch setups —
-- sharing a warehouse with another branch is purely additive from here.
INSERT INTO "warehouse_branch_access" ("tenant_id", "warehouse_id", "branch_id")
SELECT "tenant_id", "id", "branch_id" FROM "warehouses"
ON CONFLICT DO NOTHING;

ALTER TABLE "warehouse_branch_access" ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "warehouse_branch_access"
  USING (tenant_id = current_setting('app.current_tenant_id', true)::uuid);
