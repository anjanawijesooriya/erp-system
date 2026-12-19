import * as React from "react";
import { cn } from "./cn";
import { Card, EmptyState } from "./card";

export interface DataTableColumn<T> {
  key: string;
  header: React.ReactNode;
  /** Defaults to "left"; use "right" for numeric columns, "center" for badges/icons. */
  align?: "left" | "right" | "center";
  /** Hide on narrow viewports — for columns that are nice-to-have but not essential (e.g. "Signed up"). */
  hideBelow?: "sm" | "md" | "lg";
  className?: string;
  render: (row: T) => React.ReactNode;
}

export interface DataTableProps<T> {
  columns: DataTableColumn<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  onRowClick?: (row: T) => void;
  /** Shown instead of the table when `rows` is empty. */
  emptyIcon?: React.ReactNode;
  emptyTitle?: string;
  emptyDescription?: string;
  /** Optional heading rendered above the table, inside the same card (e.g. "Recent entries"). */
  title?: string;
  /** Rendered below the rows, inside the card — typically a <Pagination />. */
  footer?: React.ReactNode;
  className?: string;
}

const ALIGN_CLASS: Record<"left" | "right" | "center", string> = {
  left: "text-left",
  right: "text-right",
  center: "text-center",
};

const HIDE_CLASS: Record<"sm" | "md" | "lg", string> = {
  sm: "hidden sm:table-cell",
  md: "hidden md:table-cell",
  lg: "hidden lg:table-cell",
};

/**
 * The shared list-table look used across admin/reports/document-list pages:
 * a sticky header so long lists stay orientable while scrolling, a hover
 * highlight per row, right/center-alignable columns, and a built-in empty
 * state — so individual pages stop hand-rolling <table> markup and drift
 * out of sync with each other's density/spacing.
 */
export function DataTable<T>({
  columns,
  rows,
  rowKey,
  onRowClick,
  emptyIcon,
  emptyTitle = "Nothing here yet.",
  emptyDescription,
  title,
  footer,
  className,
}: DataTableProps<T>) {
  if (rows.length === 0) {
    return (
      <Card className={className}>
        <EmptyState icon={emptyIcon} title={emptyTitle} description={emptyDescription} />
      </Card>
    );
  }

  return (
    <Card className={cn("overflow-hidden", className)}>
      {title && (
        <div className="border-b border-slate-100 px-5 py-4">
          <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
        </div>
      )}
      <div className="max-h-[70vh] overflow-auto">
        <table className="w-full border-collapse text-left text-sm">
          <thead className="sticky top-0 z-10 bg-slate-50 text-xs uppercase tracking-wide text-slate-500 shadow-[inset_0_-1px_0_theme(colors.slate.200)]">
            <tr>
              {columns.map((col) => (
                <th
                  key={col.key}
                  className={cn(
                    "whitespace-nowrap px-4 py-2.5 font-semibold",
                    ALIGN_CLASS[col.align ?? "left"],
                    col.hideBelow && HIDE_CLASS[col.hideBelow],
                  )}
                >
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr
                key={rowKey(row)}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                className={cn(
                  "border-t border-slate-100 transition-colors",
                  onRowClick ? "cursor-pointer hover:bg-slate-50" : "hover:bg-slate-50/60",
                )}
              >
                {columns.map((col) => (
                  <td
                    key={col.key}
                    className={cn(
                      "px-4 py-2.5 align-top",
                      ALIGN_CLASS[col.align ?? "left"],
                      col.hideBelow && HIDE_CLASS[col.hideBelow],
                      col.className,
                    )}
                  >
                    {col.render(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {footer}
    </Card>
  );
}
