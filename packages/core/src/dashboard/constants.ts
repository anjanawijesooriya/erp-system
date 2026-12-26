/**
 * The dashboard's customizable widgets. Order here is the default order;
 * a user's dashboard_widget_preferences row overrides visible/sortOrder
 * per widget. Kept as a plain constant (no db import) so client components
 * can import it directly.
 */
export const DASHBOARD_WIDGET_KEYS = [
  "todays_sales",
  "total_customers",
  "total_suppliers",
  "todays_grns",
  "receivables",
  "stock_value",
  "sales_chart",
  "revenue_chart",
  "recent_invoices",
  "top_products",
  "customer_analytics",
  "due_payments",
  "supplier_credits",
  "daily_collection_chart",
  "monthly_sales_trend",
  "recent_activity",
  "cheques_clearance",
] as const;
export type DashboardWidgetKey = (typeof DASHBOARD_WIDGET_KEYS)[number];

export const DASHBOARD_WIDGET_LABELS: Record<DashboardWidgetKey, string> = {
  todays_sales: "Today's sales",
  total_customers: "Total customers",
  total_suppliers: "Total suppliers",
  todays_grns: "Today's GRNs",
  receivables: "Outstanding receivables",
  stock_value: "Stock value on hand",
  sales_chart: "Sales overview chart",
  revenue_chart: "Revenue vs expenses chart",
  recent_invoices: "Recent invoices",
  top_products: "Top selling products",
  customer_analytics: "Customer analytics",
  due_payments: "Due payments table",
  supplier_credits: "Supplier credits table",
  daily_collection_chart: "Daily collection chart",
  monthly_sales_trend: "Monthly sales trend",
  recent_activity: "Recent activity feed",
  cheques_clearance: "Cheques clearance table",
};
