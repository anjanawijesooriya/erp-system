ALTER TABLE "customers" ADD COLUMN "pricing_category" text DEFAULT 'retail' NOT NULL;--> statement-breakpoint
ALTER TABLE "customers" ADD COLUMN "customer_category" text;--> statement-breakpoint
ALTER TABLE "customers" ADD COLUMN "distribution_route" text;--> statement-breakpoint
ALTER TABLE "customers" ADD COLUMN "customer_index_number" text;--> statement-breakpoint
ALTER TABLE "customers" ADD COLUMN "default_discount_percent" numeric(5, 2) DEFAULT '0' NOT NULL;--> statement-breakpoint
ALTER TABLE "customers" ADD COLUMN "gps_lat" numeric(9, 6);--> statement-breakpoint
ALTER TABLE "customers" ADD COLUMN "gps_lng" numeric(9, 6);