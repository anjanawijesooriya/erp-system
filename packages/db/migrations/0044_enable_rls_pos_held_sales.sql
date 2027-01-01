ALTER TABLE "pos_held_sales" ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "pos_held_sales" USING (tenant_id = current_setting('app.current_tenant_id', true)::uuid);
