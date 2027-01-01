import { listChannelOrders, listChannelProductLinks, listSalesChannels } from "@erp/core/ecommerce";
import { can, PERMISSIONS } from "@erp/core/rbac";
import { PageHeader } from "@erp/ui/card";
import { requireSession } from "@/lib/session";
import { ModuleGate } from "@/components/module-gate";
import { AccessRestricted } from "@/components/access-restricted";
import { StoreIcon } from "@/components/icons";
import { ChannelsClient } from "./channels-client";

export default async function ChannelsPage() {
  const { tenantId, userId } = await requireSession();
  if (!(await can(userId, PERMISSIONS.SALES_CHANNEL_MANAGE))) return <AccessRestricted />;
  const [channels, orders, canManage] = await Promise.all([
    listSalesChannels(tenantId),
    listChannelOrders(tenantId),
    can(userId, PERMISSIONS.SALES_CHANNEL_MANAGE),
  ]);

  const linksByChannel = new Map(
    await Promise.all(channels.map(async (c) => [c.id, await listChannelProductLinks(tenantId, c.id)] as const)),
  );

  const now = new Date();
  const channelRows = channels.map((c) => {
    const links = linksByChannel.get(c.id) ?? [];
    const ordersThisMonth = orders.filter((o) => {
      if (o.channelId !== c.id) return false;
      const d = new Date(o.createdAt);
      return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
    }).length;
    return {
      id: c.id,
      name: c.name,
      isActive: c.isActive,
      apiKey: c.apiKey,
      webhookSecret: c.webhookSecret,
      linkedProductCount: links.length,
      ordersThisMonth,
      links: links.map((l) => ({ id: l.id, sku: l.productVariant.sku, externalSku: l.externalSku })),
    };
  });

  const orderRows = orders.map((o) => ({
    id: o.id,
    channelName: o.channel.name,
    externalOrderId: o.externalOrderId,
    status: o.status,
    failureReason: o.failureReason,
    linkedOrderDoc: o.salesOrder?.docNumber ?? null,
    deliveryDoc: o.delivery?.docNumber ?? null,
    invoiceDoc: o.invoice?.docNumber ?? null,
    fulfillmentError: o.fulfillmentError,
    createdAt: o.createdAt instanceof Date ? o.createdAt.toISOString() : String(o.createdAt),
  }));

  return (
    <ModuleGate tenantId={tenantId} moduleKey="ecommerce">
      <main className="mx-auto max-w-5xl p-8">
        <PageHeader
          title="Sales channels"
          description="Connect external storefronts and keep product listings & stock in sync."
          icon={<StoreIcon className="h-5 w-5" />}
        />

        <ChannelsClient channels={channelRows} orders={orderRows} canManage={canManage} />
      </main>
    </ModuleGate>
  );
}
