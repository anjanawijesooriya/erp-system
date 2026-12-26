-- service_jobs, estimates, gift_vouchers, costing_projects,
-- multi_option_quotes and shipments get the same RLS backstop as
-- 0001_enable_rls.sql. multi_option_quote_options has no tenant_id of its
-- own — it's reached only through its parent multi_option_quotes row, so
-- it relies on that row's RLS policy rather than a policy of its own.

ALTER TABLE "service_jobs" ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "service_jobs"
  USING (tenant_id = current_setting('app.current_tenant_id', true)::uuid);

ALTER TABLE "estimates" ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "estimates"
  USING (tenant_id = current_setting('app.current_tenant_id', true)::uuid);

ALTER TABLE "gift_vouchers" ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "gift_vouchers"
  USING (tenant_id = current_setting('app.current_tenant_id', true)::uuid);

ALTER TABLE "costing_projects" ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "costing_projects"
  USING (tenant_id = current_setting('app.current_tenant_id', true)::uuid);

ALTER TABLE "multi_option_quotes" ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "multi_option_quotes"
  USING (tenant_id = current_setting('app.current_tenant_id', true)::uuid);

ALTER TABLE "shipments" ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "shipments"
  USING (tenant_id = current_setting('app.current_tenant_id', true)::uuid);
