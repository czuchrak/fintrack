import { describe, expect, it } from "vitest";
import type { NetWorthDto, NetWorthPart } from "@/api/types";
import { ymOf, ymToIsoDate } from "@/lib/months";
import { buildInsights, nextMilestone, type Insight } from "./insights";
import { buildNetWorth } from "./netWorth";

const NOW = new Date(2026, 11, 28);
const LAST = ymOf("2026-12-01");

const part = (id: string, type: "asset" | "liability" = "asset", currency = "PLN"): NetWorthPart => ({ id, name: id, type, currency, isVisible: true, order: 1, icon: null }) as NetWorthPart;

/** Each series holds the values of a part in consecutive months up to `lastYm`; null skips the month. */
function insights(parts: NetWorthPart[], series: Record<string, (number | null)[]>, extra: Partial<NetWorthDto> & { lastYm?: number } = {}) {
  const { lastYm = LAST, ...dto } = extra;
  const length = Object.values(series)[0].length;
  const entries = Array.from({ length }, (_, i) => i)
    .filter((i) => Object.values(series)[0][i] !== null)
    .map((i) => {
      const date = ymToIsoDate(lastYm - length + 1 + i);
      return { id: date, date, exchangeRateDate: `${date}T00:00:00`, partValues: Object.fromEntries(Object.entries(series).map(([id, v]) => [id, v[i]!])) };
    });
  return buildInsights(buildNetWorth({ parts, entries, goals: [], rates: [], ...dto } as NetWorthDto), NOW);
}
const find = <K extends Insight["kind"]>(list: Insight[], kind: K) => list.find((i) => i.kind === kind) as Extract<Insight, { kind: K }> | undefined;
const line = (length: number, from: number, step: number) => Array.from({ length }, (_, i) => from + i * step);
const usd = (rate: number) => [{ currency: "USD", date: "2020-01-01T00:00:00", rate }];
const cash = [part("cash")];
const withLoan = [part("cash"), part("loan", "liability")];

describe("nextMilestone", () => {
  it("follows the 1-2-5 series from 10k, and zero for a negative net worth", () => {
    expect([-5, 0, 9_999, 10_000, 20_000, 50_000, 100_000, 499_999, 500_000, 1_000_000, 2_000_000, 5_000_000].map(nextMilestone)).toEqual([
      0, 10_000, 10_000, 20_000, 50_000, 100_000, 200_000, 500_000, 1_000_000, 2_000_000, 5_000_000, 10_000_000,
    ]);
  });
});

