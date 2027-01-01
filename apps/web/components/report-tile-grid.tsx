import Link from "next/link";
import { Card, PageHeader } from "@erp/ui/card";
import { Badge } from "@erp/ui/badge";
import { ChartIcon } from "@/components/icons";
import type { ReportCategory } from "@/lib/report-catalogue";

export function ReportTileGrid({
  title,
  description,
  categories,
}: {
  title: string;
  description: string;
  categories: ReportCategory[];
}) {
  const total = categories.reduce((sum, c) => sum + c.reports.length, 0);
  const available = categories.reduce((sum, c) => sum + c.reports.filter((r) => r.href).length, 0);

  return (
    <main className="mx-auto max-w-5xl p-8">
      <PageHeader title={title} description={description} icon={<ChartIcon className="h-5 w-5" />} />

      <p className="mb-6 text-sm text-slate-500">
        <span className="font-semibold text-slate-700">{available}</span> of {total} reports available —{" "}
        {total - available} are on the roadmap.
      </p>

      {categories.map((cat) => (
        <section key={cat.category} className="mb-8">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">{cat.category}</h2>
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            {cat.reports.map((report) =>
              report.href ? (
                <Link key={report.title} href={report.href} className="block">
                  <Card className="flex h-full flex-col gap-1.5 p-4 transition-colors hover:border-brand-300">
                    <h3 className="text-sm font-semibold text-slate-900">{report.title}</h3>
                    <p className="text-[13px] leading-relaxed text-slate-500">{report.description}</p>
                    <span className="mt-auto pt-1 text-xs font-medium text-brand-700">View report →</span>
                  </Card>
                </Link>
              ) : (
                <Card key={report.title} className="flex h-full flex-col gap-1.5 p-4 opacity-60">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-sm font-semibold text-slate-700">{report.title}</h3>
                    <Badge tone="slate">Coming soon</Badge>
                  </div>
                  <p className="text-[13px] leading-relaxed text-slate-400">{report.description}</p>
                </Card>
              ),
            )}
          </div>
        </section>
      ))}
    </main>
  );
}
