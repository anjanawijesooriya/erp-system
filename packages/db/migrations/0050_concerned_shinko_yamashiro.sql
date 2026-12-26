CREATE TYPE "public"."product_item_type" AS ENUM('stock', 'service');--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "item_type" "product_item_type" DEFAULT 'stock' NOT NULL;