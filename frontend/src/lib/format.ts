import i18n, { currentLang, LANGUAGES } from "@/i18n";
import { monthOf, yearOf } from "./months";

export const getLocale = () => LANGUAGES[currentLang()].locale;

const numberFormats = new Map<string, Intl.NumberFormat>();
function nf(options: Intl.NumberFormatOptions) {
  const key = getLocale() + JSON.stringify(options);
  let format = numberFormats.get(key);
  if (!format) {
    format = new Intl.NumberFormat(getLocale(), options);
    numberFormats.set(key, format);
  }
  return format;
}

const signOf = (v: number) => (v > 0.004 ? "+" : v < -0.004 ? "−" : "");

export const fmtNumber = (v: number, digits = 0) =>
  nf({ minimumFractionDigits: digits, maximumFractionDigits: digits }).format(v);
export const fmtMoney = (v: number, currency = "PLN", digits = 0) =>
  nf({ style: "currency", currency, minimumFractionDigits: digits, maximumFractionDigits: digits }).format(v);
export const fmtSigned = (v: number, currency = "PLN", digits = 0) => signOf(v) + fmtMoney(Math.abs(v), currency, digits);
export const fmtCompact = (v: number) => nf({ notation: "compact", maximumFractionDigits: 1 }).format(v);
export const fmtSignedCompact = (v: number) => signOf(v) + fmtCompact(Math.abs(v));
export const fmtPct = (v: number, digits = 1) => signOf(v) + fmtNumber(Math.abs(v * 100), digits) + "%";
export const fmtPctPlain = (v: number, digits = 1) => fmtNumber(v * 100, digits) + "%";
export const fmtThousands = (v: number) => fmtNumber(v / 1000) + i18n.t("common.thousandsSuffix");
export const currencySymbol = (currency: string) =>
  nf({ style: "currency", currency, maximumFractionDigits: 0 })
    .formatToParts(0)
    .find((p) => p.type === "currency")?.value ?? currency;

const MONTHS = {
  pl: {
    short: ["sty", "lut", "mar", "kwi", "maj", "cze", "lip", "sie", "wrz", "paź", "lis", "gru"],
    long: ["styczeń", "luty", "marzec", "kwiecień", "maj", "czerwiec", "lipiec", "sierpień", "wrzesień", "październik", "listopad", "grudzień"],
  },
  en: {
    short: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
    long: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
  },
};

export const monthShort = (m: number) => MONTHS[currentLang()].short[m];
export const monthLong = (m: number) => MONTHS[currentLang()].long[m];
export const monthNames = (style: "short" | "long" = "short") => MONTHS[currentLang()][style];
export const ymLabel = (ym: number) => `${monthShort(monthOf(ym))} ${yearOf(ym)}`;
export const ymLong = (ym: number) => `${monthLong(monthOf(ym))} ${yearOf(ym)}`;

export const fmtDate = (iso: string, options: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", year: "numeric" }) =>
  new Intl.DateTimeFormat(getLocale(), options).format(new Date(iso));
export const fmtDateTime = (iso: string) =>
  new Intl.DateTimeFormat(getLocale(), { dateStyle: "medium", timeStyle: "short" }).format(new Date(iso));

/** Parses user input like "1 234,56" or "1234.56". Returns null for empty input and NaN for invalid input. */
export function parseDecimal(input: string): number | null {
  const cleaned = input.replace(/[\s\u00a0\u202f']/g, "").replace(",", ".");
  if (cleaned === "") return null;
  if (!/^-?(\d+(\.\d*)?|\.\d+)$/.test(cleaned)) return Number.NaN;
  return Number(cleaned);
}

export const toInputValue = (v: number | null | undefined) =>
  v === null || v === undefined ? "" : String(Math.round(v * 100) / 100).replace(".", currentLang() === "pl" ? "," : ".");
