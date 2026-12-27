export interface ReportTile {
  title: string;
  description: string;
  /** Omitted when nothing in Nexora covers this yet — shown as "Coming soon" rather than a dead link. */
  href?: string;
}

export interface ReportCategory {
  category: string;
  reports: ReportTile[];
}

export const ADVANCE_REPORT_GENERATION: ReportTile = {
  title: "Advance Report Generation",
  description: "Build an ad-hoc report: pick a data source, date range and columns, then export.",
  href: "/reports/builder",
};

export const BASIC_REPORT_CATEGORIES: ReportCategory[] = [
  {
    category: "Sales Reports",
    reports: [
      { title: "Invoice Detail Report", description: "Full invoice records with payment status.", href: "/sales/invoices" },
      { title: "Monthly Sales Report", description: "Month-over-month sales performance.", href: "/dashboard" },
      { title: "Sales & Returns Report", description: "Sales alongside returns over a date range.", href: "/sales/returns" },
      { title: "Daily Sales Report", description: "Calendar view of daily sales totals." },
      { title: "Daily Item-Wise Sales Report", description: "Per-product quantity and revenue for one day.", href: "/reports/daily-item-sales" },
    ],
  },
  {
    category: "Financial Reports",
    reports: [
      { title: "Profit & Loss", description: "Revenue, expenses, and net profit for a period.", href: "/accounting/reports#profit-and-loss" },
      { title: "Earning Report", description: "Income by category and payment method." },
      { title: "Expenses Report", description: "All recorded business expenditures.", href: "/accounting/expenses" },
      { title: "Business Log Book", description: "Daily audit trail of user activity and transactions." },
    ],
  },
  {
    category: "Customer Reports",
    reports: [{ title: "Customer Report", description: "Customer directory, invoiced, paid and outstanding.", href: "/customers" }],
  },
  {
    category: "Inventory Reports",
    reports: [
      { title: "Stock Report", description: "Current stock levels and valuation.", href: "/reports" },
      { title: "Product Report", description: "Cataloged items, stock and pricing.", href: "/products" },
      { title: "Price Change Analysis Report", description: "Historical price and cost adjustments." },
    ],
  },
  {
    category: "Supplier Reports",
    reports: [
      { title: "Supplier Report", description: "Supplier directory, purchases and payables.", href: "/suppliers" },
      { title: "Purchase Order Report", description: "Purchase orders, values and statuses.", href: "/purchasing/orders" },
      { title: "GRN Report", description: "Goods received from suppliers.", href: "/purchasing/grn" },
    ],
  },
];

export const ADVANCED_REPORT_CATEGORIES: ReportCategory[] = [
  {
    category: "Invoice Reports",
    reports: [
      { title: "Invoice Item Report", description: "Itemized breakdown of every product sold.", href: "/sales/invoices" },
      { title: "Invoice Outstanding Report", description: "Unpaid and partially paid invoices, aged.", href: "/sales/receivables" },
      { title: "Installment Payment Report", description: "Installment-based invoices and due dates." },
      { title: "Category / Brand Sales Report", description: "Sales grouped by category, sub-category or brand." },
      { title: "Promotion Utilization Report", description: "Promotional campaign redemptions and discounts." },
      { title: "Ref-Wise Sales Tracking", description: "Per-salesperson performance and collections." },
    ],
  },
  {
    category: "Financial & Accounting",
    reports: [
      { title: "Payment Reports", description: "Full audit trail of payments received and made.", href: "/reports/payments" },
      { title: "Cashier Sales Summary", description: "Sales breakdown by cashier and payment method." },
      { title: "Return Reports", description: "Aggregate return activity across sales and purchases.", href: "/sales/returns" },
      { title: "Cash on Delivery (COD) Report", description: "Outstanding COD transaction payments." },
    ],
  },
  {
    category: "Stock & Inventory",
    reports: [
      { title: "Stock Detail Report", description: "Item-level stock with purchase price history.", href: "/reports" },
      { title: "Warehouse Stock Report", description: "Cross-warehouse stock distribution.", href: "/reports" },
      { title: "Stock Variance Report", description: "Physical counts vs. system stock.", href: "/inventory/counts" },
      { title: "Damage Stock Report", description: "Quarantined damaged inventory and loss." },
      { title: "Warehouse Transfer Report", description: "Stock transfers between warehouses.", href: "/inventory/transfers" },
      { title: "GRN Report", description: "Goods received, mapped by supplier.", href: "/purchasing/grn" },
      { title: "Stock Card", description: "Per-item ledger with running balance.", href: "/reports/stock-card" },
      { title: "Serial / IMEI Report", description: "Serialized item lifecycle tracking." },
      { title: "Returnable Item Deposit Report", description: "Security deposits on returnable items.", href: "/sales/deposits" },
      { title: "Restocking Reports", description: "Products below reorder level." },
    ],
  },
  {
    category: "Customer & People",
    reports: [
      { title: "Customer Return Report", description: "Customer-initiated returns and refunds.", href: "/sales/returns" },
      { title: "User Reports", description: "Staff sales and activity performance." },
    ],
  },
  {
    category: "Operations",
    reports: [
      { title: "Manufacturing Reports", description: "Production jobs, materials and output.", href: "/manufacturing/production" },
      { title: "Service Jobs Report", description: "Service job charges, parts and technicians.", href: "/sales/service-jobs" },
      { title: "Route History Report", description: "Distribution route and field collection history." },
    ],
  },
];
