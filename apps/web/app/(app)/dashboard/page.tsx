import type { ReactNode } from "react";
import Link from "next/link";
import { eq } from "drizzle-orm";
import { db } from "@erp/db";
import { customers, suppliers, tenants } from "@erp/db/schema";
import { requireSession } from "@/lib/session";
import { getActiveBranch } from "@/lib/active-branch";
import { getStockValuation, getSalesByDay, getTopProducts, getMonthlySales, getDailyCollectionByMethod } from "@erp/core/reports";
import { getMonthlyRevenueExpense, listCheques } from "@erp/core/accounting";
import { listReceivablesAging, listSalesInvoices } from "@erp/core/sales";
import { listPayablesAging, listGrns } from "@erp/core/purchasing";
import { getCustomerDistribution } from "@erp/core/parties";
import { listWidgetPreferences, listRecentActivity, type DashboardWidgetKey } from "@erp/core/dashboard";
import { Card } from "@erp/ui/card";
import { Badge, toneForStatus } from "@erp/ui/badge";
import { RevenueExpenseChart, SalesTrendChart, TopProductsChart, DailyCollectionChart, MonthlySalesTrendChart } from "@/components/charts";
import { BillingBanner } from "@/components/billing-banner";
import { ReceiptIcon, UsersIcon, CreditCardIcon, TruckIcon, PackageIcon, WalletIcon, CogIcon } from "@/components/icons";

const QUICK_LINKS = [
  { href: "/sales/invoices", label: "New invoice", icon: ReceiptIcon, iconBg: "bg-brand-50", iconText: "text-brand-700" },
  { href: "/customers", label: "Add customer", icon: UsersIcon, iconBg: "bg-success-50", iconText: "text-success-700" },
  { href: "/sales/payments", label: "Record payment", icon: CreditCardIcon, iconBg: "bg-warning-50", iconText: "text-warning-700" },
  { href: "/purchasing/grn", label: "Add GRN", icon: TruckIcon, iconBg: "bg-danger-50", iconText: "text-danger-700" },
  { href: "/accounting/reports", label: "View reports", icon: PackageIcon, iconBg: "bg-info-50", iconText: "text-info-700" },
];

function daysAgo(n: number) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString().slice(0, 10);
}

function pctChange(current: number, previous: number): number | null {
  if (previous <= 0) return null;
  return ((current - previous) / previous) * 100;
}

function TrendChip({ value, flip = false }: { value: number | null; flip?: boolean }) {
  if (value === null) return null;
  const good = flip ? value <= 0 : value >= 0;
  return (
    <Badge tone={good ? "accent" : "rose"} className="rounded-md px-2 py-0.5">
      {value >= 0 ? "+" : ""}
      {value.toFixed(0)}%
    </Badge>
  );
}

