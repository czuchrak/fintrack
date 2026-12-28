import { describe, expect, it } from "vitest";
import type { FirePlan, FireTarget } from "@/api/types";
import { fireInfo, neededCapital } from "./fire";
import { buildNetWorth } from "./netWorth";

const now = new Date(2026, 11, 28);
const part = { id: "a", name: "A", type: "asset" as const, isVisible: true, order: 1, currency: "PLN" };
const modelWith = (value: number) =>
  buildNetWorth({ parts: [part], entries: [{ id: "1", date: "2026-12-01", partValues: { a: value }, exchangeRateDate: "2026-12-01T00:00:00" }], goals: [], rates: [] });

const plan: FirePlan = {
  monthlyNeed: 10_000,
  monthlyDeposit: 4000,
  withdrawalRate: 3.5,
  lastsUntilYear: null,
  retirementReturnRate: null,
  leanPercent: 70,
  fatPercent: 150,
  partTimeIncome: null,
  partTimeUntilYear: null,
  retirementYear: null,
  mainTarget: "classic",
};
const info = (changes: Partial<FirePlan> = {}, value = 300_000, returnRate = 5) =>
  fireInfo(modelWith(value), { parts: ["a"], returnRate, fire: { ...plan, ...changes } }, now);
const milestone = (i: ReturnType<typeof info>, target: FireTarget) => i.milestones.find((m) => m.target === target)!;
const untilYear = { withdrawalRate: null, lastsUntilYear: 2085, retirementReturnRate: 2 };

