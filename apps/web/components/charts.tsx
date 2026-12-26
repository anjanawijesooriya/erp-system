"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

const AXIS_STYLE = { fontSize: 12, fill: "#64748b" };
const TOOLTIP_STYLE = {
  contentStyle: { borderRadius: 10, border: "1px solid #e2e8f0", fontSize: 13, boxShadow: "0 4px 12px rgba(0,0,0,0.06)" },
  labelStyle: { color: "#334155", fontWeight: 600 },
};

function formatMoney(value: number) {
  return `LKR ${value.toLocaleString(undefined, { maximumFractionDigits: 0 })}`;
}

const MONTH_LABELS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function formatAxisTick(value: number) {
  if (Math.abs(value) >= 1000) return `${(value / 1000).toLocaleString(undefined, { maximumFractionDigits: 1 })}k`;
  return value.toLocaleString();
}

export function SalesTrendChart({ data }: { data: { day: string; totalSales: number }[] }) {
  const formatted = data.map((d) => ({ ...d, label: d.day.slice(5) }));
  return (
    <ResponsiveContainer width="100%" height={220}>
      <BarChart data={formatted} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
        <XAxis dataKey="label" tick={AXIS_STYLE} axisLine={false} tickLine={false} />
        <YAxis tick={AXIS_STYLE} axisLine={false} tickLine={false} width={48} tickFormatter={formatAxisTick} />
        <Tooltip {...TOOLTIP_STYLE} formatter={(v) => formatMoney(Number(v))} />
        <Bar dataKey="totalSales" name="Sales" fill="#6366f1" radius={[6, 6, 0, 0]} maxBarSize={28} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function RevenueExpenseChart({ data }: { data: { month: string; revenue: number; expenses: number }[] }) {
  const formatted = data.map((d) => ({ ...d, label: MONTH_LABELS[Number(d.month.slice(5, 7)) - 1] }));
  return (
    <ResponsiveContainer width="100%" height={220}>
      <LineChart data={formatted} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
        <XAxis dataKey="label" tick={AXIS_STYLE} axisLine={false} tickLine={false} />
        <YAxis tick={AXIS_STYLE} axisLine={false} tickLine={false} width={48} tickFormatter={formatAxisTick} />
        <Tooltip {...TOOLTIP_STYLE} formatter={(v) => formatMoney(Number(v))} />
        <Line type="monotone" dataKey="revenue" name="Revenue" stroke="#10b981" strokeWidth={2.5} dot={false} />
        <Line type="monotone" dataKey="expenses" name="Expenses" stroke="#f43f5e" strokeWidth={2.5} dot={false} />
      </LineChart>
    </ResponsiveContainer>
  );
}

/** Income vs. expenses vs. net profit — net profit's bar is colored by sign (green = profit, rose = loss), same as revenue/expense above. */
export function ProfitLossSummaryChart({
  totalIncome,
  totalExpenses,
  netProfit,
}: {
  totalIncome: number;
  totalExpenses: number;
  netProfit: number;
}) {
  const data = [
    { label: "Income", value: totalIncome, tone: "#10b981" },
    { label: "Expenses", value: totalExpenses, tone: "#f43f5e" },
    { label: "Net profit", value: netProfit, tone: netProfit >= 0 ? "#10b981" : "#f43f5e" },
  ];
  return (
    <ResponsiveContainer width="100%" height={160}>
      <BarChart data={data} layout="vertical" margin={{ top: 4, right: 24, left: 0, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#e2e8f0" />
        <XAxis type="number" tick={AXIS_STYLE} axisLine={false} tickLine={false} tickFormatter={formatAxisTick} />
        <YAxis dataKey="label" type="category" tick={AXIS_STYLE} axisLine={false} tickLine={false} width={90} />
        <Tooltip {...TOOLTIP_STYLE} formatter={(v) => formatMoney(Number(v))} />
        <Bar dataKey="value" radius={[0, 6, 6, 0]} maxBarSize={28}>
          {data.map((d) => (
            <Cell key={d.label} fill={d.tone} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

/** Assets vs. liabilities vs. equity — these are identities, not good/bad, so each gets its own fixed categorical hue (never the income/expense green or rose). */
export function BalanceSheetSummaryChart({
  totalAssets,
  totalLiabilities,
  totalEquity,
}: {
  totalAssets: number;
  totalLiabilities: number;
  totalEquity: number;
}) {
  const data = [
    { label: "Assets", value: totalAssets, tone: "#4f46e5" },
    { label: "Liabilities", value: totalLiabilities, tone: "#f59e0b" },
    { label: "Equity", value: totalEquity, tone: "#0ea5e9" },
  ];
  return (
    <ResponsiveContainer width="100%" height={160}>
      <BarChart data={data} layout="vertical" margin={{ top: 4, right: 24, left: 0, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#e2e8f0" />
        <XAxis type="number" tick={AXIS_STYLE} axisLine={false} tickLine={false} tickFormatter={formatAxisTick} />
        <YAxis dataKey="label" type="category" tick={AXIS_STYLE} axisLine={false} tickLine={false} width={90} />
        <Tooltip {...TOOLTIP_STYLE} formatter={(v) => formatMoney(Number(v))} />
        <Bar dataKey="value" radius={[0, 6, 6, 0]} maxBarSize={28}>
          {data.map((d) => (
            <Cell key={d.label} fill={d.tone} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

export function DailyCollectionChart({ data }: { data: { day: string; cash: number; card: number; other: number }[] }) {
  const formatted = data.map((d) => ({ ...d, label: d.day.slice(5) }));
  return (
    <ResponsiveContainer width="100%" height={220}>
      <BarChart data={formatted} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
        <XAxis dataKey="label" tick={AXIS_STYLE} axisLine={false} tickLine={false} />
        <YAxis tick={AXIS_STYLE} axisLine={false} tickLine={false} width={48} tickFormatter={formatAxisTick} />
        <Tooltip {...TOOLTIP_STYLE} formatter={(v) => formatMoney(Number(v))} />
        <Bar dataKey="cash" name="Cash" stackId="collection" fill="#10b981" radius={[0, 0, 0, 0]} maxBarSize={28} />
        <Bar dataKey="card" name="Card" stackId="collection" fill="#6366f1" radius={[0, 0, 0, 0]} maxBarSize={28} />
        <Bar dataKey="other" name="Other" stackId="collection" fill="#f59e0b" radius={[6, 6, 0, 0]} maxBarSize={28} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function MonthlySalesTrendChart({ data }: { data: { month: string; totalSales: number }[] }) {
  const formatted = data.map((d) => ({ ...d, label: MONTH_LABELS[Number(d.month.slice(5, 7)) - 1] }));
  return (
    <ResponsiveContainer width="100%" height={220}>
      <BarChart data={formatted} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
        <XAxis dataKey="label" tick={AXIS_STYLE} axisLine={false} tickLine={false} />
        <YAxis tick={AXIS_STYLE} axisLine={false} tickLine={false} width={48} tickFormatter={formatAxisTick} />
        <Tooltip {...TOOLTIP_STYLE} formatter={(v) => formatMoney(Number(v))} />
        <Bar dataKey="totalSales" name="Sales" fill="#0ea5e9" radius={[6, 6, 0, 0]} maxBarSize={28} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function TopProductsChart({ data }: { data: { productName: string; totalRevenue: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={220}>
      <BarChart data={data} layout="vertical" margin={{ top: 4, right: 16, left: 0, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#e2e8f0" />
        <XAxis type="number" tick={AXIS_STYLE} axisLine={false} tickLine={false} />
        <YAxis dataKey="productName" type="category" tick={AXIS_STYLE} axisLine={false} tickLine={false} width={110} />
        <Tooltip {...TOOLTIP_STYLE} formatter={(v) => formatMoney(Number(v))} />
        <Bar dataKey="totalRevenue" name="Revenue" fill="#4f46e5" radius={[0, 6, 6, 0]} maxBarSize={18} />
      </BarChart>
    </ResponsiveContainer>
  );
}
