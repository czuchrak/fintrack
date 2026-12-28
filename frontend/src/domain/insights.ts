import type { NetWorthPart, StandardGoal } from "@/api/types";
import { ymFromDate } from "@/lib/months";
import { sortedGoals } from "./goals";
import { changesBetween, goalInfo, monthlyPace, yearAgoEntry, type Entry, type NetWorthModel, type WaterfallItem } from "./netWorth";

export interface CurrencySum {
  currency: string;
  value: number;
  rate: number;
}

export type Insight =
  | { kind: "outdated"; part: NetWorthPart; months: number; share: number }
  | { kind: "goalPace"; goal: StandardGoal; faster: boolean; pace: number; deadlineYm: number; sinceYm: number }
  | { kind: "milestoneReached"; target: number; net: number }
  | { kind: "dollarMillionReached" }
  | { kind: "milestone"; target: number; missing: number; ym: number }
  | { kind: "dollarMillion"; missing: number; ym: number }
  | { kind: "debtFree"; amount: number; sinceYm: number }
  | { kind: "netChange"; change: number; pct: number | null; months: number }
  | { kind: "drivers"; up?: WaterfallItem; down?: WaterfallItem; sinceYm: number }
  | { kind: "debtDown"; amount: number; pct: number; sinceYm: number }
  | { kind: "liabilityDown"; part: NetWorthPart; amount: number; avg: number; sinceYm: number }
  | { kind: "streak"; months: number; best: number }
  | { kind: "record" }
  | { kind: "belowRecord"; amount: number; ym: number }
  | { kind: "fx"; type: NetWorthPart["type"]; total: number; share: number; sums: CurrencySum[] }
  | { kind: "bestWorst"; best: { ym: number; diff: number }; worst: { ym: number; diff: number } };

const OUTDATED_MONTHS = 12;
const OUTDATED_MIN_SHARE = 0.1;
const RECENT_MONTHS = 3;
const MIN_STREAK = 3;
/** Without an entry for longer than this, forecasts would describe the past. */
const MAX_ENTRY_AGE = 3;
const MAX_MILESTONE_MONTHS = 12;
/** Changes smaller than this part of the assets (or liabilities, when bigger) are not worth mentioning. */
const NOTICEABLE_SHARE = 0.01;
const DOLLAR_MILLION = 1_000_000;
const HALF_CENT = 0.005;

/** The first of 0, 10k, 20k, 50k, 100k, 200k, 500k, 1M… above `net`. */
export function nextMilestone(net: number) {
  if (net < 0) return 0;
  for (let unit = 10_000; ; unit *= 10) {
    const step = [1, 2, 5].find((s) => s * unit > net);
    if (step) return step * unit;
  }
}

/** Insights about the user's data, the most important first. They rely only on what every account has: type, currency and history. */
export function buildInsights(m: NetWorthModel, now = new Date()): Insight[] {
  if (!m.last) return [];
  const isCurrent = ymFromDate(now) - m.last.ym <= MAX_ENTRY_AGE;
  const goals = isCurrent ? goalPaces(m, now) : [];
  const debts = debtInsights(m);
  return [
    ...outdated(m),
    ...goals.filter((g) => !g.faster),
    ...(isCurrent ? milestones(m, now) : []),
    ...goals.filter((g) => g.faster),
    ...debts.filter((d) => d.kind === "debtFree"),
    ...netChange(m),
    ...drivers(m),
    ...debts.filter((d) => d.kind !== "debtFree"),
    ...streakOrRecord(m),
    ...foreignCurrencies(m),
    ...bestWorst(m),
  ];
}

const noticeable = (e: Entry) => Math.max(e.assets, e.liabilities) * NOTICEABLE_SHARE;

/** The biggest asset whose value has not been touched for a long time. */
function outdated(m: NetWorthModel): Insight[] {
  const last = m.last!;
  const found = m.parts
    .filter((p) => p.type === "asset" && last.assets > 0 && last.pv[p.id].base / last.assets >= OUTDATED_MIN_SHARE)
    .map((part) => {
      const changed = m.entries.findLastIndex((e) => e.pv[part.id].value !== last.pv[part.id].value);
      return { kind: "outdated" as const, part, months: last.ym - m.entries[changed + 1].ym, share: last.pv[part.id].base / last.assets };
    })
    .filter((i) => i.months >= OUTDATED_MONTHS)
    .sort((a, b) => b.share - a.share);
  return found.slice(0, 1);
}

/** Goals for which the recent pace leads to a different result than the long-term one. */
function goalPaces(m: NetWorthModel, now: Date) {
  const recentRef = m.byYm.get(m.last!.ym - RECENT_MONTHS);
  const ref = yearAgoEntry(m);
  if (!recentRef || ref.ym >= recentRef.ym) return [];
  const recentEntries = m.entries.filter((e) => e.ym >= recentRef.ym);
  const recent: NetWorthModel = { ...m, entries: recentEntries, byYm: new Map(recentEntries.map((e) => [e.ym, e])) };
  return sortedGoals(m, now).flatMap((g) => {
    if (g.kind !== "standard" || g.info.overdue) return [];
    const info = goalInfo(recent, g.goal, now);
    if (info.onTrack === g.info.onTrack) return [];
    return [{ kind: "goalPace" as const, goal: g.goal, faster: info.onTrack, pace: info.pace, deadlineYm: info.deadlineYm, sinceYm: ref.ym }];
  });
}

