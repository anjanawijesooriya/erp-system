-- custom_field_definitions gets the same RLS backstop as 0001_enable_rls.sql.

ALTER TABLE "custom_field_definitions" ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "custom_field_definitions"
  USING (tenant_id = current_setting('app.current_tenant_id', true)::uuid);
