// Irish (en-IE) formatting helpers. All money is EUR-primary; amounts in other
// currencies should be labelled with their currency code alongside an EUR estimate.

const LOCALE = "en-IE";

export function formatEUR(value: number | string, opts: Intl.NumberFormatOptions = {}): string {
  const n = typeof value === "string" ? Number(value) : value;
  return new Intl.NumberFormat(LOCALE, {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: 2,
    ...opts,
  }).format(n);
}

export function formatMoney(value: number | string, currency: string): string {
  const n = typeof value === "string" ? Number(value) : value;
  return new Intl.NumberFormat(LOCALE, {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  }).format(n);
}

export function formatNumber(value: number | string, opts: Intl.NumberFormatOptions = {}): string {
  const n = typeof value === "string" ? Number(value) : value;
  return new Intl.NumberFormat(LOCALE, opts).format(n);
}

export function formatPercent(value: number | string, opts: Intl.NumberFormatOptions = {}): string {
  const n = typeof value === "string" ? Number(value) : value;
  return new Intl.NumberFormat(LOCALE, {
    style: "percent",
    maximumFractionDigits: 1,
    minimumFractionDigits: 1,
    ...opts,
  }).format(n / 100);
}

export function formatDate(value: Date | string, opts: Intl.DateTimeFormatOptions = {}): string {
  const d = typeof value === "string" ? new Date(value) : value;
  return new Intl.DateTimeFormat(LOCALE, {
    day: "2-digit",
    month: "short",
    year: "numeric",
    ...opts,
  }).format(d);
}

export function formatMonthYear(value: Date | string): string {
  const d = typeof value === "string" ? new Date(value) : value;
  return new Intl.DateTimeFormat(LOCALE, { month: "short", year: "numeric" }).format(d);
}

export function signClass(value: number): string {
  if (value > 0) return "text-positive";
  if (value < 0) return "text-negative";
  return "text-neutral";
}

export function formatSigned(value: number, formatter: (n: number) => string): string {
  const sign = value > 0 ? "+" : "";
  return `${sign}${formatter(value)}`;
}
