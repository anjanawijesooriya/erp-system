ALTER TABLE "courier_integrations" ADD COLUMN "account_number" text;--> statement-breakpoint
ALTER TABLE "courier_integrations" ADD COLUMN "sandbox_mode" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "courier_integrations" ADD COLUMN "shipper_name" text;--> statement-breakpoint
ALTER TABLE "courier_integrations" ADD COLUMN "shipper_phone" text;--> statement-breakpoint
ALTER TABLE "courier_integrations" ADD COLUMN "shipper_email" text;--> statement-breakpoint
ALTER TABLE "courier_integrations" ADD COLUMN "shipper_address_line" text;--> statement-breakpoint
ALTER TABLE "courier_integrations" ADD COLUMN "shipper_city" text;--> statement-breakpoint
ALTER TABLE "courier_integrations" ADD COLUMN "shipper_postal_code" text;--> statement-breakpoint
ALTER TABLE "courier_integrations" ADD COLUMN "shipper_country_code" text;