import { z } from "zod";

export const PAYMENT_METHODS = ["cash", "bank", "cheque", "card", "online", "koko", "mintpay", "payzy", "amex", "cod", "gift_voucher"] as const;
const paymentMethodSchema = z.enum(PAYMENT_METHODS);

const lineInput = z.object({
  productVariantId: z.string().uuid(),
  quantity: z.coerce.number().positive(),
  unitPrice: z.coerce.number().nonnegative(),
});

export const quotationInput = z.object({
  branchId: z.string().uuid(),
  customerId: z.string().uuid(),
  quoteDate: z.string().min(1),
  validUntil: z.string().optional(),
  note: z.string().max(500).optional(),
  lines: z.array(lineInput).min(1),
  discountPercent: z.coerce.number().min(0).max(100).optional(),
  extraChargeAmount: z.coerce.number().nonnegative().optional(),
});
export type QuotationInput = z.infer<typeof quotationInput>;

export const salesOrderInput = z.object({
  branchId: z.string().uuid(),
  customerId: z.string().uuid(),
  quotationId: z.string().uuid().optional(),
  orderDate: z.string().min(1),
  note: z.string().max(500).optional(),
  lines: z.array(lineInput).min(1),
  discountPercent: z.coerce.number().min(0).max(100).optional(),
  extraChargeAmount: z.coerce.number().nonnegative().optional(),
});
export type SalesOrderInput = z.infer<typeof salesOrderInput>;

export const salesInvoiceInput = z.object({
  branchId: z.string().uuid(),
  /** The warehouse goods are expected to ship from — optional, since a business may have no warehouses set up yet, or only one. Carried onto the invoice purely as a hint; stock is only actually deducted when a delivery is posted, which defaults its own warehouse from this when linked back to the invoice. */
  warehouseId: z.string().uuid().optional(),
  customerId: z.string().uuid(),
  salesOrderId: z.string().uuid().optional(),
  projectId: z.string().uuid().optional(),
  invoiceDate: z.string().min(1),
  note: z.string().max(500).optional(),
  lines: z.array(lineInput).min(1),
  /** Flat percentage off the line-item subtotal, applied once at invoice creation — not stored as its own field, just baked into totalAmount (and the journal amount) like a settlement discount. */
  discountPercent: z.coerce.number().min(0).max(100).optional(),
  /** Flat add-on (e.g. a service/delivery charge), added after the discount — also just baked into totalAmount, not its own invoice line. */
  extraChargeAmount: z.coerce.number().nonnegative().optional(),
  /** Credit from a trade-in item accepted against this sale (the item itself is received into stock separately, via a stock adjustment) — subtracted from totalAmount like a discount. */
  tradeInCreditAmount: z.coerce.number().nonnegative().optional(),
});
export type SalesInvoiceInput = z.infer<typeof salesInvoiceInput>;

const deliveryLineInput = z.object({
  productVariantId: z.string().uuid(),
  quantity: z.coerce.number().positive(),
  batchNumber: z.string().optional(),
});

export const deliveryInput = z.object({
  branchId: z.string().uuid(),
  warehouseId: z.string().uuid(),
  customerId: z.string().uuid(),
  invoiceId: z.string().uuid().optional(),
  deliveryDate: z.string().min(1),
  note: z.string().max(500).optional(),
  lines: z.array(deliveryLineInput).min(1),
});
export type DeliveryInput = z.infer<typeof deliveryInput>;

export const salesPaymentInput = z.object({
  branchId: z.string().uuid(),
  customerId: z.string().uuid(),
  paymentDate: z.string().min(1),
  method: paymentMethodSchema,
  amount: z.coerce.number().positive(),
  note: z.string().max(500).optional(),
});
export type SalesPaymentInput = z.infer<typeof salesPaymentInput>;

export const salesReturnInput = z.object({
  branchId: z.string().uuid(),
  warehouseId: z.string().uuid(),
  customerId: z.string().uuid(),
  invoiceId: z.string().uuid().optional(),
  returnDate: z.string().min(1),
  reason: z.enum(["damaged", "wrong_item", "customer_changed_mind", "other"]),
  note: z.string().max(500).optional(),
  lines: z.array(lineInput).min(1),
});
export type SalesReturnInput = z.infer<typeof salesReturnInput>;

const posPaymentInput = z.object({
  method: paymentMethodSchema,
  amount: z.coerce.number().positive(),
  /** Required when method is "gift_voucher" — the code being redeemed for this tender. */
  voucherCode: z.string().optional(),
});

export const posSaleInput = z.object({
  branchId: z.string().uuid(),
  warehouseId: z.string().uuid(),
  customerId: z.string().uuid().optional(), // omitted = walk-in
  lines: z.array(lineInput).min(1),
  /** Flat percentage off the whole sale, on top of any per-line discount already baked into each line's unitPrice. */
  discountPercent: z.coerce.number().min(0).max(100).optional(),
  /** Flat add-on charge (e.g. delivery/service fee), added after the discount. */
  extraChargeAmount: z.coerce.number().nonnegative().optional(),
  /**
   * Trade-in intake adjustment id(s) (from processTradeInAction) whose
   * credit applies to this sale — never a raw amount: createPosSale looks
   * each one up itself and sums its own recorded tradeInCreditAmount, so a
   * checkout can never claim more credit than a real trade-in actually
   * posted, and the same trade-in can't be spent on two sales.
   */
  tradeInAdjustmentIds: z.array(z.string().uuid()).optional(),
  /** One entry for a single-method sale, several for a split payment — amounts must sum to the sale total (checked in createPosSale). A "cod" entry isn't collected now — see createPosSale. */
  payments: z.array(posPaymentInput).min(1),
  /** Required when any payment entry uses "cod" — where the courier should deliver and collect payment. */
  deliveryAddress: z.string().max(500).optional(),
  deliveryMobile: z.string().max(30).optional(),
  courierProvider: z.enum(["manual", "fardar", "koombiyo", "dhl"]).optional(),
  /** Required when courierProvider is "dhl" — booked live against DHL's API instead of left as a manual shipment. See createPosSale. */
  receiverName: z.string().max(200).optional(),
  receiverCity: z.string().max(100).optional(),
  receiverPostalCode: z.string().max(20).optional(),
  receiverCountryCode: z.string().length(2).optional(),
});
export type PosSaleInput = z.infer<typeof posSaleInput>;
