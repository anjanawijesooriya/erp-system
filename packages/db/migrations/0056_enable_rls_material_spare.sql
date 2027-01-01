-- material_issues, supplier_material_issues and spare_part_requests get the
-- same RLS backstop as 0001_enable_rls.sql / 0035_enable_rls_verticals2.sql.
-- Their line tables (material_issue_lines, supplier_material_issue_lines)
-- have no tenant_id of their own — reached only through their parent row,
-- same as multi_option_quote_options.

ALTER TABLE "material_issues" ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "material_issues"
  USING (tenant_id = current_setting('app.current_tenant_id', true)::uuid);

ALTER TABLE "supplier_material_issues" ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "supplier_material_issues"
  USING (tenant_id = current_setting('app.current_tenant_id', true)::uuid);

ALTER TABLE "spare_part_requests" ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "spare_part_requests"
  USING (tenant_id = current_setting('app.current_tenant_id', true)::uuid);
