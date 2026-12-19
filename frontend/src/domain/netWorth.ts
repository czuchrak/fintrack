import type { ExchangeRate, NetWorthDto, NetWorthGoal, NetWorthPart } from "@/api/types";
import { monthOf, ymFromDate, ymOf, yearOf } from "@/lib/months";
import { clamp } from "@/lib/utils";

export const ASSET_COLORS = ["#8b7bff", "#2fd39f", "#4ea8ff", "#f7c260", "#ff8a5c", "#e879f9", "#2dd4bf", "#a3e635", "#60a5fa", "#fb7185"];
export const LIABILITY_COLORS = ["#ff6b81", "#ff9f6b", "#f472b6", "#fbbf24", "#f87171", "#fb923c"];

export interface PartValue {
  /** Value in the part's own currency. */
  value: number;
  rate: number;
  /** Value converted to the base currency. */
  base: number;
}

export interface Entry {
  id: string;
  date: string;
  ym: number;
  exchangeRateDate: string;
  pv: Record<string, PartValue>;
  assets: number;
  liabilities: number;
  net: number;
}

export interface NetWorthModel {
  parts: NetWorthPart[];
  entries: Entry[];
  goals: NetWorthGoal[];
  rates: ExchangeRate[];
  byYm: Map<number, Entry>;
  last?: Entry;
  prev?: Entry;
  monthly: { ym: number; diff: number }[];
  partColor: Record<string, string>;
}

export function rateFor(rates: ExchangeRate[], currency: string, date: string, baseCurrency = "PLN") {
  if (currency === baseCurrency) return 1;
  const exact = rates.find((r) => r.currency === currency && r.date === date);
  if (exact) return exact.rate;
  const prior = rates
    .filter((r) => r.currency === currency && r.date <= date)
    .sort((a, b) => (a.date < b.date ? 1 : -1))[0];
  return prior?.rate ?? 1;
}

export function buildNetWorth(dto: NetWorthDto): NetWorthModel {
  const parts = [...(dto.parts ?? [])].sort((a, b) => a.order - b.order);
  const rates = dto.rates ?? [];
  const partColor: Record<string, string> = {};
  parts.filter((p) => p.type === "asset").forEach((p, i) => (partColor[p.id] = ASSET_COLORS[i % ASSET_COLORS.length]));
  parts.filter((p) => p.type === "liability").forEach((p, i) => (partColor[p.id] = LIABILITY_COLORS[i % LIABILITY_COLORS.length]));

  const entries: Entry[] = (dto.entries ?? [])
    .map((e) => {
      let assets = 0;
      let liabilities = 0;
      const pv: Record<string, PartValue> = {};
      for (const p of parts) {
        const value = Number(e.partValues?.[p.id] ?? 0);
        const rate = rateFor(rates, p.currency, e.exchangeRateDate);
        const base = value * rate;
        pv[p.id] = { value, rate, base };
        if (p.type === "asset") assets += base;
        else liabilities += base;
      }
      return { id: e.id, date: e.date, ym: ymOf(e.date), exchangeRateDate: e.exchangeRateDate, pv, assets, liabilities, net: assets - liabilities };
    })
    .sort((a, b) => a.ym - b.ym);

  const byYm = new Map(entries.map((e) => [e.ym, e]));
  // Entries are snapshots on the 1st, so a month's change is next month's snapshot minus its own (June = 1 Jul − 1 Jun).
  const monthly = entries
    .filter((e) => byYm.has(e.ym + 1))
    .map((e) => ({ ym: e.ym, diff: byYm.get(e.ym + 1)!.net - e.net }));

  return {
    parts,
    entries,
    goals: dto.goals ?? [],
    rates,
    byYm,
    last: entries.at(-1),
    prev: entries.at(-2),
    monthly,
    partColor,
  };
}

export const entryMonthsAgo = (m: NetWorthModel, n: number) => (m.last ? m.byYm.get(m.last.ym - n) : undefined);

/** Reference entry used for "last 12 months" statistics: exactly 12 months back or the oldest available. */
export const yearAgoEntry = (m: NetWorthModel) => entryMonthsAgo(m, 12) ?? m.entries[0];

export const debtRatio = (e: Entry) => (e.assets > 0 ? e.liabilities / e.assets : 0);

export function monthlyPace(m: NetWorthModel) {
  if (!m.last) return 0;
  const ref = yearAgoEntry(m);
  const span = m.last.ym - ref.ym;
  return span > 0 ? (m.last.net - ref.net) / span : 0;
}

export interface GoalInfo {
  parts: NetWorthPart[];
  current: number;
  months: number;
  monthly: number;
  progress: number;
  pace: number;
  onTrack: boolean;
  overdue: boolean;
  deadlineYm: number;
  /** Goal value in each entry, oldest first. */
  history: { ym: number; value: number }[];
}

