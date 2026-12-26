"use client";

import { useTransition } from "react";
import { Card, EmptyState } from "@erp/ui/card";
import { Badge } from "@erp/ui/badge";
import { useToast } from "@erp/ui/toast";
import { PackageIcon } from "@/components/icons";
import { RECYCLE_BIN_ENTITY_LABELS } from "@erp/core/recycle-bin/constants";
import { restoreRecordAction } from "./actions";

interface Item {
  entityType: "customer" | "supplier" | "product";
  id: string;
  name: string;
  deletedAt: string;
}

export function RecycleBinClient({ items }: { items: Item[] }) {
  const [pending, startTransition] = useTransition();
  const toast = useToast();

  function restore(entityType: string, id: string) {
    startTransition(async () => {
      const result = await restoreRecordAction(entityType, id);
      toast(result.error ?? "Restored.", result.error ? "error" : "success");
    });
  }

  if (items.length === 0) {
    return (
      <Card>
        <EmptyState icon={<PackageIcon className="h-5 w-5" />} title="The recycle bin is empty." description="Deleted customers, suppliers, and products will show up here." />
      </Card>
    );
  }

  return (
    <Card className="overflow-hidden p-0">
      <table className="w-full text-left text-sm">
        <thead className="bg-slate-50 text-xs uppercase text-slate-500">
          <tr>
            <th className="px-4 py-2.5">Name</th>
            <th className="px-4 py-2.5">Type</th>
            <th className="px-4 py-2.5">Deleted</th>
            <th className="px-4 py-2.5" />
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <tr key={`${item.entityType}:${item.id}`} className="border-t border-slate-100">
              <td className="px-4 py-2.5 font-medium text-slate-900">{item.name}</td>
              <td className="px-4 py-2.5">
                <Badge tone="slate">{RECYCLE_BIN_ENTITY_LABELS[item.entityType]}</Badge>
              </td>
              <td className="px-4 py-2.5 text-slate-500">{new Date(item.deletedAt).toLocaleString()}</td>
              <td className="px-4 py-2.5 text-right">
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => restore(item.entityType, item.id)}
                  className="text-xs font-semibold text-brand-700 hover:underline disabled:opacity-50"
                >
                  Restore
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}
