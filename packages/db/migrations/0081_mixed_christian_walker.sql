ALTER TABLE "stock_adjustments" ADD COLUMN "trade_in_credit_amount" numeric(14, 2);--> statement-breakpoint
ALTER TABLE "stock_adjustments" ADD COLUMN "consumed_by_invoice_id" uuid;