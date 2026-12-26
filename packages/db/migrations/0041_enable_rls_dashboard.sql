-- dashboard_widget_preferences and notification_dismissals get the same
-- RLS backstop as 0001_enable_rls.sql.

ALTER TABLE "dashboard_widget_preferences" ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "dashboard_widget_preferences"
  USING (tenant_id = current_setting('app.current_tenant_id', true)::uuid);

ALTER TABLE "notification_dismissals" ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "notification_dismissals"
  USING (tenant_id = current_setting('app.current_tenant_id', true)::uuid);
