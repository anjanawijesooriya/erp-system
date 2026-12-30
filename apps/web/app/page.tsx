import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { PLAN_PRICING } from "@erp/core/plans";
import {
  CartIcon,
  PackageIcon,
  ReceiptIcon,
  TruckIcon,
  WalletIcon,
  BriefcaseIcon,
  WrenchIcon,
  StoreIcon,
  ClipboardIcon,
  CheckIcon,
  BuildingIcon,
  LockIcon,
  UsersIcon,
  CalendarIcon,
  GiftIcon,
  RouteIcon,
} from "@/components/icons";
import { LogoMark } from "@/components/logo";
import { PricingSection } from "@/components/landing/pricing-section";
import { FaqSection } from "@/components/landing/faq-section";

const MODULES = [
  {
    icon: ReceiptIcon,
    tone: "bg-brand-50 text-brand-700",
    title: "Sales & invoicing",
    body: "Quotes, invoices and credit sales with full payment tracking, down to the last cent owed.",
  },
  {
    icon: CartIcon,
    tone: "bg-success-50 text-success-700",
    title: "Point of sale",
    body: "Fast, counter-ready checkout — cash, card, credit and cash-on-delivery, with instant receipt printing.",
  },
  {
    icon: PackageIcon,
    tone: "bg-warning-50 text-warning-700",
    title: "Inventory",
    body: "Stock on hand, transfers and adjustments across every branch and warehouse, always up to date.",
  },
  {
    icon: TruckIcon,
    tone: "bg-brand-50 text-brand-700",
    title: "Purchasing",
    body: "Purchase orders, GRNs and supplier bills that flow straight into stock and the ledger.",
  },
  {
    icon: WalletIcon,
    tone: "bg-success-50 text-success-700",
    title: "Accounting",
    body: "A full chart of accounts, journal entries and financial reports — every sale and purchase posts itself.",
  },
  {
    icon: BriefcaseIcon,
    tone: "bg-warning-50 text-warning-700",
    title: "HR & payroll",
    body: "Staff records, attendance and payroll runs, calculated and posted without a spreadsheet in sight.",
  },
  {
    icon: WrenchIcon,
    tone: "bg-brand-50 text-brand-700",
    title: "Manufacturing",
    body: "Bills of materials and production orders that consume raw stock and produce finished goods.",
  },
  {
    icon: StoreIcon,
    tone: "bg-success-50 text-success-700",
    title: "E-commerce sync",
    body: "Keep an online storefront's orders and stock in step with what's happening in the shop.",
  },
  {
    icon: ClipboardIcon,
    tone: "bg-warning-50 text-warning-700",
    title: "Accountant portal",
    body: "Give your accountant their own read-only login into the books — no more exporting spreadsheets by email.",
  },
];

const DIFFERENTIATORS = [
  {
    icon: BuildingIcon,
    title: "Built for multi-branch",
    body: "Run one shop or twenty — stock, sales and reporting roll up cleanly across every branch.",
  },
  {
    icon: LockIcon,
    title: "Role-based access",
    body: "Give each staff member exactly the access they need, down to individual permissions.",
  },
  {
    icon: UsersIcon,
    title: "Every action audited",
    body: "A complete, tamper-evident trail of who did what and when — nothing is ever silently edited away.",
  },
  {
    icon: RouteIcon,
    title: "Cash-on-delivery, handled",
    body: "COD sales track through shipment status automatically, from booked to collected.",
  },
];

const ADD_ONS = [
  { icon: CalendarIcon, label: "Appointments & service jobs" },
  { icon: GiftIcon, label: "Loyalty programs & gift vouchers" },
  { icon: TruckIcon, label: "Courier integrations" },
  { icon: ClipboardIcon, label: "Estimates & multi-option quotes" },
];

