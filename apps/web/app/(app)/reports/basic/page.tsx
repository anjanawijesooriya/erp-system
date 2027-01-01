import { ReportTileGrid } from "@/components/report-tile-grid";
import { BASIC_REPORT_CATEGORIES } from "@/lib/report-catalogue";

export default function BasicReportsPage() {
  return (
    <ReportTileGrid
      title="Basic reports"
      description="Essential business insights — sales summaries, financial snapshots, and more."
      categories={BASIC_REPORT_CATEGORIES}
    />
  );
}
