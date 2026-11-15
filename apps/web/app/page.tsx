import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { CartIcon, PackageIcon, ReceiptIcon } from "@/components/icons";

const FEATURES = [
  {
    icon: CartIcon,
    tone: "bg-brand-50 text-brand-700",
    title: "Fast, counter-ready POS",
    body: "Ring up sales in seconds, with support for cash, card, and credit customers out of the box.",
  },
  {
    icon: PackageIcon,
    tone: "bg-success-50 text-success-700",
    title: "Real-time inventory",
    body: "Stock counts, transfers, and adjustments across every branch, always up to date.",
  },
  {
    icon: ReceiptIcon,
    tone: "bg-warning-50 text-warning-700",
    title: "Built-in accounting",
    body: "Every sale and purchase posts to the ledger automatically — no double entry.",
  },
];

export default async function RootPage() {
  const session = await auth();
  if (session) redirect("/dashboard");

  return (
    <div className="bg-white text-slate-900">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5 sm:px-12">
        <div className="flex items-center gap-2.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-md bg-brand-700 text-sm font-bold text-white">N</span>
          <span className="text-[17px] font-bold tracking-tight">Nexora ERP</span>
        </div>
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
            Invoicing, POS, purchasing, inventory and accounting — built for teams who need their
            numbers right, every time. No spreadsheets, no guesswork.
          </p>
          <div className="flex flex-wrap items-center gap-3.5">
            <Link
              href="/signup"
              className="flex h-12 items-center rounded-lg bg-brand-700 px-6 text-[15px] font-semibold text-white shadow-sm hover:bg-brand-800"
            >
              Start free trial
            </Link>
            <Link
              href="/login"
              className="flex h-12 items-center rounded-lg border border-slate-300 px-5 text-[15px] font-semibold text-slate-700 hover:bg-slate-50"
            >
              Sign in
            </Link>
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

      <section className="bg-slate-50 px-6 py-16 sm:px-12 sm:py-20">
        <div className="mx-auto max-w-6xl space-y-10">
          <div className="space-y-2.5 text-center">
            <h2 className="text-[28px] font-bold tracking-tight">Everything your business needs</h2>
            <p className="mx-auto max-w-lg text-[15px] text-slate-600">From the till to the balance sheet — one connected system.</p>
          </div>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
            {FEATURES.map((f) => (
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

      <section className="flex flex-col items-center gap-5 px-6 py-16 text-center sm:py-20">
        <h2 className="text-[28px] font-bold tracking-tight">Ready to simplify your operations?</h2>
        <Link
          href="/signup"
          className="flex h-12 items-center rounded-lg bg-brand-700 px-7 text-[15px] font-semibold text-white shadow-sm hover:bg-brand-800"
        >
          Start your free trial
        </Link>
      </section>

      <footer className="mx-auto flex max-w-6xl items-center justify-between border-t border-slate-100 px-6 py-7 sm:px-12">
        <span className="text-[13px] text-slate-400">© {new Date().getFullYear()} Nexora ERP. All rights reserved.</span>
      </footer>
    </div>
  );
}
