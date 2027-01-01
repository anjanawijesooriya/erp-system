CREATE TYPE "public"."tenant_feature" AS ENUM('service_jobs', 'estimates', 'appointments', 'returnable_deposits', 'loyalty_program', 'gift_vouchers', 'project_costing', 'multi_option_quotes', 'route_distribution', 'courier_integrations');--> statement-breakpoint
CREATE TABLE "tenant_features" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"feature" "tenant_feature" NOT NULL,
	"enabled" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "tenant_features" ADD CONSTRAINT "tenant_features_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "tenant_features_tenant_feature_idx" ON "tenant_features" USING btree ("tenant_id","feature");