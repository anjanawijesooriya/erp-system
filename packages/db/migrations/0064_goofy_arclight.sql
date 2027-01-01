ALTER TABLE "appointments" ADD COLUMN "branch_id" uuid;--> statement-breakpoint
ALTER TABLE "estimates" ADD COLUMN "branch_id" uuid;--> statement-breakpoint
ALTER TABLE "service_jobs" ADD COLUMN "branch_id" uuid;--> statement-breakpoint
ALTER TABLE "appointments" ADD CONSTRAINT "appointments_branch_id_branches_id_fk" FOREIGN KEY ("branch_id") REFERENCES "public"."branches"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "estimates" ADD CONSTRAINT "estimates_branch_id_branches_id_fk" FOREIGN KEY ("branch_id") REFERENCES "public"."branches"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "service_jobs" ADD CONSTRAINT "service_jobs_branch_id_branches_id_fk" FOREIGN KEY ("branch_id") REFERENCES "public"."branches"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
-- Backfill existing rows (created before branch tracking existed on these tables) to each tenant's Head Office branch.
UPDATE "appointments" a
SET "branch_id" = b.id
FROM "branches" b
WHERE b."tenant_id" = a."tenant_id" AND b."is_head_office" = true AND a."branch_id" IS NULL;--> statement-breakpoint
UPDATE "estimates" e
SET "branch_id" = b.id
FROM "branches" b
WHERE b."tenant_id" = e."tenant_id" AND b."is_head_office" = true AND e."branch_id" IS NULL;--> statement-breakpoint
UPDATE "service_jobs" sj
SET "branch_id" = b.id
FROM "branches" b
WHERE b."tenant_id" = sj."tenant_id" AND b."is_head_office" = true AND sj."branch_id" IS NULL;