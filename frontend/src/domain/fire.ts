import type { FireGoal, FirePlan, FireTarget, NetWorthGoal, NetWorthPart } from "@/api/types";
import { goalValue, type NetWorthModel } from "./netWorth";

export const FIRE_TARGETS: FireTarget[] = ["coast", "lean", "barista", "classic", "fat"];

const MAX_YEARS = 100;
const MIN_ROWS = 30;
const EXTRA_ROWS = 5;

export const isFireGoal = (g: NetWorthGoal): g is FireGoal => !!g.fire;

export interface FireMilestone {
  target: FireTarget;
  /** False while the plan lacks the part-time income (Barista) or the retirement year (Coast). */
  configured: boolean;
  monthly: number;
  /** Capital needed in `year`, or today when the target is never reached. */
  needed: number;
  /** Null when the target is never reached. */
  year: number | null;
  reached: boolean;
  progress: number;
}

export interface FireRow {
  year: number;
  deposits: number;
  capital: number;
  /** Monthly payout when retiring that year. */
  monthly: number;
  share: number;
  /** Yearly withdrawal as a fraction of the capital. */
  rate: number;
  reached: FireTarget[];
  /** Capital without deposits from the Coast year up to the retirement year; null outside of it. */
  coastCapital: number | null;
  /** Capital from the start of part-time work up to the full retirement; null outside of it. */
  baristaCapital: number | null;
}

/** Outcome of stopping the deposits (Coast) or going part-time (Barista) in `year` and retiring in `retirementYear`. */
export interface PhasePlan {
  year: number;
  retirementYear: number;
  /** Monthly amount taken from the capital until the retirement: 0 for Coast. */
  withdrawal: number;
  /** Capital and monthly payout in the retirement year. */
  capital: number;
  monthly: number;
}

export interface BaristaTradeOff {
  classicYear: number;
  /** Years of full-time work saved; 0 or less when Barista is not faster than Classic. */
  earlier: number;
  /** Years the full retirement is delayed. */
  later: number;
}

export interface FireInfo {
  parts: NetWorthPart[];
  current: number;
  history: { ym: number; value: number }[];
  milestones: FireMilestone[];
  main: FireMilestone;
  /** Null when Coast is not configured or never reached. */
  coast: PhasePlan | null;
  /** Null when Barista is not configured, never reached or not earlier than the end of part-time work. */
  barista: PhasePlan | null;
  /** Barista compared with working full-time until Classic; null when there is nothing to compare. */
  baristaTradeOff: BaristaTradeOff | null;
  /** Year of the main target with the return 1 pp higher / lower. */
  earliest: number | null;
  latest: number | null;
  todayMonthly: number;
  todayShare: number;
  rows: FireRow[];
  /** Number of rows up to a few years after the main target, including the Coast and Barista retirement years. */
  mainRows: number;
  /** Like `mainRows`, but limited to the main target. */
  chartRows: number;
}

/** Present value of 1 paid at the end of each of `years` years at rate `r`. */
const annuity = (r: number, years: number) => (years <= 0 ? 0 : r === 0 ? years : (1 - Math.pow(1 + r, -years)) / r);

/** Capital that pays 1 a year when retiring in `year`; null when there are no years left to fund. */
function capitalFactor(plan: FirePlan, year: number) {
  if (plan.lastsUntilYear === null) return 100 / plan.withdrawalRate!;
  const years = plan.lastsUntilYear - year;
  return years > 0 ? annuity(plan.retirementReturnRate! / 100, years) : null;
}

/** Monthly amount part-time work leaves to be covered by the capital. */
const partTimeGap = (plan: FirePlan) => Math.max(0, plan.monthlyNeed - (plan.partTimeIncome ?? 0));

function isConfigured(plan: FirePlan, target: FireTarget) {
  if (target === "barista") return plan.partTimeIncome !== null && plan.partTimeUntilYear !== null;
  return target !== "coast" || plan.retirementYear !== null;
}

function monthlyNeed(plan: FirePlan, target: FireTarget) {
  const percent = target === "lean" ? plan.leanPercent : target === "fat" ? plan.fatPercent : 100;
  return (plan.monthlyNeed * percent) / 100;
}

/** Capital needed to reach `target` in `year`; null when it can't be reached that year. */
export function neededCapital(plan: FirePlan, target: FireTarget, year: number, annualReturn: number): number | null {
  if (!isConfigured(plan, target)) return null;
  if (target === "coast") {
    const years = plan.retirementYear! - year;
    const needed = years >= 0 ? neededCapital(plan, "classic", plan.retirementYear!, annualReturn) : null;
    return needed === null ? null : needed / Math.pow(1 + annualReturn / 100, years);
  }
  const factor = capitalFactor(plan, year);
  if (factor === null) return null;
  const end = Math.min(plan.partTimeUntilYear ?? year, plan.lastsUntilYear ?? Infinity);
  if (target !== "barista" || end <= year) return monthlyNeed(plan, target) * 12 * factor;
  // The capital keeps its usual return until the full retirement, as with Coast, but also covers the gap left by the part-time income.
  const atRetirement = plan.monthlyNeed * 12 * (capitalFactor(plan, end) ?? 0);
  const r = annualReturn / 100;
  return atRetirement / Math.pow(1 + r, end - year) + partTimeGap(plan) * 12 * annuity(r, end - year);
}