describe("buildInsights", () => {
  it("handles no entries and a single entry", () => {
    expect(insights(cash, { cash: [null] })).toEqual([]);
    expect(insights(cash, { cash: [5000] })).toEqual([]);
    expect(insights([part("eur", "asset", "EUR")], { eur: [100] }).map((i) => i.kind)).toEqual(["fx"]);
  });

  it("forecasts the next milestone only when it is close and the data is current", () => {
    expect(find(insights(cash, { cash: line(13, 60_000, 2000) }), "milestone")).toEqual({ kind: "milestone", target: 100_000, missing: 16_000, ym: LAST + 8 });
    expect(find(insights(cash, { cash: line(13, 60_000, 100) }), "milestone")).toBeUndefined();
    expect(find(insights(cash, { cash: line(13, 90_000, -100) }), "milestone")).toBeUndefined();
    expect(find(insights(cash, { cash: line(3, 60_000, 5000) }), "milestone")).toBeUndefined();
    expect(find(insights(cash, { cash: line(13, 60_000, 2000) }, { lastYm: LAST - 3 }), "milestone")).toBeDefined();
    expect(find(insights(cash, { cash: line(13, 60_000, 2000) }, { lastYm: LAST - 4 }), "milestone")).toBeUndefined();
  });

  it("announces the highest milestone passed in the last entry", () => {
    const list = insights(cash, { cash: [9000, 9500, 55_000] });
    expect(find(list, "milestoneReached")?.target).toBe(50_000);
    expect(find(list, "milestone")).toBeUndefined();
  });

  it("treats zero as the milestone for a negative net worth", () => {
    const loan = line(13, 50_000, -1000);
    expect(find(insights(withLoan, { cash: line(13, 30_000, 0), loan }), "milestone")).toMatchObject({ target: 0, missing: 8000, ym: LAST + 8 });
    expect(find(insights(withLoan, { cash: line(13, 38_500, 0), loan }), "milestoneReached")?.target).toBe(0);
  });

  it("knows the dollar millionaire milestone when the USD rate is available", () => {
    const near = { cash: line(13, 3_280_000, 50_000) };
    expect(find(insights(cash, near, { rates: usd(4) }), "dollarMillion")).toEqual({ kind: "dollarMillion", missing: 120_000, ym: LAST + 3 });
    expect(find(insights(cash, near), "dollarMillion")).toBeUndefined();
    const reached = { cash: line(13, 3_420_000, 50_000) };
    expect(insights(cash, reached, { rates: usd(4) })[0].kind).toBe("dollarMillionReached");
    expect(find(insights(cash, { cash: line(13, 4_100_000, 50_000) }, { rates: usd(4) }), "dollarMillionReached")).toBeUndefined();
  });

  it("points at the biggest asset unchanged for at least 12 months", () => {
    const parts = [part("cash"), part("flat"), part("bike")];
    const series = (n: number) => ({ cash: line(n, 100_000, 1000), flat: line(n, 500_000, 0), bike: line(n, 1000, 0) });
    expect(insights(parts, series(13))[0]).toMatchObject({ kind: "outdated", part: { id: "flat" }, months: 12 });
    expect(find(insights(parts, series(12)), "outdated")).toBeUndefined();
    expect(find(insights(parts, { ...series(13), flat: line(13, 5000, 0) }), "outdated")).toBeUndefined();
    expect(find(insights(withLoan, { cash: line(13, 100_000, 1000), loan: line(13, 90_000, 0) }), "outdated")).toBeUndefined();
  });

  it("compares the recent goal pace with the long-term one", () => {
    const goals = [{ id: "g", name: "g", parts: ["cash"], deadline: "2027-10-01", value: 60_000, returnRate: 0 }] as NetWorthDto["goals"];
    const speedUp = [...line(10, 10_000, 0), 15_000, 20_000, 25_000];
    const slowDown = [...line(10, 0, 5000), 45_000, 45_000, 45_000];
    expect(find(insights(cash, { cash: speedUp }, { goals }), "goalPace")).toMatchObject({ faster: true, pace: 5000 });
    expect(insights(cash, { cash: slowDown }, { goals })[0]).toMatchObject({ kind: "goalPace", faster: false, pace: 0 });
    expect(find(insights(cash, { cash: line(13, 0, 5000) }, { goals }), "goalPace")).toBeUndefined();
    expect(find(insights(cash, { cash: speedUp }, { goals, lastYm: LAST - 4 }), "goalPace")).toBeUndefined();
    expect(find(insights(cash, { cash: speedUp }, { goals: [{ ...goals[0], deadline: "2026-01-01" }] as NetWorthDto["goals"] }), "goalPace")).toBeUndefined();
  });

  it("names what helped and what hurt the most", () => {
    const parts = [part("cash"), part("fund"), part("loan", "liability")];
    const both = find(insights(parts, { cash: [50_000, 40_000], fund: [50_000, 80_000], loan: [20_000, 15_000] }), "drivers")!;
    expect([both.up?.part.id, both.up?.delta, both.down?.part.id, both.down?.delta]).toEqual(["fund", 30_000, "cash", -10_000]);
    const up = find(insights(parts, { cash: [50_000, 60_000], fund: [50_000, 80_000], loan: [0, 0] }), "drivers")!;
    expect([up.up?.part.id, up.down]).toEqual(["fund", undefined]);
    expect(find(insights(parts, { cash: [50_000, 60_000], fund: [50_000, 50_001], loan: [0, 0] }), "drivers")).toBeUndefined();
  });

  it("describes debts as a whole, or a single one when the total has not dropped", () => {
    expect(find(insights(withLoan, { cash: [100_000, 100_000], loan: [50_000, 40_000] }), "debtDown")).toMatchObject({ amount: 10_000, pct: -0.2 });
    expect(find(insights(withLoan, { cash: [100_000, 100_000], loan: [50_000, 0] }), "debtFree")?.amount).toBe(50_000);
    expect(find(insights(withLoan, { cash: [100_000, 100_000], loan: [0, 0] }), "debtFree")).toBeUndefined();
    const parts = [...withLoan, part("card", "liability")];
    const list = insights(parts, { cash: [100_000, null, 100_000], loan: [50_000, null, 40_000], card: [0, null, 15_000] });
    expect(find(list, "liabilityDown")).toMatchObject({ part: { id: "loan" }, amount: 10_000, avg: 5000 });
    expect(find(list, "debtDown")).toBeUndefined();
  });

  it("works for users with liabilities only", () => {
    const kinds = insights([part("loan", "liability")], { loan: line(13, 50_000, -1000) }).map((i) => i.kind);
    expect(kinds).toEqual(["netChange", "debtDown", "streak"]);
  });

  it("counts growth months in a row and breaks the streak on gaps", () => {
    expect(find(insights(cash, { cash: line(6, 1000, 10) }), "streak")).toEqual({ kind: "streak", months: 5, best: 5 });
    expect(find(insights(cash, { cash: [...line(6, 1000, 10), 900, 910, 920, 930] }), "streak")).toEqual({ kind: "streak", months: 3, best: 5 });
    const gap = insights(cash, { cash: [1000, 1010, 1020, null, 1030, 1040] });
    expect(find(gap, "streak")).toBeUndefined();
    expect(find(gap, "record")).toBeDefined();
  });

  it("reports the distance to the record, but not for equal values", () => {
    expect(find(insights(cash, { cash: [1000, 2000, 1500] }), "belowRecord")).toEqual({ kind: "belowRecord", amount: 500, ym: LAST - 1 });
    const flat = insights(cash, { cash: [1000, 1000, 1000] }).map((i) => i.kind);
    expect(flat).toEqual(["netChange"]);
  });

  it("joins foreign currencies into one line for assets and one for liabilities", () => {
    const parts = [part("cash"), part("a", "asset", "USD"), part("b", "asset", "USD"), part("c", "asset", "EUR"), part("d", "liability", "CHF"), part("e", "asset", "GBP")];
    const rate = (currency: string, rate: number) => ({ currency, date: "2020-01-01T00:00:00", rate });
    const fx = insights(parts, { cash: [400], a: [50], b: [50], c: [40], d: [10], e: [0] }, { rates: [rate("USD", 4), rate("EUR", 5), rate("CHF", 4.5), rate("GBP", 5)] });
    expect(fx).toEqual([
      { kind: "fx", type: "asset", total: 600, share: 0.6, sums: [{ currency: "USD", value: 100, rate: 4 }, { currency: "EUR", value: 40, rate: 5 }] },
      { kind: "fx", type: "liability", total: 45, share: 1, sums: [{ currency: "CHF", value: 10, rate: 4.5 }] },
    ]);
  });
});
