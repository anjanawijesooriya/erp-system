import { db } from "@erp/db";
import { salesInvoices, shipments, stockAdjustments } from "@erp/db/schema";
import { and, eq, inArray, isNull } from "drizzle-orm";
import { getOrCreateWalkInCustomer } from "../parties/customers";
import { getVariantItemTypes } from "../catalog/products";
import { insertSalesInvoice } from "./sales-invoices";
import { insertDelivery } from "./deliveries";
import { insertSalesPayment } from "./sales-payments";
import { redeemGiftVoucherForPayment } from "./gift-vouchers";
import { getOpenRegisterSession, NoOpenRegisterError } from "../pos/cash-register";
import { COURIER_PROVIDER_LABELS } from "./courier-integrations";
import { createDhlShipment } from "./dhl";
import type { PosSaleInput } from "./schemas";

export class PosPaymentMismatchError extends Error {
  constructor(expected: number, got: number) {
    super(`Payments (${got.toFixed(2)}) don't add up to the sale total (${expected.toFixed(2)})`);
    this.name = "PosPaymentMismatchError";
  }
}

/**
 * Sums the real credit value of each claimed trade-in intake, rejecting any
 * id that doesn't belong to this tenant, isn't a trade-in adjustment at
 * all, or has already been spent on another sale — the only way a
 * checkout's trade-in credit is ever determined, never a number the caller
 * asserts directly.
 */
async function resolveTradeInCredit(tenantId: string, adjustmentIds: string[]): Promise<number> {
  if (adjustmentIds.length === 0) return 0;

  const rows = await db
    .select({ id: stockAdjustments.id, tradeInCreditAmount: stockAdjustments.tradeInCreditAmount })
    .from(stockAdjustments)
    .where(
      and(
        inArray(stockAdjustments.id, adjustmentIds),
        eq(stockAdjustments.tenantId, tenantId),
        isNull(stockAdjustments.consumedByInvoiceId),
      ),
    );

  if (rows.length !== adjustmentIds.length || rows.some((r) => r.tradeInCreditAmount === null)) {
    throw new Error("One or more trade-in credits are invalid or have already been used.");
  }

  return rows.reduce((sum, r) => sum + Number(r.tradeInCreditAmount), 0);
}

/**
 * A POS sale bundles what the B2B flow keeps as three separate documents
 * (invoice, delivery, payment) into one checkout: raise the invoice, ship
 * the goods, and record payment, all in one transaction. No customer
 * selected = attributed to the tenant's walk-in customer record (see
 * getOrCreateWalkInCustomer). `payments` is one or more {method, amount}
 * entries — several entries is a split payment (e.g. part cash, part card)
 * — each posted as its own sales payment record so every method is
 * reflected separately in reports. A "cod" entry is the exception: it still
 * counts toward the sale total, but posts no payment (the courier hasn't
 * collected it yet) and instead creates a shipment carrying that
 * codAmount, to be reconciled later once the courier returns the cash.
 */