/** Capital in each of the next years: the yearly return on the previous year's capital plus the year's deposits. */
function project(current: number, plan: FirePlan, annualReturn: number, years: number) {
  const out = [current];
  for (let k = 1; k <= years; k++) out.push(out[k - 1] * (1 + annualReturn / 100) + plan.monthlyDeposit * 12);
  return out;
}

function reachYear(capital: number[], plan: FirePlan, target: FireTarget, startYear: number, annualReturn: number) {
  const k = capital.findIndex((c, i) => {
    const needed = neededCapital(plan, target, startYear + i, annualReturn);
    return needed !== null && c >= needed;
  });
  return k < 0 ? null : startYear + k;
}

export function fireInfo(m: NetWorthModel, goal: Pick<FireGoal, "parts" | "returnRate" | "fire">, now = new Date()): FireInfo {
  const { fire: plan, returnRate } = goal;
  const parts = m.parts.filter((p) => goal.parts.includes(p.id));
  const current = goalValue(parts, m.last);
  const startYear = now.getFullYear();
  const years = plan.lastsUntilYear === null ? MAX_YEARS : Math.max(0, Math.min(MAX_YEARS, plan.lastsUntilYear - 1 - startYear));
  const capital = project(current, plan, returnRate, years);

  const milestones = FIRE_TARGETS.map((target): FireMilestone => {
    const year = reachYear(capital, plan, target, startYear, returnRate);
    const reached = year === startYear;
    const needed = neededCapital(plan, target, year ?? startYear, returnRate) ?? 0;
    const progress = reached ? 1 : needed > 0 ? Math.max(0, Math.min(0.99, current / needed)) : 0;
    return { target, configured: isConfigured(plan, target), monthly: monthlyNeed(plan, target), needed, year, reached, progress };
  });
  const main = milestones.find((x) => x.target === plan.mainTarget)!;

  const yearAt = (rate: number) => reachYear(project(current, plan, rate, years), plan, plan.mainTarget, startYear, rate);
  const payout = (value: number, year: number) => {
    const factor = capitalFactor(plan, year);
    const rate = factor ? 1 / factor : 0;
    return { rate, monthly: (Math.max(0, value) * rate) / 12 };
  };
  /** Follows the capital from the year `target` is reached to `retirementYear`, without deposits. */
  const phase = (target: FireTarget, retirementYear: number | null, withdrawal: number) => {
    const year = milestones.find((x) => x.target === target)!.year;
    if (year === null || retirementYear === null || year > retirementYear || capitalFactor(plan, retirementYear) === null) return null;
    const path = [capital[year - startYear]];
    for (let y = year; y < retirementYear; y++) path.push(path[path.length - 1] * (1 + returnRate / 100) - withdrawal * 12);
    const end = path[path.length - 1];
    return { path, plan: { year, retirementYear, withdrawal, capital: end, monthly: payout(end, retirementYear).monthly } };
  };
  const coast = phase("coast", plan.retirementYear, 0);
  const partTime = phase("barista", plan.partTimeUntilYear, partTimeGap(plan));
  const barista = partTime && partTime.plan.year < partTime.plan.retirementYear ? partTime : null;
  const tradeOff = (): BaristaTradeOff | null => {
    const year = milestones.find((x) => x.target === "barista")!.year;
    const classic = milestones.find((x) => x.target === "classic")!;
    if (year === null || classic.year === null || classic.reached) return null;
    const earlier = classic.year - year;
    return barista || earlier <= 0 ? { classicYear: classic.year, earlier, later: plan.partTimeUntilYear! - classic.year } : null;
  };
  const capitalIn = (p: typeof coast, year: number) => p?.path[year - p.plan.year] ?? null;
  const phaseRows = (p: typeof coast) => (p ? p.plan.retirementYear - startYear + 1 : 0);
  const rowsUpTo = (year: number | null) => (year === null ? MIN_ROWS : year - startYear + 1 + EXTRA_ROWS);
  const rowCount = Math.max(MIN_ROWS, phaseRows(coast), phaseRows(barista), ...milestones.map((x) => rowsUpTo(x.year)));
  const rows = capital.slice(0, rowCount).map((value, k): FireRow => {
    const year = startYear + k;
    const { rate, monthly } = payout(value, year);
    return {
      year,
      deposits: k ? plan.monthlyDeposit * 12 : 0,
      capital: value,
      monthly,
      share: monthly / plan.monthlyNeed,
      rate,
      reached: milestones.filter((x) => x.year === year).map((x) => x.target),
      coastCapital: capitalIn(coast, year),
      baristaCapital: capitalIn(barista, year),
    };
  });

  return {
    parts,
    current,
    history: m.entries.map((e) => ({ ym: e.ym, value: goalValue(parts, e) })),
    milestones,
    main,
    coast: coast?.plan ?? null,
    barista: barista?.plan ?? null,
    baristaTradeOff: tradeOff(),
    earliest: yearAt(returnRate + 1),
    latest: yearAt(returnRate - 1),
    todayMonthly: rows[0].monthly,
    todayShare: rows[0].share,
    rows,
    mainRows: Math.min(rows.length, Math.max(phaseRows(coast), phaseRows(barista), rowsUpTo(main.year))),
    chartRows: Math.min(rows.length, Math.max(main.target === "coast" ? phaseRows(coast) : main.target === "barista" ? phaseRows(barista) : 0, rowsUpTo(main.year))),
  };
}
