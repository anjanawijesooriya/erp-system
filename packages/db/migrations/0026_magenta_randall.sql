ALTER TABLE "channel_orders" ADD COLUMN "delivery_id" uuid;--> statement-breakpoint
ALTER TABLE "channel_orders" ADD COLUMN "invoice_id" uuid;--> statement-breakpoint
ALTER TABLE "channel_orders" ADD COLUMN "fulfillment_error" text;--> statement-breakpoint
ALTER TABLE "channel_orders" ADD CONSTRAINT "channel_orders_delivery_id_deliveries_id_fk" FOREIGN KEY ("delivery_id") REFERENCES "public"."deliveries"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "channel_orders" ADD CONSTRAINT "channel_orders_invoice_id_sales_invoices_id_fk" FOREIGN KEY ("invoice_id") REFERENCES "public"."sales_invoices"("id") ON DELETE set null ON UPDATE no action;