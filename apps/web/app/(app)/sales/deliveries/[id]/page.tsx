import { notFound } from "next/navigation";
import Link from "next/link";
import { eq } from "drizzle-orm";
import { db } from "@erp/db";
import { tenants } from "@erp/db/schema";
import { getDelivery } from "@erp/core/sales";
import { getDocumentBranding } from "@erp/core/tenants";
import { requireSession } from "@/lib/session";
import { PrintButton } from "../../invoices/[id]/print-button";

export default async function DeliveryDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { tenantId } = await requireSession();

  const [delivery, branding, tenant] = await Promise.all([
    getDelivery(tenantId, id),
    getDocumentBranding(tenantId),
    db.query.tenants.findFirst({ where: eq(tenants.id, tenantId) }),
  ]);
  if (!delivery) notFound();

  const color = branding.primaryColor;

  return (
    <main className="mx-auto max-w-3xl p-8 print:max-w-none print:p-0">
      <div className="mb-4 flex items-center justify-between print:hidden">
        <Link href="/sales/deliveries" className="text-xs font-medium text-brand-700 hover:text-brand-800">
          ← Deliveries
        </Link>
        <PrintButton />
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm print:rounded-none print:border-0 print:shadow-none">
        <div className="flex items-start justify-between p-8" style={{ borderBottom: `3px solid ${color}` }}>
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
              style={{ backgroundColor: color }}
            >
              {(tenant?.name ?? "?").charAt(0).toUpperCase()}
            </div>
          )}
        </div>

        <div className="flex items-start justify-between p-8 pb-0">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Deliver to</p>
            <p className="mt-1 text-sm font-medium text-slate-900">{delivery.customer?.name}</p>
            {delivery.customer?.address && <p className="text-sm text-slate-500">{delivery.customer.address}</p>}
            {delivery.customer?.phone && <p className="text-sm text-slate-500">{delivery.customer.phone}</p>}
          </div>
          <div className="text-right">
            <p className="text-2xl font-semibold uppercase tracking-wide" style={{ color }}>
              Delivery note
            </p>
            <p className="mt-1 text-sm text-slate-500">{delivery.docNumber}</p>
            {delivery.invoice && <p className="text-xs text-slate-400">Invoice: {delivery.invoice.docNumber}</p>}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 p-8 text-sm">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Delivery date</p>
            <p className="mt-1 text-slate-900">{delivery.deliveryDate}</p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Warehouse</p>
            <p className="mt-1 text-slate-900">{delivery.warehouse?.name ?? "—"}</p>
          </div>
        </div>

        <div className="px-8">
          <table className="w-full text-left text-sm">
            <thead>
              <tr style={{ backgroundColor: `${color}1a` }}>
                <th className="rounded-l-lg px-3 py-2 font-medium" style={{ color }}>Item</th>
                <th className="px-3 py-2 font-medium" style={{ color }}>Batch</th>
                <th className="rounded-r-lg px-3 py-2 text-right font-medium" style={{ color }}>Qty</th>
              </tr>
            </thead>
            <tbody>
              {delivery.lines.map((l, i) => (
                <tr key={i} className="border-b border-slate-100">
                  <td className="px-3 py-2.5">
                    <p className="font-medium text-slate-900">
                      {l.productVariant?.product?.name}
                      {l.productVariant?.name && l.productVariant.name !== "Default" ? ` — ${l.productVariant.name}` : ""}
                    </p>
                    <p className="text-xs text-slate-400">{l.productVariant?.sku}</p>
                  </td>
                  <td className="px-3 py-2.5 text-slate-500">{l.batchNumber ?? "—"}</td>
                  <td className="px-3 py-2.5 text-right text-slate-600">{Number(l.qty).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {delivery.note && (
          <div className="border-t border-slate-100 px-8 py-4 text-sm text-slate-500">{delivery.note}</div>
        )}

        <div className="grid grid-cols-2 gap-4 border-t border-slate-100 p-8 text-sm">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Delivered by</p>
            <div className="mt-6 border-t border-slate-300 pt-1 text-xs text-slate-400">Signature</div>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Received by</p>
            <div className="mt-6 border-t border-slate-300 pt-1 text-xs text-slate-400">Signature</div>
          </div>
        </div>

        <div className="border-t border-slate-100 px-8 py-3 text-center text-[11px] text-slate-400">Powered by Nexora Technologies</div>
      </div>
    </main>
  );
}
