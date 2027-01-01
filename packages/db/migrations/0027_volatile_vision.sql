ALTER TABLE "tenants" ADD COLUMN "daily_summary_email_enabled" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "tenants" ADD COLUMN "daily_summary_email" text;