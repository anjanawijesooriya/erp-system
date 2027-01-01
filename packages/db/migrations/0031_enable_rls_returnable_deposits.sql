-- returnable_deposits gets the same RLS backstop as 0001_enable_rls.sql.

ALTER TABLE "returnable_deposits" ENABLE ROW LEVEL SECURITY;

CREATE POLICY tenant_isolation ON "returnable_deposits"
  USING (tenant_id = current_setting('app.current_tenant_id', true)::uuid);
