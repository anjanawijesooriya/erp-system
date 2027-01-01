"use client";

import { DownloadIcon, PrinterIcon } from "@/components/icons";
import { Button } from "@erp/ui/button";

function toCsvCell(value: string | number): string {
  const text = String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function downloadCsv(filename: string, headers: string[], rows: (string | number)[][]) {
  const lines = [headers.map(toCsvCell).join(","), ...rows.map((row) => row.map(toCsvCell).join(","))];
  // Leading BOM so Excel opens UTF-8 (LKR, non-ASCII names) correctly instead of mangling it.
  const blob = new Blob(["\uFEFF" + lines.join("\r\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename.endsWith(".csv") ? filename : `${filename}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

/**
 * Export/print controls for a report table — downloads a CSV (opens
 * straight into Excel, no new dependency needed for that) and prints via
 * the browser's own dialog, which doubles as "save as PDF" everywhere.
 *
 * `headers`/`rows` are plain strings/numbers, not row objects + accessor
 * functions: this component is a Client Component, and a Server Component
 * page can't pass it function props (React server/client boundary), so the
 * page itself must already have reduced its data to plain cell values.
 */
export function ReportExportBar({
  rows,
  headers,
  filename,
}: {
  rows: (string | number)[][];
  headers: string[];
  filename: string;
}) {
  return (
    <div className="mb-4 flex justify-end gap-2 print:hidden">
      <Button variant="outline" size="sm" onClick={() => window.print()} className="gap-1.5">
        <PrinterIcon className="h-3.5 w-3.5" />
        Print
      </Button>
      <Button variant="outline" size="sm" onClick={() => downloadCsv(filename, headers, rows)} className="gap-1.5">
        <DownloadIcon className="h-3.5 w-3.5" />
        Export CSV
      </Button>
    </div>
  );
}