export default async function RootPage() {
  const session = await auth();
  if (session) redirect("/dashboard");

  return (
    <div className="bg-white text-slate-900">
      <header className="sticky top-0 z-40 border-b border-slate-100 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4 sm:px-12">
          <div className="flex items-center gap-2.5">
            <LogoMark className="h-7 w-7" />
            <span className="text-[17px] font-bold tracking-tight">Nexora ERP</span>
          </div>
          <nav className="hidden items-center gap-7 text-sm font-semibold text-slate-600 md:flex">
            <a href="#modules" className="hover:text-slate-900">
              Modules
            </a>
            <a href="#pricing" className="hover:text-slate-900">
              Pricing
            </a>
            <a href="#faq" className="hover:text-slate-900">
              FAQ
            </a>
          </nav>
          <div className="flex items-center gap-4">
            <Link href="/login" className="text-sm font-semibold text-slate-600 hover:text-slate-900">
              Sign in
            </Link>
            <Link
              href="/signup"
              className="flex h-10 items-center rounded-lg bg-brand-700 px-5 text-sm font-semibold text-white shadow-sm hover:bg-brand-800"
            >
              Start free trial
            </Link>
          </div>
        </div>
      </header>

      <section className="mx-auto flex max-w-6xl flex-wrap items-center gap-12 px-6 py-16 sm:px-12 sm:py-24">
        <div className="min-w-[320px] flex-1 space-y-6">
          <span className="inline-flex items-center rounded-full bg-brand-50 px-3.5 py-1.5 text-xs font-bold text-brand-700">
            Built for retail &amp; wholesale shops
          </span>
          <h1 className="text-4xl font-bold leading-[1.1] tracking-tight sm:text-5xl">
            Run sales, stock and finance from one place.
          </h1>
          <p className="max-w-md text-base leading-relaxed text-slate-600">
            Invoicing, POS, purchasing, inventory and accounting — nine connected modules built for teams who need
            their numbers right, every time. No spreadsheets, no guesswork.
          </p>
          <div className="flex flex-wrap items-center gap-3.5">
            <Link
              href="/signup"
              className="flex h-12 items-center rounded-lg bg-brand-700 px-6 text-[15px] font-semibold text-white shadow-sm hover:bg-brand-800"
            >
              Start free trial
            </Link>
            <a
              href="#modules"
              className="flex h-12 items-center rounded-lg border border-slate-300 px-5 text-[15px] font-semibold text-slate-700 hover:bg-slate-50"
            >
              See what's included
            </a>
          </div>
          <p className="text-xs text-slate-400">No credit card required · 14-day free trial</p>
        </div>

        <div className="min-w-[320px] flex-1">
          <div className="mx-auto max-w-md overflow-hidden rounded-2xl border border-slate-200 shadow-[0_32px_64px_-16px_rgba(16,19,35,0.18)]">
            <div className="flex flex-col gap-3.5 bg-slate-50 p-6">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold">Today&apos;s overview</span>
                <span className="rounded-full bg-success-50 px-2.5 py-1 text-[11px] font-semibold text-success-700">Synced</span>
              </div>
              <div className="grid grid-cols-3 gap-2.5">
                {["Sales", "Customers", "Stock"].map((label) => (
                  <div key={label} className="rounded-[10px] border border-slate-200 bg-white p-3">
                    <div className="text-[10.5px] text-slate-400">{label}</div>
                    <div className="mt-1 h-4 w-10 rounded bg-slate-100" />
                  </div>
                ))}
              </div>
              <div className="flex h-[90px] items-end gap-1.5 rounded-[10px] border border-slate-200 bg-white p-3.5">
                {[40, 70, 30, 60, 85, 50].map((h, i) => (
                  <div
                    key={i}
                    className={`flex-1 rounded-sm ${i % 2 === 1 ? "bg-brand-700" : "bg-brand-100"}`}
                    style={{ height: `${h}%` }}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="modules" className="bg-slate-50 px-6 py-16 sm:px-12 sm:py-20">
        <div className="mx-auto max-w-6xl space-y-10">
          <div className="space-y-2.5 text-center">
            <h2 className="text-[28px] font-bold tracking-tight">Everything your business needs</h2>
            <p className="mx-auto max-w-lg text-[15px] text-slate-600">
              From the till to the balance sheet — nine connected modules, one system.
            </p>
          </div>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
            {MODULES.map((f) => (
              <div key={f.title} className="space-y-3 rounded-2xl border border-slate-200 bg-white p-6">
                <span className={`flex h-10 w-10 items-center justify-center rounded-[10px] ${f.tone}`}>
                  <f.icon className="h-5 w-5" />
                </span>
                <h3 className="text-base font-bold">{f.title}</h3>
                <p className="text-sm leading-relaxed text-slate-500">{f.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="px-6 py-16 sm:px-12 sm:py-20">
        <div className="mx-auto max-w-6xl space-y-10">
          <div className="space-y-2.5 text-center">
            <h2 className="text-[28px] font-bold tracking-tight">Why businesses choose Nexora</h2>
          </div>
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {DIFFERENTIATORS.map((d) => (
              <div key={d.title} className="space-y-2.5">
                <span className="flex h-10 w-10 items-center justify-center rounded-[10px] bg-brand-50 text-brand-700">
                  <d.icon className="h-5 w-5" />
                </span>
                <h3 className="text-[15px] font-bold">{d.title}</h3>
                <p className="text-sm leading-relaxed text-slate-500">{d.body}</p>
              </div>
            ))}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-7">
            <p className="mb-4 text-center text-sm font-bold uppercase tracking-wide text-slate-500">
              Plus optional add-ons, turned on per shop
            </p>
            <div className="flex flex-wrap items-center justify-center gap-x-8 gap-y-4">
              {ADD_ONS.map((a) => (
                <div key={a.label} className="flex items-center gap-2 text-sm font-medium text-slate-600">
                  <a.icon className="h-4 w-4 text-brand-700" />
                  {a.label}
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <PricingSection pricing={PLAN_PRICING} />

      <FaqSection />

      <section className="flex flex-col items-center gap-5 px-6 py-16 text-center sm:py-20">
        <h2 className="text-[28px] font-bold tracking-tight">Ready to simplify your operations?</h2>
        <p className="max-w-md text-[15px] text-slate-600">
          Start your 14-day free trial today — no credit card, no commitment, full access.
        </p>
        <Link
          href="/signup"
          className="flex h-12 items-center rounded-lg bg-brand-700 px-7 text-[15px] font-semibold text-white shadow-sm hover:bg-brand-800"
        >
          Start your free trial
        </Link>
      </section>

      <footer className="border-t border-slate-100 px-6 py-7 sm:px-12">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
          <span className="text-[13px] text-slate-400">© {new Date().getFullYear()} Nexora ERP. All rights reserved.</span>
          <span className="text-[13px] font-medium text-slate-400">
            Powered by <span className="font-semibold text-slate-600">Nexora Technologies</span>
          </span>
        </div>
      </footer>
    </div>
  );
}
