-- bank_accounts gets the same RLS backstop as 0001_enable_rls.sql / 0035_enable_rls_verticals2.sql.

ALTER TABLE "bank_accounts" ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "bank_accounts"
  USING (tenant_id = current_setting('app.current_tenant_id', true)::uuid);
