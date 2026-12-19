ALTER TABLE "journal_entries" ALTER COLUMN "created_by_user_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "journal_entries" ADD COLUMN "created_by_accountant_id" uuid;--> statement-breakpoint
ALTER TABLE "journal_entries" ADD COLUMN "created_by_accountant_email" text;--> statement-breakpoint
ALTER TABLE "journal_entries" ADD CONSTRAINT "journal_entries_created_by_accountant_id_accountants_id_fk" FOREIGN KEY ("created_by_accountant_id") REFERENCES "public"."accountants"("id") ON DELETE set null ON UPDATE no action;