function milestones(m: NetWorthModel, now: Date): Insight[] {
  const last = m.last!;
  const out: Insight[] = [];
  const pace = last.ym - yearAgoEntry(m).ym >= RECENT_MONTHS ? monthlyPace(m) : 0;
  const reachYm = (missing: number) => {
    const months = pace > 0 ? Math.ceil(missing / pace) : Infinity;
    return months <= MAX_MILESTONE_MONTHS && last.ym + months >= ymFromDate(now) ? last.ym + months : null;
  };

  let next = nextMilestone(m.prev?.net ?? last.net);
  let reached: number | undefined;
  while (next <= last.net) {
    reached = next;
    next = nextMilestone(next);
  }
  if (reached !== undefined) out.push({ kind: "milestoneReached", target: reached, net: last.net });
  else {
    const target = nextMilestone(last.net);
    const ym = reachYm(target - last.net);
    if (ym !== null) out.push({ kind: "milestone", target, missing: target - last.net, ym });
  }

  const million = dollarMillion(m, last);
  if (million !== null) {
    const prevMillion = m.prev ? dollarMillion(m, m.prev) : null;
    if (last.net >= million) {
      if (m.prev && prevMillion !== null && m.prev.net < prevMillion) out.unshift({ kind: "dollarMillionReached" });
    } else {
      const ym = reachYm(million - last.net);
      if (ym !== null) out.push({ kind: "dollarMillion", missing: million - last.net, ym });
    }
  }
  return out;
}

/** A million dollars in the base currency; null when the USD rate is unknown. */
function dollarMillion(m: NetWorthModel, e: Entry) {
  const rate = m.rates
    .filter((r) => r.currency === "USD" && r.date <= e.exchangeRateDate)
    .reduce<{ date: string; rate: number } | null>((a, r) => (!a || r.date > a.date ? r : a), null);
  return rate && rate.rate * DOLLAR_MILLION;
}

function netChange(m: NetWorthModel): Insight[] {
  const last = m.last!;
  const ref = yearAgoEntry(m);
  if (ref === last) return [];
  const change = last.net - ref.net;
  return [{ kind: "netChange", change, pct: ref.net ? change / Math.abs(ref.net) : null, months: last.ym - ref.ym }];
}

function drivers(m: NetWorthModel): Insight[] {
  const ref = yearAgoEntry(m);
  const changes = changesBetween(m, ref, m.last!).filter((c) => Math.abs(c.delta) >= noticeable(m.last!));
  if (changes.length < 2) return [];
  return [{ kind: "drivers", up: changes.find((c) => c.delta > 0), down: changes.find((c) => c.delta < 0), sinceYm: ref.ym }];
}

function debtInsights(m: NetWorthModel): Insight[] {
  const last = m.last!;
  const ref = yearAgoEntry(m);
  const sinceYm = ref.ym;
  const amount = ref.liabilities - last.liabilities;
  if (ref.liabilities > HALF_CENT && last.liabilities < HALF_CENT) return [{ kind: "debtFree", amount, sinceYm }];
  if (amount > HALF_CENT && amount >= noticeable(last)) return [{ kind: "debtDown", amount, pct: -amount / ref.liabilities, sinceYm }];
  const paid = changesBetween(m, ref, last).find((c) => c.part.type === "liability" && c.delta > 0);
  if (!paid || paid.delta < noticeable(last)) return [];
  return [{ kind: "liabilityDown", part: paid.part, amount: paid.delta, avg: paid.delta / (last.ym - ref.ym), sinceYm }];
}

function streakOrRecord(m: NetWorthModel): Insight[] {
  const last = m.last!;
  if (m.entries.length < 2) return [];
  let streak = 0;
  let best = 0;
  m.entries.forEach((e, i) => {
    const prev = m.entries[i - 1];
    streak = prev && e.ym === prev.ym + 1 && e.net - prev.net > HALF_CENT ? streak + 1 : 0;
    best = Math.max(best, streak);
  });
  const out: Insight[] = streak >= MIN_STREAK ? [{ kind: "streak", months: streak, best }] : [];
  const record = m.entries.slice(0, -1).reduce((a, e) => (e.net > a.net ? e : a));
  if (record.net - last.net > HALF_CENT) out.push({ kind: "belowRecord", amount: record.net - last.net, ym: record.ym });
  else if (!out.length && last.net - record.net > HALF_CENT) out.push({ kind: "record" });
  return out;
}

function foreignCurrencies(m: NetWorthModel): Insight[] {
  const last = m.last!;
  return (["asset", "liability"] as const).flatMap((type) => {
    const sums = new Map<string, CurrencySum>();
    let total = 0;
    for (const p of m.parts.filter((p) => p.type === type && p.currency !== "PLN" && last.pv[p.id].value)) {
      const { value, rate, base } = last.pv[p.id];
      sums.set(p.currency, { currency: p.currency, value: (sums.get(p.currency)?.value ?? 0) + value, rate });
      total += base;
    }
    if (!sums.size) return [];
    const all = type === "asset" ? last.assets : last.liabilities;
    return [{ kind: "fx" as const, type, total, share: all > 0 ? total / all : 0, sums: [...sums.values()].sort((a, b) => b.value * b.rate - a.value * a.rate) }];
  });
}

function bestWorst(m: NetWorthModel): Insight[] {
  if (m.monthly.length < 2) return [];
  const best = m.monthly.reduce((a, x) => (x.diff > a.diff ? x : a));
  const worst = m.monthly.reduce((a, x) => (x.diff < a.diff ? x : a));
  return best.diff - worst.diff > HALF_CENT ? [{ kind: "bestWorst", best, worst }] : [];
}