export async function createPosSale(tenantId: string, userId: string, input: PosSaleInput) {
  const openSession = await getOpenRegisterSession(tenantId, input.branchId);
  if (!openSession) throw new NoOpenRegisterError();

  const customerId = input.customerId ?? (await getOrCreateWalkInCustomer(tenantId)).id;
  const subtotal = input.lines.reduce((sum, l) => sum + l.quantity * l.unitPrice, 0);

  // Trade-in credit is never a number the client gets to assert — it's the
  // sum of real trade-in intake adjustments the caller claims by id, each
  // checked for tenant ownership and that no earlier sale already spent it
  // (claimed atomically inside the transaction below, to close the race
  // between two checkouts both trying to spend the same trade-in).
  const tradeInAdjustmentIds = input.tradeInAdjustmentIds ?? [];
  const tradeInCreditAmount = await resolveTradeInCredit(tenantId, tradeInAdjustmentIds);

  const totalAmount = Math.max(
    0,
    subtotal * (1 - (input.discountPercent ?? 0) / 100) + (input.extraChargeAmount ?? 0) - tradeInCreditAmount,
  );
  const paymentsTotal = input.payments.reduce((sum, p) => sum + p.amount, 0);
  if (Math.abs(paymentsTotal - totalAmount) > 0.01) {
    throw new PosPaymentMismatchError(totalAmount, paymentsTotal);
  }
  if (input.payments.some((p) => p.method === "cod") && !input.deliveryAddress?.trim()) {
    throw new Error("Delivery address is required for a cash-on-delivery sale");
  }
  if (input.payments.some((p) => p.method === "gift_voucher" && !p.voucherCode?.trim())) {
    throw new Error("Enter the gift voucher code being redeemed");
  }
  const codAmount = input.payments.filter((p) => p.method === "cod").reduce((sum, p) => sum + p.amount, 0);

  // Real DHL booking needs a network call to DHL's API — do it before opening the DB
  // transaction below so we're not holding a connection/lock open while waiting on it.
  let dhlTrackingNumber: string | undefined;
  if (codAmount > 0 && input.courierProvider === "dhl") {
    if (
      !input.receiverName ||
      !input.deliveryMobile ||
      !input.receiverCity ||
      !input.receiverPostalCode ||
      !input.receiverCountryCode
    ) {
      throw new Error("Receiver name, mobile, city, postal code and country code are required to book with DHL");
    }
    const { trackingNumber } = await createDhlShipment(tenantId, {
      receiverName: input.receiverName,
      receiverPhone: input.deliveryMobile,
      receiverAddressLine: input.deliveryAddress!,
      receiverCity: input.receiverCity,
      receiverPostalCode: input.receiverPostalCode,
      receiverCountryCode: input.receiverCountryCode,
      description: "POS sale items",
    });
    dhlTrackingNumber = trackingNumber;
  }

  const today = new Date().toISOString().slice(0, 10);

  return db.transaction(async (tx) => {
    const invoice = await insertSalesInvoice(tx, tenantId, userId, {
      branchId: input.branchId,
      customerId,
      invoiceDate: today,
      lines: input.lines,
      discountPercent: input.discountPercent,
      extraChargeAmount: input.extraChargeAmount,
      tradeInCreditAmount: tradeInCreditAmount > 0 ? tradeInCreditAmount : undefined,
    });

    if (tradeInAdjustmentIds.length > 0) {
      const claimed = await tx
        .update(stockAdjustments)
        .set({ consumedByInvoiceId: invoice.id })
        .where(
          and(
            inArray(stockAdjustments.id, tradeInAdjustmentIds),
            eq(stockAdjustments.tenantId, tenantId),
            isNull(stockAdjustments.consumedByInvoiceId),
          ),
        )
        .returning({ id: stockAdjustments.id });
      if (claimed.length !== tradeInAdjustmentIds.length) {
        throw new Error("One or more trade-in credits have already been used on another sale.");
      }
    }

    const itemTypes = await getVariantItemTypes(
      tenantId,
      input.lines.map((l) => l.productVariantId),
    );
    const stockLines = input.lines.filter((l) => itemTypes.get(l.productVariantId) !== "service");
    if (stockLines.length > 0) {
      await insertDelivery(tx, tenantId, userId, {
        branchId: input.branchId,
        warehouseId: input.warehouseId,
        customerId,
        invoiceId: invoice.id,
        deliveryDate: today,
        lines: stockLines.map((l) => ({ productVariantId: l.productVariantId, quantity: l.quantity })),
      });
    }

    // A "cod" entry isn't money in hand yet — the courier collects it on delivery — so it
    // posts no sales payment now; it's tracked on the shipment instead (see codAmount below)
    // and reconciled later via markSalesInvoicePaid once the courier returns the cash.
    const collectedPayments = input.payments.filter((p) => p.method !== "cod");

    // Each tender settles THIS sale's own invoice first (targetInvoiceId) —
    // insertSalesPayment updates that invoice's status itself as it applies
    // each payment, so there's no separate status write here. Without the
    // target, a shared/placeholder customer (e.g. "Walk-in Customer") would
    // have today's cash FIFO-settle whichever of their invoices is oldest,
    // leaving this sale's own invoice wrongly marked paid or unpaid.
    for (const payment of collectedPayments) {
      if (payment.method === "gift_voucher") {
        await redeemGiftVoucherForPayment(tx, tenantId, payment.voucherCode!.trim(), payment.amount);
      }
      await insertSalesPayment(
        tx,
        tenantId,
        userId,
        {
          branchId: input.branchId,
          customerId,
          paymentDate: today,
          method: payment.method,
          amount: payment.amount,
        },
        invoice.id,
      );
    }

    const updatedInvoice = await tx.query.salesInvoices.findFirst({ where: eq(salesInvoices.id, invoice.id) });

    if (codAmount > 0) {
      await tx.insert(shipments).values({
        tenantId,
        customerId,
        invoiceId: invoice.id,
        courierName:
          input.courierProvider && input.courierProvider !== "manual"
            ? COURIER_PROVIDER_LABELS[input.courierProvider]
            : "Manual / to be arranged",
        provider: input.courierProvider ?? "manual",
        trackingNumber: dhlTrackingNumber,
        destinationAddress: input.deliveryAddress,
        customerMobile: input.deliveryMobile,
        codAmount: codAmount.toString(),
      });
    }

    return updatedInvoice ?? invoice;
  });
}