export default async function DashboardPage() {
  const { tenantId, userId } = await requireSession();
  const activeBranch = await getActiveBranch(tenantId);
  const branchId = activeBranch?.isHeadOffice ? undefined : activeBranch?.id;
  const today = daysAgo(0);
  const yesterday = daysAgo(1);
  const fortnightAgo = daysAgo(13);
  const monthAgo = daysAgo(29);

  const [
    tenant,
    customerCount,
    newCustomerCount,
    supplierCount,
    salesByDay,
    monthlyFinancials,
    stockValuation,
    receivables,
    recentInvoices,
    widgetPrefs,
    topProducts,
    customerDistribution,
    payables,
    dailyCollection,
    monthlySales,
    recentActivity,
    cheques,
    grns,
  ] = await Promise.all([
    db.query.tenants.findFirst({ where: eq(tenants.id, tenantId) }),
    db.select().from(customers).where(eq(customers.tenantId, tenantId)).then((r) => r.length),
    db
      .select()
      .from(customers)
      .where(eq(customers.tenantId, tenantId))
      .then((rows) => rows.filter((c) => new Date(c.createdAt) >= new Date(monthAgo)).length),
    db.select().from(suppliers).where(eq(suppliers.tenantId, tenantId)).then((r) => r.length),
    getSalesByDay(tenantId, { from: fortnightAgo, to: today }, branchId),
    getMonthlyRevenueExpense(tenantId, 6, branchId),
    getStockValuation(tenantId, branchId),
    listReceivablesAging(tenantId, branchId),
    listSalesInvoices(tenantId, branchId),
    listWidgetPreferences(tenantId, userId),
    getTopProducts(tenantId, { from: monthAgo, to: today }, 5, branchId),
    getCustomerDistribution(tenantId),
    listPayablesAging(tenantId, branchId),
    getDailyCollectionByMethod(tenantId, { from: fortnightAgo, to: today }, branchId),
    getMonthlySales(tenantId, 12, branchId),
    listRecentActivity(tenantId, 10, branchId),
    listCheques(tenantId, branchId),
    listGrns(tenantId, branchId),
  ]);

  const todaysSales = salesByDay.find((d) => d.day === today);
  const yesterdaysSales = salesByDay.find((d) => d.day === yesterday);
  const salesTrend = pctChange(Number(todaysSales?.totalSales ?? 0), Number(yesterdaysSales?.totalSales ?? 0));

  const receivablesTotal = receivables.reduce((sum, r) => sum + Number(r.amountDue), 0);
  const stockSkuCount = new Set(stockValuation.rows.map((r) => r.productVariantId)).size;

  const salesChartData = salesByDay.map((d) => ({ day: d.day, totalSales: Number(d.totalSales) }));
  const payablesTotal = payables.reduce((sum, r) => sum + Number(r.amountDue), 0);
  const fortnightFromNow = new Date();
  fortnightFromNow.setDate(fortnightFromNow.getDate() + 14);
  const upcomingCheques = cheques.filter((c) => c.status === "pending" && new Date(c.chequeDate) <= fortnightFromNow);

  const todaysGrns = grns.filter((g) => g.receivedDate === today);
  const todaysGrnsTotal = todaysGrns.reduce(
    (sum, g) => sum + g.lines.reduce((lineSum, l) => lineSum + Number(l.receivedQty) * Number(l.unitCost), 0),
    0,
  );

  const now = new Date();
  const hour = now.getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const dateLabel = now.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long", year: "numeric" });

  const widgets: Record<DashboardWidgetKey, ReactNode> = {
    todays_sales: (
      <Card className="flex flex-col gap-2.5 p-[18px]">
        <div className="flex items-start justify-between">
          <span className="text-[12.5px] font-medium text-slate-500">Today&apos;s sales</span>
          <TrendChip value={salesTrend} />
        </div>
        <span className="text-[26px] font-semibold tracking-tight text-slate-900">{todaysSales?.invoiceCount ?? 0}</span>
        <span className="text-[12.5px] text-slate-400">{Number(todaysSales?.totalSales ?? 0).toLocaleString()} billed</span>
      </Card>
    ),
    total_customers: (
      <Card className="flex flex-col gap-2.5 p-[18px]">
        <div className="flex items-start justify-between">
          <span className="text-[12.5px] font-medium text-slate-500">Total customers</span>
          {newCustomerCount > 0 && <Badge tone="amber" className="rounded-md px-2 py-0.5">+{newCustomerCount}</Badge>}
        </div>
        <span className="text-[26px] font-semibold tracking-tight text-slate-900">{customerCount}</span>
        <span className="text-[12.5px] text-slate-400">Active accounts</span>
      </Card>
    ),
    total_suppliers: (
      <Card className="flex flex-col gap-2.5 p-[18px]">
        <div className="flex items-start justify-between">
          <span className="text-[12.5px] font-medium text-slate-500">Total suppliers</span>
        </div>
        <span className="text-[26px] font-semibold tracking-tight text-slate-900">{supplierCount}</span>
        <span className="text-[12.5px] text-slate-400">Active vendors</span>
      </Card>
    ),
    todays_grns: (
      <Card className="flex flex-col gap-2.5 p-[18px]">
        <div className="flex items-start justify-between">
          <span className="text-[12.5px] font-medium text-slate-500">Today&apos;s GRNs</span>
        </div>
        <span className="text-[26px] font-semibold tracking-tight text-slate-900">{todaysGrns.length}</span>
        <span className="text-[12.5px] text-slate-400">{todaysGrnsTotal.toLocaleString()} received</span>
      </Card>
    ),
    receivables: (
      <Card className="flex flex-col gap-2.5 p-[18px]">
        <div className="flex items-start justify-between">
          <span className="text-[12.5px] font-medium text-slate-500">Outstanding receivables</span>
          {receivables.length > 0 && <Badge tone="rose" className="rounded-md px-2 py-0.5">{receivables.length} due</Badge>}
        </div>
        <span className="text-[26px] font-semibold tracking-tight text-slate-900">{receivablesTotal.toLocaleString()}</span>
        <span className="text-[12.5px] text-slate-400">Across {new Set(receivables.map((r) => r.customerName)).size} customers</span>
      </Card>
    ),
    stock_value: (
      <Card className="flex flex-col gap-2.5 p-[18px]">
        <div className="flex items-start justify-between">
          <span className="text-[12.5px] font-medium text-slate-500">Stock value on hand</span>
          <Badge tone="sky" className="rounded-md px-2 py-0.5">{stockSkuCount} SKUs</Badge>
        </div>
        <span className="text-[26px] font-semibold tracking-tight text-slate-900">{Number(stockValuation.totalValue).toLocaleString()}</span>
        <span className="text-[12.5px] text-slate-400">At cost, all warehouses</span>
      </Card>
    ),
    sales_chart: (
      <Card className="flex flex-col gap-4 p-5">
        <div>
          <h3 className="text-[15px] font-semibold text-slate-900">Sales overview</h3>
          <span className="text-xs text-slate-400">Last 14 days, billed amount</span>
        </div>
        <SalesTrendChart data={salesChartData} />
      </Card>
    ),
    revenue_chart: (
      <Card className="flex flex-col gap-4 p-5">
        <div>
          <h3 className="text-[15px] font-semibold text-slate-900">Revenue vs expenses</h3>
          <span className="text-xs text-slate-400">Last 6 months, from the general ledger</span>
        </div>
        <RevenueExpenseChart data={monthlyFinancials} />
      </Card>
    ),
    recent_invoices: (
      <Card className="overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <h3 className="text-[15px] font-semibold text-slate-900">Recent invoices</h3>
          <Link href="/sales/invoices" className="text-sm font-semibold text-brand-700 hover:text-brand-800">
            View all →
          </Link>
        </div>
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-5 py-2.5">Invoice</th>
              <th className="px-5 py-2.5">Customer</th>
              <th className="px-5 py-2.5">Date</th>
              <th className="px-5 py-2.5 text-right">Amount</th>
              <th className="px-5 py-2.5">Status</th>
            </tr>
          </thead>
          <tbody>
            {recentInvoices.slice(0, 6).map((inv) => (
              <tr key={inv.id} className="border-t border-slate-100 transition-colors hover:bg-slate-50/70">
                <td className="px-5 py-2.5 font-semibold text-brand-700">{inv.docNumber}</td>
                <td className="px-5 py-2.5 text-slate-700">{inv.customer?.name}</td>
                <td className="px-5 py-2.5 text-slate-500">{inv.invoiceDate}</td>
                <td className="px-5 py-2.5 text-right font-medium text-slate-900">{Number(inv.totalAmount).toLocaleString()}</td>
                <td className="px-5 py-2.5">
                  <Badge tone={toneForStatus(inv.status)}>{inv.status.replace("_", " ")}</Badge>
                </td>
              </tr>
            ))}
            {recentInvoices.length === 0 && (
              <tr>
                <td colSpan={5} className="px-5 py-10 text-center text-slate-400">
                  No invoices yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </Card>
    ),
    top_products: (
      <Card className="flex flex-col gap-4 p-5">
        <div>
          <h3 className="text-[15px] font-semibold text-slate-900">Top products</h3>
          <span className="text-xs text-slate-400">By revenue, last 30 days</span>
        </div>
        {topProducts.length > 0 ? (
          <TopProductsChart data={topProducts.map((p) => ({ productName: p.productName, totalRevenue: Number(p.totalRevenue) }))} />
        ) : (
          <p className="py-8 text-center text-sm text-slate-400">No sales in this period yet.</p>
        )}
      </Card>
    ),
    customer_analytics: (
      <Card className="flex flex-col gap-3 p-5">
        <div>
          <h3 className="text-[15px] font-semibold text-slate-900">Customer analytics</h3>
          <span className="text-xs text-slate-400">Distribution by pricing category</span>
        </div>
        {customerDistribution.total > 0 ? (
          <div className="flex items-center gap-6">
            <div>
              <p className="text-2xl font-semibold text-slate-900">{customerDistribution.retail}</p>
              <p className="text-xs text-slate-500">Retail</p>
            </div>
            <div>
              <p className="text-2xl font-semibold text-slate-900">{customerDistribution.wholesale}</p>
              <p className="text-xs text-slate-500">Wholesale</p>
            </div>
            <div className="ml-auto h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full bg-brand-600"
                style={{ width: `${(customerDistribution.retail / customerDistribution.total) * 100}%` }}
              />
            </div>
          </div>
        ) : (
          <p className="py-8 text-center text-sm text-slate-400">No customer data available.</p>
        )}
      </Card>
    ),
    due_payments: (
      <Card className="overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div>
            <h3 className="text-[15px] font-semibold text-slate-900">Due payments</h3>
            <span className="text-xs text-slate-400">{receivables.length} customers with outstanding balance</span>
          </div>
          <Link href="/sales/receivables" className="text-sm font-semibold text-brand-700 hover:text-brand-800">
            View all →
          </Link>
        </div>
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-5 py-2.5">Customer</th>
              <th className="px-5 py-2.5">Invoice</th>
              <th className="px-5 py-2.5 text-right">Due</th>
              <th className="px-5 py-2.5">Days past due</th>
            </tr>
          </thead>
          <tbody>
            {receivables.slice(0, 6).map((r) => (
              <tr key={r.invoiceId} className="border-t border-slate-100 hover:bg-slate-50/70">
                <td className="px-5 py-2.5 text-slate-700">{r.customerName}</td>
                <td className="px-5 py-2.5 font-semibold text-brand-700">{r.docNumber}</td>
                <td className="px-5 py-2.5 text-right font-medium text-slate-900">{Number(r.amountDue).toLocaleString()}</td>
                <td className="px-5 py-2.5 text-slate-500">{r.daysPastDue > 0 ? `${r.daysPastDue}d` : "Not yet due"}</td>
              </tr>
            ))}
            {receivables.length === 0 && (
              <tr>
                <td colSpan={4} className="px-5 py-10 text-center text-slate-400">
                  No due payments.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </Card>
    ),
    supplier_credits: (
      <Card className="overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div>
            <h3 className="text-[15px] font-semibold text-slate-900">Supplier credits</h3>
            <span className="text-xs text-slate-400">Total owed: {payablesTotal.toLocaleString()}</span>
          </div>
          <Link href="/purchasing/payables" className="text-sm font-semibold text-brand-700 hover:text-brand-800">
            View all →
          </Link>
        </div>
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-5 py-2.5">Supplier</th>
              <th className="px-5 py-2.5">Invoice</th>
              <th className="px-5 py-2.5 text-right">Due</th>
            </tr>
          </thead>
          <tbody>
            {payables.slice(0, 6).map((p) => (
              <tr key={p.invoiceId} className="border-t border-slate-100 hover:bg-slate-50/70">
                <td className="px-5 py-2.5 text-slate-700">{p.supplierName}</td>
                <td className="px-5 py-2.5 font-semibold text-brand-700">{p.docNumber}</td>
                <td className="px-5 py-2.5 text-right font-medium text-slate-900">{Number(p.amountDue).toLocaleString()}</td>
              </tr>
            ))}
            {payables.length === 0 && (
              <tr>
                <td colSpan={3} className="px-5 py-10 text-center text-slate-400">
                  No supplier credit balances.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </Card>
    ),
    daily_collection_chart: (
      <Card className="flex flex-col gap-4 p-5">
        <div>
          <h3 className="text-[15px] font-semibold text-slate-900">Daily collection</h3>
          <span className="text-xs text-slate-400">Last 14 days, by payment method</span>
        </div>
        {dailyCollection.length > 0 ? (
          <DailyCollectionChart data={dailyCollection} />
        ) : (
          <p className="py-8 text-center text-sm text-slate-400">No payments collected in this period yet.</p>
        )}
      </Card>
    ),
    monthly_sales_trend: (
      <Card className="flex flex-col gap-4 p-5">
        <div>
          <h3 className="text-[15px] font-semibold text-slate-900">Monthly sales trend</h3>
          <span className="text-xs text-slate-400">Last 12 months</span>
        </div>
        <MonthlySalesTrendChart data={monthlySales} />
      </Card>
    ),
    recent_activity: (
      <Card className="flex flex-col gap-1 p-5">
        <h3 className="mb-2 text-[15px] font-semibold text-slate-900">Recent activity</h3>
        {recentActivity.length > 0 ? (
          <ul className="space-y-3">
            {recentActivity.map((e, i) => (
              <li key={i} className="flex items-start gap-3 text-sm">
                <span
                  className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${
                    e.kind === "invoice" ? "bg-brand-500" : e.kind === "customer" ? "bg-success-500" : "bg-warning-500"
                  }`}
                />
                <div>
                  <p className="text-slate-700">{e.label}</p>
                  <p className="text-xs text-slate-400">{new Date(e.at).toLocaleString()}</p>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="py-8 text-center text-sm text-slate-400">No recent activity.</p>
        )}
      </Card>
    ),
    cheques_clearance: (
      <Card className="overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div>
            <h3 className="text-[15px] font-semibold text-slate-900">Cheques clearance</h3>
            <span className="text-xs text-slate-400">{upcomingCheques.length} cheques due soon</span>
          </div>
          <Link href="/accounting/cheques" className="text-sm font-semibold text-brand-700 hover:text-brand-800">
            View all →
          </Link>
        </div>
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-5 py-2.5">Cheque #</th>
              <th className="px-5 py-2.5">Party</th>
              <th className="px-5 py-2.5">Date</th>
              <th className="px-5 py-2.5 text-right">Amount</th>
            </tr>
          </thead>
          <tbody>
            {upcomingCheques.slice(0, 6).map((c) => (
              <tr key={c.id} className="border-t border-slate-100 hover:bg-slate-50/70">
                <td className="px-5 py-2.5 font-semibold text-brand-700">{c.chequeNumber}</td>
                <td className="px-5 py-2.5 text-slate-700">{c.customer?.name ?? c.supplier?.name ?? "-"}</td>
                <td className="px-5 py-2.5 text-slate-500">{c.chequeDate}</td>
                <td className="px-5 py-2.5 text-right font-medium text-slate-900">{Number(c.amount).toLocaleString()}</td>
              </tr>
            ))}
            {upcomingCheques.length === 0 && (
              <tr>
                <td colSpan={4} className="px-5 py-10 text-center text-slate-400">
                  No nearby cheques.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </Card>
    ),
  };

  const visible = widgetPrefs.filter((w) => w.visible).map((w) => w.widgetKey);
  const kpiKeys: DashboardWidgetKey[] = [
    "todays_sales",
    "total_customers",
    "total_suppliers",
    "todays_grns",
    "receivables",
    "stock_value",
  ];
  const chartKeys: DashboardWidgetKey[] = [
    "sales_chart",
    "revenue_chart",
    "top_products",
    "daily_collection_chart",
    "monthly_sales_trend",
    "customer_analytics",
  ];
  const tableKeys: DashboardWidgetKey[] = ["due_payments", "supplier_credits", "recent_activity", "cheques_clearance"];
  const visibleKpis = visible.filter((k) => kpiKeys.includes(k));
  const visibleCharts = visible.filter((k) => chartKeys.includes(k));
  const visibleTables = visible.filter((k) => tableKeys.includes(k));
  const showRecentInvoices = visible.includes("recent_invoices");

  return (
    <main className="mx-auto max-w-6xl p-8">
      <BillingBanner />

      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[23px] font-semibold tracking-tight text-slate-900">
            {greeting}{tenant ? `, ${tenant.name}` : ""}
          </h1>
          <p className="mt-1 text-[13.5px] text-slate-500">
            Here&apos;s what&apos;s happening today, {dateLabel}
            {branchId && activeBranch ? ` — showing ${activeBranch.name}` : ""}.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge tone="accent" className="gap-1.5 rounded-full px-3 py-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-success-600" />
            Live
          </Badge>
          <Link
            href="/settings/dashboard"
            className="flex items-center gap-1.5 rounded-full border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
          >
            <CogIcon className="h-3.5 w-3.5" />
            Customize
          </Link>
        </div>
      </div>

      <section className="mb-6">
        <span className="mb-3 block text-xs font-bold uppercase tracking-wide text-slate-400">Quick actions</span>
        <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-5">
          {QUICK_LINKS.map((q) => (
            <Link
              key={q.href}
              href={q.href}
              className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-[18px] shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md"
            >
              <span className={`flex h-9 w-9 items-center justify-center rounded-[10px] ${q.iconBg} ${q.iconText}`}>
                <q.icon className="h-[19px] w-[19px]" />
              </span>
              <span className="text-[13.5px] font-semibold text-slate-900">{q.label}</span>
            </Link>
          ))}
        </div>
      </section>

      {visibleKpis.length > 0 && (
        <section className="mb-6 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          {visibleKpis.map((key) => <div key={key}>{widgets[key]}</div>)}
        </section>
      )}

      {visibleCharts.length > 0 && (
        <section className="mb-6 grid grid-cols-1 gap-3.5 lg:grid-cols-2">
          {visibleCharts.map((key) => <div key={key}>{widgets[key]}</div>)}
        </section>
      )}

      {showRecentInvoices && <div className="mb-6">{widgets.recent_invoices}</div>}

      {visibleTables.length > 0 && (
        <section className="mb-6 grid grid-cols-1 gap-3.5 lg:grid-cols-2">
          {visibleTables.map((key) => <div key={key}>{widgets[key]}</div>)}
        </section>
      )}
    </main>
  );
}
