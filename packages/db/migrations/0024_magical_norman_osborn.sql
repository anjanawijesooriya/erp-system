CREATE TYPE "public"."billing_cycle" AS ENUM('monthly', 'lifetime');--> statement-breakpoint
ALTER TABLE "subscriptions" ADD COLUMN "billing_cycle" "billing_cycle" DEFAULT 'monthly' NOT NULL;