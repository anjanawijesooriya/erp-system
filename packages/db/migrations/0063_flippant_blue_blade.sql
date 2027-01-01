ALTER TABLE "returnable_deposits" ADD COLUMN "branch_id" uuid;--> statement-breakpoint
ALTER TABLE "shipments" ADD COLUMN "branch_id" uuid;--> statement-breakpoint
ALTER TABLE "returnable_deposits" ADD CONSTRAINT "returnable_deposits_branch_id_branches_id_fk" FOREIGN KEY ("branch_id") REFERENCES "public"."branches"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shipments" ADD CONSTRAINT "shipments_branch_id_branches_id_fk" FOREIGN KEY ("branch_id") REFERENCES "public"."branches"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
-- Backfill existing rows (created before branch tracking existed on these tables) to each tenant's Head Office branch, matching where they were actually created.
UPDATE "returnable_deposits" rd
SET "branch_id" = b.id
FROM "branches" b
WHERE b."tenant_id" = rd."tenant_id" AND b."is_head_office" = true AND rd."branch_id" IS NULL;--> statement-breakpoint
UPDATE "shipments" s
SET "branch_id" = b.id
FROM "branches" b
WHERE b."tenant_id" = s."tenant_id" AND b."is_head_office" = true AND s."branch_id" IS NULL;