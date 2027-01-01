"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@erp/ui/button";
import { ConfirmDialog } from "@erp/ui/dialog";
import { useToast } from "@erp/ui/toast";
import { markSalesInvoicePaidAction } from "../actions";

export function MarkPaidButton({ invoiceId }: { invoiceId: string }) {
  const [confirming, setConfirming] = useState(false);
  const [pending, startTransition] = useTransition();
  const toast = useToast();
  const router = useRouter();

  function handleConfirm() {
    startTransition(async () => {
      const result = await markSalesInvoicePaidAction(invoiceId);
      if (result?.error) {
        toast(result.error, "error");
      } else {
        toast("Invoice marked as paid.", "success");
        setConfirming(false);
        router.refresh();
      }
    });
  }

  return (
    <>
      <Button type="button" variant="accent" size="sm" onClick={() => setConfirming(true)} className="print:hidden">
        Mark as paid
      </Button>
      <ConfirmDialog
        open={confirming}
        title="Mark this invoice as paid?"
        description="Only confirm this after checking the payment actually came in — on the payment gateway for a prepaid order, or in hand for cash on delivery. This records a full receipt against this invoice."
        confirmLabel="Mark as paid"
        pending={pending}
        onConfirm={handleConfirm}
        onCancel={() => setConfirming(false)}
      />
    </>
  );
}