describe("fireInfo", () => {
  it("projects the capital and the payout that spends it by 2085", () => {
    const { rows } = info(untilYear);
    for (const [year, capital, monthly, rate] of [
      [2026, 300_000, 725.56, 2.9],
      [2036, 1_092_407.23, 2931.65, 3.22],
      [2046, 2_383_155.11, 7382.05, 3.72],
      [2053, 3_744_154.97, 13_295.06, 4.26],
    ]) {
      const row = rows.find((r) => r.year === year)!;
      expect(Math.abs(row.capital / capital - 1)).toBeLessThan(1e-4);
      expect(Math.abs(row.monthly / monthly - 1)).toBeLessThan(1e-4);
      expect(row.rate * 100).toBeCloseTo(rate, 1);
    }
  });

  it("finds the year of every target with a fixed withdrawal rate", () => {
    const i = info({ retirementYear: 2053, partTimeIncome: 4000, partTimeUntilYear: 2061 });
    expect(Object.fromEntries(i.milestones.map((m) => [m.target, m.year]))).toEqual({ coast: 2048, lean: 2047, barista: 2047, classic: 2052, fat: 2059 });
    expect(i.main.needed).toBeCloseTo(120_000 / 0.035, 6);
    expect([i.earliest, i.latest]).toEqual([2050, 2055]);
    expect(i.todayMonthly).toBeCloseTo(875, 1);
    expect(i.todayShare).toBeCloseTo(0.0875, 4);
    expect(i.rows.find((r) => r.year === 2052)!.reached).toEqual(["classic"]);
    expect(i.rows[0].deposits).toBe(0);
    expect(i.rows[1].deposits).toBe(48_000);
    expect(i.rows[i.chartRows - 1].year).toBe(2057);
    expect(i.rows[i.mainRows - 1].year).toBe(2061); // the Barista retirement
  });

  it("shows where Coast leads when the deposits stop", () => {
    const i = info({ retirementYear: 2060 });
    const coast = i.coast!;
    const at = (year: number) => i.rows.find((r) => r.year === year)!;
    expect(coast).toMatchObject({ year: milestone(i, "coast").year, retirementYear: 2060 });
    expect(coast.monthly).toBeGreaterThanOrEqual(10_000);
    expect(coast.capital).toBeCloseTo(at(coast.year).capital * Math.pow(1.05, 2060 - coast.year), 2);
    expect(at(coast.year).coastCapital).toBe(at(coast.year).capital);
    expect(at(coast.year - 1).coastCapital).toBeNull();
    expect(at(2060).coastCapital).toBeCloseTo(coast.capital, 6);
    // The retirement year is visible without expanding the table, although Classic is reached in 2052.
    expect(i.rows[i.mainRows - 1].year).toBe(2060);
    expect(info().coast).toBeNull();
    expect(info({ retirementYear: 2060, monthlyDeposit: 0 }, 1000).coast).toBeNull();
  });

  it("shows where Barista leads when part-time work ends", () => {
    for (const changes of [{}, untilYear]) {
      const i = info({ ...changes, partTimeIncome: 4000, partTimeUntilYear: 2061 });
      const barista = i.barista!;
      const at = (year: number) => i.rows.find((r) => r.year === year)!;
      expect(barista).toMatchObject({ year: milestone(i, "barista").year, retirementYear: 2061, withdrawal: 6000 });
      // Reaching the target must be enough to cover the full need afterwards.
      expect(barista.monthly).toBeGreaterThanOrEqual(10_000);
      expect(at(barista.year).baristaCapital).toBe(at(barista.year).capital);
      expect(at(barista.year - 1).baristaCapital).toBeNull();
      expect(at(2061).baristaCapital).toBeCloseTo(barista.capital, 6);
      expect(i.rows[i.mainRows - 1].year).toBe(2061);
      expect(i.rows[i.chartRows - 1].year).toBeLessThan(2061);
    }
    expect(info().barista).toBeNull();
    // Part-time work that ends before Barista is reached, or after the money runs out, has no such phase.
    expect(info({ partTimeIncome: 4000, partTimeUntilYear: 2030 }).barista).toBeNull();
    expect(info({ ...untilYear, partTimeIncome: 4000, partTimeUntilYear: 2090 }).barista).toBeNull();
  });

  it("compares Barista with working full-time until Classic", () => {
    const i = info({ partTimeIncome: 4000, partTimeUntilYear: 2055 });
    const [barista, classic] = [milestone(i, "barista").year!, milestone(i, "classic").year!];
    expect(barista).toBeLessThan(classic);
    expect(i.baristaTradeOff).toEqual({ classicYear: classic, earlier: classic - barista, later: 2055 - classic });
    // Part-time work that ends before Barista starts gives nothing over Classic.
    expect(info({ partTimeIncome: 4000, partTimeUntilYear: 2030 }).baristaTradeOff).toMatchObject({ earlier: 0 });
    expect(info().baristaTradeOff).toBeNull();
    expect(info({ partTimeIncome: 4000, partTimeUntilYear: 2055 }, 4_000_000).baristaTradeOff).toBeNull();
  });

  it("needs the same capital for Barista as for Coast when part-time work covers the whole need", () => {
    const fire = { ...plan, partTimeIncome: 10_000, partTimeUntilYear: 2055, retirementYear: 2055 };
    expect(neededCapital(fire, "barista", 2040, 5)).toBeCloseTo(neededCapital(fire, "coast", 2040, 5)!, 6);
  });

  it("is just enough to retire when Barista starts with exactly the needed capital", () => {
    const fire = { partTimeIncome: 4000, partTimeUntilYear: 2036 };
    const needed = neededCapital({ ...plan, ...fire }, "barista", 2026, 5)!;
    expect(info(fire, needed + 0.01, 5).barista!.monthly).toBeCloseTo(10_000, 1);
  });

  it("needs less capital the later the retirement when it is spent by a given year", () => {
    expect(info(untilYear).main.year).toBe(2050);
  });

  it("marks Barista and Coast as not configured without their details", () => {
    const i = info();
    for (const target of ["barista", "coast"] as const) expect(milestone(i, target)).toMatchObject({ configured: false, year: null });
  });

  it("treats part-time income that ended as no income", () => {
    const i = info({ partTimeIncome: 4000, partTimeUntilYear: 2027 });
    expect(milestone(i, "barista").year).toBe(milestone(i, "classic").year);
  });

  it("reports reached and unreachable targets", () => {
    expect(info({}, 4_000_000).main).toMatchObject({ reached: true, year: 2026, progress: 1 });
    const never = info({ monthlyDeposit: 0 }, 100_000, 0);
    expect(never.main).toMatchObject({ reached: false, year: null });
    expect(never.rows).toHaveLength(30);
  });

  it("handles a horizon or retirement year that has already passed", () => {
    const i = info({ ...untilYear, lastsUntilYear: 2026, retirementYear: 2020 });
    expect(i.milestones.every((m) => m.year === null && !m.reached)).toBe(true);
    expect(i.todayMonthly).toBe(0);
  });
});
