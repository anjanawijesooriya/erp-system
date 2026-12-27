import { ReportTileGrid } from "@/components/report-tile-grid";
import { ADVANCE_REPORT_GENERATION, ADVANCED_REPORT_CATEGORIES } from "@/lib/report-catalogue";

export default function AdvancedReportsPage() {
  return (
    <ReportTileGrid
      title="Advanced reports"
      description="Deep analytical insights — stock tracking, payments, operations, and more."
      categories={[{ category: "Report Builder", reports: [ADVANCE_REPORT_GENERATION] }, ...ADVANCED_REPORT_CATEGORIES]}
    />
  );
}
