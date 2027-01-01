ALTER TABLE "product_categories" ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "product_categories" USING (tenant_id = current_setting('app.current_tenant_id', true)::uuid);
