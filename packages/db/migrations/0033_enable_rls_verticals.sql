-- loyalty_ledger_entries, appointments and delivery_routes get the same RLS
-- backstop as 0001_enable_rls.sql.

ALTER TABLE "loyalty_ledger_entries" ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "loyalty_ledger_entries"
  USING (tenant_id = current_setting('app.current_tenant_id', true)::uuid);

ALTER TABLE "appointments" ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "appointments"
  USING (tenant_id = current_setting('app.current_tenant_id', true)::uuid);

ALTER TABLE "delivery_routes" ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "delivery_routes"
  USING (tenant_id = current_setting('app.current_tenant_id', true)::uuid);
