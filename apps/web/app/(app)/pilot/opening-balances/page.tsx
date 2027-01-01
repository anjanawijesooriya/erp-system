import { PERMISSIONS, can, getUserAccessibleBranchIds } from "@erp/core/rbac";
import { PageHeader } from "@erp/ui/card";
import { requireSession } from "@/lib/session";
import { getBranchOptions } from "@/lib/branch-options";
import { AlertTriangleIcon, UndoIcon } from "@/components/icons";
import { OpeningBalanceForm } from "./opening-balance-form";
import {
  importOpeningCustomersAction,
  importOpeningStockAction,
  importOpeningSuppliersAction,
} from "./actions";

export default async function OpeningBalancesPage() {
  const { tenantId, userId } = await requireSession();
  const branchIds = await getUserAccessibleBranchIds(userId);
  const [branches, canImport] = await Promise.all([
    getBranchOptions(tenantId, branchIds),
    can(userId, PERMISSIONS.OPENING_BALANCE_IMPORT),
  ]);

  if (!canImport) {
    return (
      <main className="mx-auto max-w-3xl p-8">
        <p className="text-sm text-slate-500">You don&apos;t have permission to import opening balances.</p>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-4xl p-8">
      <PageHeader
        title="Opening balances (go-live import)"
        description={'For bringing a pilot shop\'s existing stock, receivables and payables into the system when it goes live. Each import posts real, agable invoices and stock movements — a correct, audited part of the ledger, not a shortcut around it. The GL offset lands in "Opening Balance Equity" (3800), never Sales Revenue or COGS.'}
        icon={<UndoIcon className="h-5 w-5" />}
      />

      <div className="mb-6 flex items-start gap-2.5 rounded-xl border border-warning-100 bg-warning-50 px-4 py-3 text-sm text-warning-700">
        <AlertTriangleIcon className="mt-0.5 h-4 w-4 flex-shrink-0" />
        <span>Each import is permanent and audited. Double-check the file before uploading — contact support to reverse an import.</span>
      </div>

      <div className="flex flex-col gap-5">
        <OpeningBalanceForm
          action={importOpeningStockAction}
          branches={branches}
          title="Opening stock"
          columnsHint="warehouseCode, sku, quantity, unitCost, batchNumber (optional), expiryDate (optional)"
        />
        <OpeningBalanceForm
          action={importOpeningCustomersAction}
          branches={branches}
          title="Opening customer balances (receivables)"
          columnsHint="customerCode or customerName, amount"
        />
        <OpeningBalanceForm
          action={importOpeningSuppliersAction}
          branches={branches}
          title="Opening supplier balances (payables)"
          columnsHint="supplierCode or supplierName, amount"
        />
      </div>
    </main>
  );
}
