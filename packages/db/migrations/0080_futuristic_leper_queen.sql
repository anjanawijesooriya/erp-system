ALTER TABLE "sales_invoices" ADD COLUMN "project_id" uuid;--> statement-breakpoint
ALTER TABLE "journal_entries" ADD COLUMN "project_id" uuid;--> statement-breakpoint
ALTER TABLE "journal_entries" ADD CONSTRAINT "journal_entries_project_id_costing_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."costing_projects"("id") ON DELETE set null ON UPDATE no action;