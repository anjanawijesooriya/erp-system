CREATE TYPE "public"."branch_stock_sync_mode" AS ENUM('none', 'sync_with_main', 'sync_all');--> statement-breakpoint
ALTER TABLE "branches" ADD COLUMN "stock_sync_mode" "branch_stock_sync_mode" DEFAULT 'none' NOT NULL;--> statement-breakpoint
ALTER TABLE "branches" ADD COLUMN "last_synced_at" timestamp with time zone;