"use client";

import { useActionState, useState } from "react";
import { Button } from "@erp/ui/button";
import { Label } from "@erp/ui/input";
import { Card } from "@erp/ui/card";
import { PackageIcon } from "@/components/icons";

const inputClass =
  "w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm shadow-sm transition-colors placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30";

type ImportAction = (
  prevState: { error?: string; summary?: string } | undefined,
  formData: FormData,
) => Promise<{ error?: string; summary?: string }>;

export function OpeningBalanceForm({
  action,
  branches,
  title,
  columnsHint,
}: {
  action: ImportAction;
  branches: { id: string; name: string }[];
  title: string;
  columnsHint: string;
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const [fileName, setFileName] = useState<string | null>(null);

  return (
    <Card className="flex flex-col gap-3.5 p-5">
      <h3 className="text-sm font-bold text-slate-900">{title}</h3>
      <p className="text-xs text-slate-400">Columns: {columnsHint}</p>

      <form action={formAction} className="flex flex-col gap-3.5">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label>Branch</Label>
            <select name="branchId" required className={inputClass}>
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <Label>As of date</Label>
            <input name="asOfDate" type="date" required className={inputClass} />
          </div>
        </div>

        <label className="flex cursor-pointer flex-col items-center gap-2 rounded-lg border border-dashed border-slate-300 bg-slate-50/60 px-5 py-6 text-center transition-colors hover:border-brand-400 hover:bg-brand-50/40">
          <PackageIcon className="h-6 w-6 text-slate-400" />
          <span className="text-sm font-semibold text-slate-600">{fileName ?? "Click to choose an .xlsx file"}</span>
          <span className="text-xs text-slate-400">{fileName ? "Ready to import" : "No file selected"}</span>
          <input
            name="file"
            type="file"
            accept=".xlsx"
            required
            onChange={(e) => setFileName(e.target.files?.[0]?.name ?? null)}
            className="hidden"
          />
        </label>

        {state?.error && <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>}
        {state?.summary && <p className="text-sm text-slate-600">{state.summary}</p>}

        <Button type="submit" disabled={pending} className="self-start">
          {pending ? "Importing..." : `Import ${title.split(" (")[0]!.toLowerCase()}`}
        </Button>
      </form>
    </Card>
  );
}
