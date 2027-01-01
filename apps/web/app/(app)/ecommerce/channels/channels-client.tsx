"use client";

import { useState } from "react";
import { Card, EmptyState } from "@erp/ui/card";
import { Badge, type BadgeTone } from "@erp/ui/badge";
import { Sheet, DetailRow, DetailSection } from "@erp/ui/sheet";
import { PlusIcon, StoreIcon, ReceiptIcon } from "@/components/icons";
import { ChannelForm } from "./channel-form";
import { LinkProductForm } from "./link-product-form";
import { DeactivateChannelButton } from "./deactivate-button";
import { ReactivateChannelButton } from "./reactivate-button";

export interface ChannelRow {
  id: string;
  name: string;
  isActive: boolean;
  apiKey: string;
  webhookSecret: string;
  linkedProductCount: number;
  ordersThisMonth: number;
  links: { id: string; sku: string; externalSku: string }[];
}

export interface ChannelOrderRow {
  id: string;
  channelName: string;
  externalOrderId: string;
  status: "received" | "imported" | "failed";
  failureReason: string | null;
  linkedOrderDoc: string | null;
  deliveryDoc: string | null;
  invoiceDoc: string | null;
  fulfillmentError: string | null;
  createdAt: string;
}

const STATUS_TONE: Record<string, BadgeTone> = { received: "amber", imported: "accent", failed: "rose" };
const STATUS_LABEL: Record<string, string> = { received: "Awaiting fulfillment", imported: "Converted to order", failed: "Failed" };

export function ChannelsClient({ channels, orders, canManage }: { channels: ChannelRow[]; orders: ChannelOrderRow[]; canManage: boolean }) {
  const [createOpen, setCreateOpen] = useState(false);
  const [managing, setManaging] = useState<ChannelRow | null>(null);

  return (
    <>
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        {channels.map((c) => (
          <Card key={c.id} className="flex flex-col gap-3 p-5">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-brand-50 text-brand-700">
                  <StoreIcon className="h-4.5 w-4.5" />
                </span>
                <div className="text-[15px] font-bold text-slate-900">{c.name}</div>
              </div>
              <Badge tone={c.isActive ? "accent" : "slate"}>{c.isActive ? "Active" : "Inactive"}</Badge>
            </div>
            <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-sm text-slate-600">
              <span>Linked products</span>
              <span className="font-semibold text-slate-900">{c.linkedProductCount}</span>
            </div>
            <div className="flex items-center justify-between text-sm text-slate-600">
              <span>Orders this month</span>
              <span className="font-semibold text-slate-900">{c.ordersThisMonth}</span>
            </div>
            <button
              type="button"
              onClick={() => setManaging(c)}
              className="mt-1 h-9 rounded-lg border border-slate-300 bg-white text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50"
            >
              Manage channel
            </button>
          </Card>
        ))}

        {canManage && (
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="flex flex-col items-center justify-center gap-2.5 rounded-2xl border border-dashed border-slate-300 bg-white p-5 text-center transition-colors hover:border-brand-400 hover:bg-brand-50/30"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-slate-100 text-brand-700">
              <PlusIcon className="h-4.5 w-4.5" />
            </span>
            <span className="text-sm font-semibold text-brand-700">Connect a new channel</span>
          </button>
        )}
      </div>

      {channels.length === 0 && !canManage && (
        <Card>
          <EmptyState icon={<StoreIcon className="h-5 w-5" />} title="No sales channels yet." description="Ask an admin to connect one." />
        </Card>
      )}

      {orders.length === 0 ? (
        <Card>
          <EmptyState icon={<ReceiptIcon className="h-5 w-5" />} title="No channel orders yet." description="Orders pushed from a connected channel will show up here." />
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="border-b border-slate-100 px-5 py-4">
            <h3 className="text-sm font-semibold text-slate-900">Recent channel orders</h3>
          </div>
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-2.5">Order ref</th>
                <th className="px-4 py-2.5">Channel</th>
                <th className="px-4 py-2.5">Date</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5">Fulfillment</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.id} className="border-t border-slate-100 transition-colors hover:bg-slate-50/70">
                  <td className="px-4 py-2.5 font-medium text-brand-700">{o.externalOrderId}</td>
                  <td className="px-4 py-2.5 text-slate-900">{o.channelName}</td>
                  <td className="px-4 py-2.5 text-slate-600">{new Date(o.createdAt).toLocaleString()}</td>
                  <td className="px-4 py-2.5">
                    <Badge tone={STATUS_TONE[o.status]}>{STATUS_LABEL[o.status]}</Badge>
                    {o.failureReason && <div className="mt-0.5 text-xs text-danger-600">{o.failureReason}</div>}
                  </td>
                  <td className="px-4 py-2.5 text-xs text-slate-600">
                    {o.deliveryDoc && o.invoiceDoc ? (
                      <div className="space-y-0.5">
                        <div>Delivered: <span className="font-medium text-slate-900">{o.deliveryDoc}</span></div>
                        <div>Invoiced: <span className="font-medium text-slate-900">{o.invoiceDoc}</span></div>
                      </div>
                    ) : o.fulfillmentError ? (
                      <span className="text-warning-700">{o.fulfillmentError}</span>
                    ) : o.status === "imported" ? (
                      <span className="text-slate-400">Pending...</span>
                    ) : (
                      <span className="text-slate-300">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      <Sheet
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Connect a new channel"
        description="Connect an external storefront to keep product listings & stock in sync."
        icon={<StoreIcon className="h-4 w-4" />}
      >
        <ChannelForm onDone={() => setCreateOpen(false)} />
      </Sheet>

      <Sheet
        open={!!managing}
        onClose={() => setManaging(null)}
        title={managing?.name ?? ""}
        description="Channel integration details"
        icon={<StoreIcon className="h-4 w-4" />}
        width="md"
      >
        {managing && (
          <>
            <DetailSection title="Integration">
              <DetailRow label="Product feed" value={<code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">/api/ecommerce/feed/{managing.apiKey}</code>} />
              <DetailRow label="Order webhook" value={<code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">/api/ecommerce/webhook/{managing.apiKey}</code>} />
              <DetailRow label="Webhook secret" value={<code className="rounded bg-warning-50 px-1.5 py-0.5 text-xs text-warning-700">{managing.webhookSecret}</code>} />
            </DetailSection>
            <DetailSection title="Linked products">
              {canManage && (
                <div className="mb-3">
                  <LinkProductForm channelId={managing.id} />
                </div>
              )}
              {managing.links.length === 0 ? (
                <p className="text-sm text-slate-400">No products linked yet.</p>
              ) : (
                <div className="overflow-hidden rounded-lg border border-slate-200">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                      <tr>
                        <th className="px-3 py-2">Internal SKU</th>
                        <th className="px-3 py-2">Channel SKU</th>
                      </tr>
                    </thead>
                    <tbody>
                      {managing.links.map((l) => (
                        <tr key={l.id} className="border-t border-slate-100">
                          <td className="px-3 py-1.5">{l.sku}</td>
                          <td className="px-3 py-1.5">{l.externalSku}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </DetailSection>
            {canManage && (
              <div className="px-5 py-4">
                {managing.isActive ? (
                  <DeactivateChannelButton channelId={managing.id} />
                ) : (
                  <ReactivateChannelButton channelId={managing.id} />
                )}
              </div>
            )}
          </>
        )}
      </Sheet>
    </>
  );
}
