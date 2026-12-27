import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@erp/db";
import { documentBranding } from "@erp/db/schema";

// An uploaded logo is stored inline as a data: URI (no external image host configured) —
// a plain http(s) URL is also accepted for anyone who prefers hosting it themselves.
const logoUrlSchema = z
  .string()
  .max(4_000_000, "Logo image is too large.")
  .refine((v) => /^https?:\/\//.test(v) || /^data:image\/(jpeg|png|webp|gif);base64,/.test(v), {
    message: "Logo must be an uploaded image or a hosted image URL.",
  });

export const documentBrandingInput = z.object({
  logoUrl: logoUrlSchema.optional().or(z.literal("")),
  primaryColor: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, "Must be a hex color like #4f46e5"),
  companyAddress: z.string().max(300).optional(),
  companyPhone: z.string().max(40).optional(),
  companyEmail: z.string().email().optional().or(z.literal("")),
  companyTaxId: z.string().max(80).optional(),
  bankDetails: z.string().max(500).optional(),
  termsNote: z.string().max(1000).optional(),
  footerNote: z.string().max(500).optional(),
});
export type DocumentBrandingInput = z.infer<typeof documentBrandingInput>;

const DEFAULTS = {
  logoUrl: null as string | null,
  primaryColor: "#4f46e5",
  companyAddress: null as string | null,
  companyPhone: null as string | null,
  companyEmail: null as string | null,
  companyTaxId: null as string | null,
  bankDetails: null as string | null,
  termsNote: null as string | null,
  footerNote: null as string | null,
};

/** Always returns a row, even if the tenant has never customized anything — callers never need to null-check every field. */
export async function getDocumentBranding(tenantId: string) {
  const row = await db.query.documentBranding.findFirst({ where: eq(documentBranding.tenantId, tenantId) });
  return row ?? { tenantId, ...DEFAULTS };
}

export async function upsertDocumentBranding(tenantId: string, input: DocumentBrandingInput) {
  const [row] = await db
    .insert(documentBranding)
    .values({
      tenantId,
      logoUrl: input.logoUrl || null,
      primaryColor: input.primaryColor,
      companyAddress: input.companyAddress || null,
      companyPhone: input.companyPhone || null,
      companyEmail: input.companyEmail || null,
      companyTaxId: input.companyTaxId || null,
      bankDetails: input.bankDetails || null,
      termsNote: input.termsNote || null,
      footerNote: input.footerNote || null,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: documentBranding.tenantId,
      set: {
        logoUrl: input.logoUrl || null,
        primaryColor: input.primaryColor,
        companyAddress: input.companyAddress || null,
        companyPhone: input.companyPhone || null,
        companyEmail: input.companyEmail || null,
        companyTaxId: input.companyTaxId || null,
        bankDetails: input.bankDetails || null,
        termsNote: input.termsNote || null,
        footerNote: input.footerNote || null,
        updatedAt: new Date(),
      },
    })
    .returning();
  return row;
}
