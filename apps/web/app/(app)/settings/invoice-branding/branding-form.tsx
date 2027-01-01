"use client";

import { useActionState, useState } from "react";
import { Button } from "@erp/ui/button";
import { Input, Label } from "@erp/ui/input";
import { Card } from "@erp/ui/card";
import { PlusIcon } from "@/components/icons";
import { saveDocumentBrandingAction } from "./actions";

interface Branding {
  logoUrl: string | null;
  primaryColor: string;
  companyAddress: string | null;
  companyPhone: string | null;
  companyEmail: string | null;
  companyTaxId: string | null;
  bankDetails: string | null;
  termsNote: string | null;
  footerNote: string | null;
}

const SWATCHES = ["#4338CA", "#15803D", "#B45309", "#C0362C", "#1D6FD1", "#101323"];

const MAX_LOGO_BYTES = 2 * 1024 * 1024; // 2MB — stored inline as a data URI

export function BrandingForm({ branding, tenantName }: { branding: Branding; tenantName: string }) {
  const [state, formAction, pending] = useActionState(saveDocumentBrandingAction, undefined);
  const [logoUrl, setLogoUrl] = useState(branding.logoUrl ?? "");
  const [logoError, setLogoError] = useState("");

  function handleLogoFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setLogoError("");
    if (file.size > MAX_LOGO_BYTES) {
      setLogoError("Logo must be 2MB or smaller.");
      e.target.value = "";
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setLogoUrl(String(reader.result));
    reader.readAsDataURL(file);
  }
  const [color, setColor] = useState(branding.primaryColor);
  const [address, setAddress] = useState(branding.companyAddress ?? "");
  const [phone, setPhone] = useState(branding.companyPhone ?? "");
  const [email, setEmail] = useState(branding.companyEmail ?? "");
  const [taxId, setTaxId] = useState(branding.companyTaxId ?? "");
  const [bankDetails, setBankDetails] = useState(branding.bankDetails ?? "");
  const [terms, setTerms] = useState(branding.termsNote ?? "");
  const [footer, setFooter] = useState(branding.footerNote ?? "");

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-5">
      <form action={formAction} className="flex flex-col gap-5 lg:col-span-2">
        <Card className="flex flex-col gap-4 p-5">
          <h3 className="text-sm font-bold text-slate-900">Logo</h3>
          <div className="flex items-center gap-3">
            {logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={logoUrl} alt="" className="h-12 w-12 rounded-lg border border-slate-200 object-contain" />
            ) : (
              <div
                className="flex h-12 w-12 items-center justify-center rounded-lg text-sm font-bold text-white"
                style={{ backgroundColor: color }}
              >
                {tenantName.charAt(0).toUpperCase()}
              </div>
            )}
            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-2">
                <label htmlFor="logoFile" className="cursor-pointer rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50">
                  Upload logo
                </label>
                {logoUrl && (
                  <button type="button" onClick={() => setLogoUrl("")} className="text-xs font-medium text-slate-500 hover:text-danger-600">
                    Remove
                  </button>
                )}
              </div>
              <p className="text-xs text-slate-400">JPG, PNG, WEBP or GIF, up to 2MB.</p>
            </div>
            <input id="logoFile" type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={handleLogoFile} className="hidden" />
          </div>
          {logoError && <p className="text-xs text-danger-600">{logoError}</p>}
          <input type="hidden" name="logoUrl" value={logoUrl} />
        </Card>

        <Card className="flex flex-col gap-4 p-5">
          <h3 className="text-sm font-bold text-slate-900">Accent color</h3>
          <div className="flex gap-2.5">
            {SWATCHES.map((hex) => (
              <button
                key={hex}
                type="button"
                onClick={() => setColor(hex)}
                className={`h-8 w-8 rounded-lg border-2 transition-colors ${color.toLowerCase() === hex.toLowerCase() ? "border-slate-900" : "border-transparent"}`}
                style={{ backgroundColor: hex }}
                aria-label={hex}
              />
            ))}
          </div>
          <div>
            <Label htmlFor="primaryColor">Custom hex</Label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                className="h-10 w-12 cursor-pointer rounded-lg border border-slate-300"
              />
              <Input
                id="primaryColor"
                name="primaryColor"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                pattern="^#[0-9a-fA-F]{6}$"
                required
                className="flex-1"
              />
            </div>
          </div>
        </Card>

        <Card className="flex flex-col gap-4 p-5">
          <h3 className="text-sm font-bold text-slate-900">Letterhead details</h3>
          <div>
            <Label htmlFor="companyAddress">Address</Label>
            <Input id="companyAddress" name="companyAddress" value={address} onChange={(e) => setAddress(e.target.value)} />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="companyPhone">Phone</Label>
              <Input id="companyPhone" name="companyPhone" value={phone} onChange={(e) => setPhone(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="companyEmail">Email</Label>
              <Input id="companyEmail" name="companyEmail" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
          </div>
          <div>
            <Label htmlFor="companyTaxId">Tax / registration ID</Label>
            <Input id="companyTaxId" name="companyTaxId" value={taxId} onChange={(e) => setTaxId(e.target.value)} placeholder="e.g. VAT/TIN number" />
          </div>
          <div>
            <Label htmlFor="footerNote">Footer note</Label>
            <textarea
              id="footerNote"
              name="footerNote"
              value={footer}
              onChange={(e) => setFooter(e.target.value)}
              rows={3}
              placeholder="e.g. Thank you for your business. Goods once sold are not returnable."
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm shadow-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30"
            />
          </div>
        </Card>

        <Card className="flex flex-col gap-4 p-5">
          <h3 className="text-sm font-bold text-slate-900">Payment & terms</h3>
          <div>
            <Label htmlFor="bankDetails">Bank / payment details</Label>
            <textarea
              id="bankDetails"
              name="bankDetails"
              value={bankDetails}
              onChange={(e) => setBankDetails(e.target.value)}
              rows={2}
              placeholder="e.g. Bank XYZ, A/C 0001234567"
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm shadow-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30"
            />
          </div>
          <div>
            <Label htmlFor="termsNote">Terms & conditions</Label>
            <textarea
              id="termsNote"
              name="termsNote"
              value={terms}
              onChange={(e) => setTerms(e.target.value)}
              rows={3}
              placeholder="e.g. Payment due within 14 days. Late payments incur a 2% monthly charge."
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm shadow-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30"
            />
          </div>
        </Card>

        {state?.error && (
          <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>
        )}
        <Button type="submit" disabled={pending} className="gap-1.5 self-start">
          <PlusIcon className="h-4 w-4" />
          {pending ? "Saving..." : "Save branding"}
        </Button>
      </form>

      {/* Live preview */}
      <div className="lg:col-span-3">
        <Card className="flex items-start justify-center p-7">
          <div className="w-full max-w-[480px] rounded-xl border border-slate-200 bg-white p-8 shadow-[0_1px_2px_rgba(16,19,35,0.04),0_12px_32px_-8px_rgba(16,19,35,0.12)]">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-base font-bold text-slate-900">{tenantName}</p>
                {address && <p className="mt-1 text-[11.5px] text-slate-500">{address}</p>}
                {(phone || email) && (
                  <p className="text-[11.5px] text-slate-500">
                    {phone}
                    {phone && email ? " · " : ""}
                    {email}
                  </p>
                )}
              </div>
              {logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={logoUrl} alt="Logo" className="h-10 max-w-[120px] object-contain" />
              ) : (
                <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg text-sm font-bold text-white" style={{ backgroundColor: color }}>
                  {tenantName.charAt(0).toUpperCase()}
                </div>
              )}
            </div>
            <div className="my-5 h-px w-full" style={{ backgroundColor: color }} />
            <div className="flex justify-between">
              <div>
                <p className="text-[10.5px] font-bold uppercase tracking-wide text-slate-400">Bill to</p>
                <p className="mt-1 text-sm font-semibold text-slate-900">Sample Customer</p>
              </div>
              <div className="text-right">
                <p className="text-[10.5px] font-bold uppercase tracking-wide text-slate-400">Invoice</p>
                <p className="mt-1 text-sm font-semibold text-slate-900">INV-0001</p>
              </div>
            </div>
            <table className="mt-5 w-full border-collapse text-xs">
              <thead>
                <tr style={{ backgroundColor: color }}>
                  <th className="rounded-l-md px-2.5 py-2 text-left font-semibold text-white">Item</th>
                  <th className="px-2.5 py-2 text-right font-semibold text-white">Qty</th>
                  <th className="rounded-r-md px-2.5 py-2 text-right font-semibold text-white">Amount</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="border-b border-slate-100 px-2.5 py-2">Sample item</td>
                  <td className="border-b border-slate-100 px-2.5 py-2 text-right">1</td>
                  <td className="border-b border-slate-100 px-2.5 py-2 text-right">10,000.00</td>
                </tr>
              </tbody>
            </table>
            <div className="mt-4 flex justify-end">
              <div className="flex w-40 justify-between text-sm font-bold" style={{ color }}>
                <span>Total</span>
                <span>10,000.00</span>
              </div>
            </div>
            {footer && <p className="mt-5 border-t border-slate-100 pt-3.5 text-center text-[11px] text-slate-400">{footer}</p>}
          </div>
        </Card>
      </div>
    </div>
  );
}
