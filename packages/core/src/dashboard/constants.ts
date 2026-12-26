/**
 * The dashboard's customizable widgets. Order here is the default order;
 * a user's dashboard_widget_preferences row overrides visible/sortOrder
 * per widget. Kept as a plain constant (no db import) so client components
 * can import it directly.
 */
export const DASHBOARD_WIDGET_KEYS = [
  "todays_sales",
  "total_customers",
  "receivables",
  "stock_value",
  "sales_chart",
  "revenue_chart",
  "recent_invoices",
] as const;
export type DashboardWidgetKey = (typeof DASHBOARD_WIDGET_KEYS)[number];

export const DASHBOARD_WIDGET_LABELS: Record<DashboardWidgetKey, string> = {
  todays_sales: "Today's sales",
  total_customers: "Total customers",
  receivables: "Outstanding receivables",
  stock_value: "Stock value on hand",
  sales_chart: "Sales overview chart",
  revenue_chart: "Revenue vs expenses chart",
  recent_invoices: "Recent invoices",
};
