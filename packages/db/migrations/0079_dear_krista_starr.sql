ALTER TYPE "public"."payment_method" ADD VALUE 'gift_voucher';--> statement-breakpoint
ALTER TABLE "gift_vouchers" ADD COLUMN "branch_id" uuid;--> statement-breakpoint
ALTER TABLE "gift_vouchers" ADD COLUMN "issued_payment_method" "payment_method";--> statement-breakpoint
ALTER TABLE "gift_vouchers" ADD CONSTRAINT "gift_vouchers_branch_id_branches_id_fk" FOREIGN KEY ("branch_id") REFERENCES "public"."branches"("id") ON DELETE set null ON UPDATE no action;