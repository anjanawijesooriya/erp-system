import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@erp/db";
import { courierIntegrations } from "@erp/db/schema";

export const dhlShipmentInput = z.object({
  receiverName: z.string().min(1),
  receiverPhone: z.string().min(1),
  receiverEmail: z.string().email().optional(),
  receiverAddressLine: z.string().min(1),
  receiverCity: z.string().min(1),
  receiverPostalCode: z.string().min(1),
  receiverCountryCode: z.string().length(2),
  weightKg: z.coerce.number().positive().optional(),
  description: z.string().optional(),
});
export type DhlShipmentInput = z.infer<typeof dhlShipmentInput>;

export class DhlNotConfiguredError extends Error {
  constructor() {
    super(
      "DHL Express isn't fully configured — set the API key/secret, account number, and shipper address in Settings → Courier integrations first.",
    );
    this.name = "DhlNotConfiguredError";
  }
}

export class DhlApiError extends Error {
  status: number;
  body: unknown;
  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "DhlApiError";
    this.status = status;
    this.body = body;
  }
}

async function getDhlIntegration(tenantId: string) {
  const row = await db.query.courierIntegrations.findFirst({
    where: and(eq(courierIntegrations.tenantId, tenantId), eq(courierIntegrations.provider, "dhl")),
  });
  if (
    !row ||
    !row.enabled ||
    !row.clientId ||
    !row.apiKey ||
    !row.accountNumber ||
    !row.shipperName ||
    !row.shipperPhone ||
    !row.shipperAddressLine ||
    !row.shipperCity ||
    !row.shipperPostalCode ||
    !row.shipperCountryCode
  ) {
    throw new DhlNotConfiguredError();
  }
  return row;
}

function baseUrl(sandbox: boolean) {
  return sandbox ? "https://express.api.dhl.com/mydhlapi/test" : "https://express.api.dhl.com/mydhlapi";
}

function authHeader(clientId: string, apiKey: string) {
  return "Basic " + Buffer.from(`${clientId}:${apiKey}`).toString("base64");
}

/**
 * Creates a real DHL Express shipment via the MyDHL API (developer.dhl.com,
 * schema confirmed against their published Reference Docs) — the only one of
 * the three couriers in this system with a public, documented API. Needs a
 * live DHL Express customer account; against a tenant left in sandboxMode
 * this hits https://express.api.dhl.com/mydhlapi/test, otherwise production.
 * Deliberately covers the common one-package, non-dangerous-goods path, not
 * DHL's full schema (customs invoices, multi-piece, dangerous goods, etc.).
 */
export async function createDhlShipment(tenantId: string, input: DhlShipmentInput) {
  const integration = await getDhlIntegration(tenantId);
  const parsed = dhlShipmentInput.parse(input);

  const plannedShippingDateAndTime = `${new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().slice(0, 19)}GMT+00:00`;

  const body = {
    plannedShippingDateAndTime,
    pickup: { isRequested: false },
    productCode: "P",
    localProductCode: "P",
    getRateEstimates: false,
    accounts: [{ typeCode: "shipper", number: integration.accountNumber }],
    customerDetails: {
      shipperDetails: {
        postalAddress: {
          postalCode: integration.shipperPostalCode,
          cityName: integration.shipperCity,
          countryCode: integration.shipperCountryCode,
          addressLine1: integration.shipperAddressLine,
        },
        contactInformation: {
          phone: integration.shipperPhone,
          email: integration.shipperEmail || undefined,
          companyName: integration.shipperName,
          fullName: integration.shipperName,
        },
      },
      receiverDetails: {
        postalAddress: {
          postalCode: parsed.receiverPostalCode,
          cityName: parsed.receiverCity,
          countryCode: parsed.receiverCountryCode,
          addressLine1: parsed.receiverAddressLine,
        },
        contactInformation: {
          phone: parsed.receiverPhone,
          email: parsed.receiverEmail,
          fullName: parsed.receiverName,
        },
      },
    },
    content: {
      packages: [
        {
          weight: parsed.weightKg ?? Number(integration.defaultParcelWeightKg ?? 1),
          dimensions: { length: 10, width: 10, height: 10 },
        },
      ],
      isCustomsDeclarable: integration.shipperCountryCode !== parsed.receiverCountryCode,
      description: parsed.description || integration.defaultParcelDescription || "Merchandise",
      incoterm: "DAP",
      unitOfMeasurement: "metric",
    },
  };

  let response: Response;
  try {
    response = await fetch(`${baseUrl(integration.sandboxMode)}/shipments`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "Message-Reference": randomUUID(),
        Authorization: authHeader(integration.clientId!, integration.apiKey!),
      },
      body: JSON.stringify(body),
    });
  } catch (err) {
    throw new DhlApiError(err instanceof Error ? `Couldn't reach DHL's API: ${err.message}` : "Couldn't reach DHL's API", 0, null);
  }

  const data: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const message =
      (data as { detail?: string; title?: string } | null)?.detail ??
      (data as { title?: string } | null)?.title ??
      `DHL API returned ${response.status}`;
    throw new DhlApiError(message, response.status, data);
  }

  const trackingNumber = (data as { shipmentTrackingNumber?: string } | null)?.shipmentTrackingNumber;
  if (!trackingNumber) throw new DhlApiError("DHL API didn't return a tracking number", response.status, data);

  return { trackingNumber, raw: data };
}

/** Tracks a DHL Express shipment by its AWB/tracking number. */
export async function trackDhlShipment(tenantId: string, trackingNumber: string) {
  const integration = await getDhlIntegration(tenantId);

  let response: Response;
  try {
    response = await fetch(`${baseUrl(integration.sandboxMode)}/shipments/${encodeURIComponent(trackingNumber)}/tracking`, {
      headers: { Authorization: authHeader(integration.clientId!, integration.apiKey!) },
    });
  } catch (err) {
    throw new DhlApiError(err instanceof Error ? `Couldn't reach DHL's API: ${err.message}` : "Couldn't reach DHL's API", 0, null);
  }

  const data: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const message = (data as { detail?: string } | null)?.detail ?? `DHL API returned ${response.status}`;
    throw new DhlApiError(message, response.status, data);
  }

  return data as { shipments?: { status?: { statusCode?: string; description?: string } }[] };
}

/** True once the tenant has filled in everything createDhlShipment needs — lets the UI offer live booking only when it'll actually work. */
export async function isDhlConfigured(tenantId: string) {
  try {
    await getDhlIntegration(tenantId);
    return true;
  } catch {
    return false;
  }
}
