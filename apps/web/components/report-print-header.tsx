import { eq } from "drizzle-orm";
import { db } from "@erp/db";
import { tenants } from "@erp/db/schema";
import { getDocumentBranding } from "@erp/core/tenants";
import { requireSession } from "@/lib/session";

/**
 * A standard letterhead shown only when printing (`hidden print:block`) —
 * company name/logo, report title, and a generated-at timestamp — so a
 * printed report looks like a document, not a screenshot of the screen
 * with its filter form and buttons still showing.
 */
export async function ReportPrintHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  const { tenantId } = await requireSession();
  const [branding, tenant] = await Promise.all([
    getDocumentBranding(tenantId),
    db.query.tenants.findFirst({ where: eq(tenants.id, tenantId) }),
  ]);

  return (
    <div className="hidden print:block">
      <div className="flex items-start justify-between pb-4" style={{ borderBottom: `3px solid ${branding.primaryColor}` }}>
        <div>
          <p className="text-lg font-semibold text-slate-900">{tenant?.name}</p>
          {branding.companyAddress && <p className="mt-0.5 text-sm text-slate-500">{branding.companyAddress}</p>}
          {(branding.companyPhone || branding.companyEmail) && (
            <p className="text-sm text-slate-500">
              {branding.companyPhone}
              {branding.companyPhone && branding.companyEmail ? " · " : ""}
              {branding.companyEmail}
            </p>
          )}
        </div>
        {branding.logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={branding.logoUrl} alt="Logo" className="h-12 max-w-[160px] object-contain" />
        ) : (
          <div
            className="flex h-12 w-12 items-center justify-center rounded-lg text-base font-bold text-white"
            style={{ backgroundColor: branding.primaryColor }}
          >
            {(tenant?.name ?? "?").charAt(0).toUpperCase()}
          </div>
        )}
      </div>
      <div className="mb-4 mt-4 flex items-end justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900">{title}</h1>
          {subtitle && <p className="text-sm text-slate-500">{subtitle}</p>}
        </div>
        <p className="text-xs text-slate-400">Generated {new Date().toLocaleString()}</p>
      </div>
    </div>
  );
}

/** A closing line for the printed page — pair with ReportPrintHeader. */
export function ReportPrintFooter() {
  return (
    <p className="mt-6 hidden border-t border-slate-200 pt-3 text-center text-xs text-slate-400 print:block">
      Nexora ERP — for your browser's own date/URL footer, turn off "Headers and footers" in the print dialog's More settings.
    </p>
  );
}