/** Monthly amount needed to reach `target` from `current` in `months`, with monthly compounding at `annualRate` %. */
export function requiredMonthly(current: number, target: number, months: number, annualRate: number) {
  const i = annualRate / 1200;
  if (months <= 0) return target - current;
  if (i === 0) return (target - current) / months;
  const growth = Math.pow(1 + i, months);
  return ((1 + i) * target - current * growth) / (((1 + i) * (growth - 1)) / i);
}

export function goalValue(parts: NetWorthPart[], entry: Entry | undefined) {
  if (!entry) return 0;
  const isMix = parts.some((p) => p.type === "asset") && parts.some((p) => p.type === "liability");
  return parts.reduce((s, p) => s + (!isMix || p.type === "asset" ? 1 : -1) * (entry.pv[p.id]?.base ?? 0), 0);
}

export function goalInfo(m: NetWorthModel, goal: Pick<NetWorthGoal, "parts" | "deadline" | "value" | "returnRate">, now = new Date()): GoalInfo {
  const parts = m.parts.filter((p) => goal.parts.includes(p.id));
  const history = m.entries.map((e) => ({ ym: e.ym, value: goalValue(parts, e) }));
  const current = goalValue(parts, m.last);
  const deadlineYm = ymOf(goal.deadline);
  const rawMonths = deadlineYm - ymFromDate(now);
  const months = Math.max(1, rawMonths);
  const monthly = requiredMonthly(current, goal.value, months, goal.returnRate);
  const growth = goal.value > current;
  const start = growth ? 0 : Math.max(current, ...history.map((h) => h.value));
  const progress = growth ? (goal.value > 0 ? clamp(current / goal.value, 0, 1) : 1) : start === goal.value ? 1 : clamp((start - current) / (start - goal.value), 0, 1);
  const ref = yearAgoEntry(m);
  const span = m.last && ref ? m.last.ym - ref.ym : 0;
  const pace = span > 0 ? (current - goalValue(parts, ref)) / span : 0;
  const reached = growth ? current >= goal.value : current <= goal.value;
  const onTrack = reached || (monthly >= 0 ? pace >= monthly : pace <= monthly);
  return { parts, current, months, monthly, progress, pace, onTrack, overdue: rawMonths < 0, deadlineYm, history };
}

export interface YearSummary {
  year: number;
  value: number;
  pct: number;
  avg: number;
  partial: boolean;
}

/** Change of net worth per calendar year; January of the next year closes the year (as in the original app). */
export function yearsSummary(m: NetWorthModel): YearSummary[] {
  const years = [...new Set(m.entries.map((e) => yearOf(e.ym)))];
  const out: YearSummary[] = [];
  for (const year of years) {
    const es = m.entries.filter((e) => yearOf(e.ym) === year || (yearOf(e.ym) === year + 1 && monthOf(e.ym) === 0));
    if (es.length < 2) continue;
    const first = es[0];
    const last = es[es.length - 1];
    const months = last.ym - first.ym;
    if (!months) continue;
    out.push({
      year,
      value: last.net - first.net,
      pct: first.net ? (last.net - first.net) / Math.abs(first.net) : 0,
      avg: (last.net - first.net) / months,
      partial: months < 12,
    });
  }
  return out;
}

export interface WaterfallItem {
  part: NetWorthPart;
  /** Contribution to the net worth change: positive increases net worth. */
  delta: number;
}

export function lastChanges(m: NetWorthModel): WaterfallItem[] {
  if (!m.last || !m.prev) return [];
  const { last, prev } = m;
  return m.parts
    .map((part) => {
      const d = (last.pv[part.id]?.base ?? 0) - (prev.pv[part.id]?.base ?? 0);
      return { part, delta: part.type === "asset" ? d : -d };
    })
    .filter((i) => Math.abs(i.delta) > 0.005)
    .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));
}

/**
 * Month the user should fill in now, if any: the current month while it has no entry, or the next month
 * during the last three days of the current one (when the current month is already filled in).
 */
export function dueEntryYm(m: NetWorthModel, now = new Date()): number | undefined {
  const current = ymFromDate(now);
  if (!m.byYm.has(current)) return current;
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  if (now.getDate() > daysInMonth - 3 && !m.byYm.has(current + 1)) return current + 1;
  return undefined;
}

/** Month for a new entry: the current month if it has no entry yet, otherwise the month after the latest entry. */
export function suggestedEntryYm(m: NetWorthModel, now = new Date()) {
  const current = ymFromDate(now);
  if (!m.byYm.has(current)) return current;
  let ym = Math.max(current, m.last?.ym ?? current) + 1;
  while (m.byYm.has(ym)) ym++;
  return ym;
}
