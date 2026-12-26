import { pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { tenants } from "./tenants";

/**
 * One row per tenant — the printable-document template a shop controls
 * themselves (logo, accent color, letterhead details, tax/registration id,
 * bank/payment details, terms & conditions, footer note), applied by every
 * printed document view (invoice print, POS receipt). One consistent
 * template across document types, not a separate layout per document
 * type — covers the actual need without a full drag-and-drop designer.
 */
export const documentBranding = pgTable("document_branding", {
  tenantId: uuid("tenant_id")
    .primaryKey()
    .references(() => tenants.id, { onDelete: "cascade" }),
  logoUrl: text("logo_url"),
  primaryColor: text("primary_color").notNull().default("#4f46e5"),
  companyAddress: text("company_address"),
  companyPhone: text("company_phone"),
  companyEmail: text("company_email"),
  companyTaxId: text("company_tax_id"),
  bankDetails: text("bank_details"),
  termsNote: text("terms_note"),
  footerNote: text("footer_note"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
