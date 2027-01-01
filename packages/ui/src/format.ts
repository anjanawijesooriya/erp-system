/**
 * Display formatting for a `numeric(...)` DB column coming back as a string
 * (Drizzle returns them as strings to avoid float precision loss). Trims the
 * trailing zeros a whole-number quantity like "1.0000" or "1.00" would
 * otherwise show, while keeping a fractional value readable (e.g. "2.5").
 */
export function formatQty(value: string | number, maxDecimals = 4): string {
  const num = Number(value);
  if (!Number.isFinite(num)) return String(value);
  return num.toLocaleString(undefined, { maximumFractionDigits: maxDecimals });
}

/** Same idea, but for money: always exactly 2 decimals (never 4, never bare). */
export function formatMoney(value: string | number): string {
  const num = Number(value);
  if (!Number.isFinite(num)) return String(value);
  return num.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
