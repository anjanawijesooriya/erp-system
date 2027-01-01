CREATE TYPE "public"."courier_provider" AS ENUM('manual', 'fardar', 'koombiyo', 'dhl');--> statement-breakpoint
ALTER TYPE "public"."payment_method" ADD VALUE 'cod';--> statement-breakpoint
CREATE TABLE "courier_integrations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"provider" "courier_provider" NOT NULL,
	"enabled" boolean DEFAULT false NOT NULL,
	"client_id" text,
	"api_key" text,
	"default_parcel_weight_kg" numeric(8, 2),
	"default_parcel_description" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "shipments" ADD COLUMN "invoice_id" uuid;--> statement-breakpoint
ALTER TABLE "shipments" ADD COLUMN "provider" "courier_provider" DEFAULT 'manual' NOT NULL;--> statement-breakpoint
ALTER TABLE "shipments" ADD COLUMN "destination_address" text;--> statement-breakpoint
ALTER TABLE "shipments" ADD COLUMN "customer_mobile" text;--> statement-breakpoint
ALTER TABLE "shipments" ADD COLUMN "cod_amount" numeric(14, 2);--> statement-breakpoint
ALTER TABLE "shipments" ADD COLUMN "cod_collected" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "courier_integrations" ADD CONSTRAINT "courier_integrations_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "courier_integrations_tenant_provider_idx" ON "courier_integrations" USING btree ("tenant_id","provider");--> statement-breakpoint
ALTER TABLE "shipments" ADD CONSTRAINT "shipments_invoice_id_sales_invoices_id_fk" FOREIGN KEY ("invoice_id") REFERENCES "public"."sales_invoices"("id") ON DELETE set null ON UPDATE no action;