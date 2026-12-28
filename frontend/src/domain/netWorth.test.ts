import { describe, expect, it } from "vitest";
import type { NetWorthDto, StandardGoal } from "@/api/types";
import { netWorthMock } from "@/api/demo/NetWorthMock";
import { buildNetWorth, debtRatio, dueEntryYm, goalInfo, lastChanges, monthlyPace, requiredMonthly, suggestedEntryYm, yearsSummary } from "./netWorth";
import { ymOf } from "@/lib/months";

const dto = netWorthMock as unknown as NetWorthDto;
const model = buildNetWorth(dto);

/** The original app's goal formula (utils/helpers.js getGoalSummary) for comparison. */
function originalMonthly(current: number, target: number, months: number, returnRate: number) {
  const i = returnRate / 12 / 100;
  return i > 0
    ? ((1 + i) * target - current * Math.pow(1 + i, months)) / (((1 + i) * (Math.pow(1 + i, months) - 1)) / i)
    : (target - current) / months;
}

describe("buildNetWorth", () => {
  it("sorts entries and converts foreign currencies with the entry's exchange rate", () => {
    expect(model.entries.map((e) => e.ym)).toEqual([...model.entries.map((e) => e.ym)].sort((a, b) => a - b));
    const last = model.last!;
    expect(last.date).toBe("2022-11-01");
    expect(Math.round(last.net)).toBe(139678);
    expect(Math.round(last.assets)).toBe(303789);
    expect(Math.round(last.liabilities)).toBe(164111);
    const usdPart = dto.parts.find((p) => p.currency === "USD")!;
    const rate = dto.rates.find((r) => r.currency === "USD" && r.date === dto.entries.find((e) => e.date === "2022-11-01")!.exchangeRateDate)!.rate;
    expect(last.pv[usdPart.id].base).toBeCloseTo(last.pv[usdPart.id].value * rate, 6);
  });

  it("treats missing part values as zero and keeps hidden parts in totals", () => {
    const hidden = dto.parts.find((p) => !p.isVisible)!;
    expect(model.entries.every((e) => e.pv[hidden.id] !== undefined)).toBe(true);
  });

  it("handles empty data", () => {
    const empty = buildNetWorth({ parts: [], entries: [], goals: [], rates: [] });
    expect(empty.last).toBeUndefined();
    expect(empty.monthly).toEqual([]);
    expect(yearsSummary(empty)).toEqual([]);
    expect(lastChanges(empty)).toEqual([]);
    expect(monthlyPace(empty)).toBe(0);
  });

  it("assigns each month the change during it: next month's snapshot minus its own", () => {
    for (const m of model.monthly) {
      expect(m.diff).toBeCloseTo(model.byYm.get(m.ym + 1)!.net - model.byYm.get(m.ym)!.net, 6);
    }
    const june = model.monthly.find((m) => m.ym === ymOf("2022-06-01"))!;
    expect(june.diff).toBeCloseTo(model.byYm.get(ymOf("2022-07-01"))!.net - model.byYm.get(ymOf("2022-06-01"))!.net, 6);
    expect(model.monthly.some((m) => m.ym === model.last!.ym)).toBe(false);
    expect(model.monthly[0].ym).toBe(model.entries[0].ym);
  });
});

describe("statistics", () => {
  it("waterfall contributions add up to the net worth change", () => {
    const total = lastChanges(model).reduce((s, i) => s + i.delta, 0);
    expect(total).toBeCloseTo(model.last!.net - model.prev!.net, 6);
  });

  it("debt ratio is safe for zero assets", () => {
    expect(debtRatio({ ...model.last!, assets: 0 })).toBe(0);
  });

  it("year summary uses January of the next year as the closing value", () => {
    const y2021 = yearsSummary(model).find((y) => y.year === 2021)!;
    const first = model.entries.find((e) => e.date.startsWith("2021"))!;
    const close = model.byYm.get(ymOf("2022-01-01"))!;
    expect(y2021.value).toBeCloseTo(close.net - first.net, 6);
    expect(y2021.partial).toBe(false);
  });
});

describe("goals", () => {
  it("matches the original app's required monthly amount", () => {
    for (const [current, target, months, rate] of [
      [16320, 1_000_000, 277, 5],
      [162813, 0, 37, 0],
      [1000, 1000, 10, 3],
    ]) {
      expect(requiredMonthly(current, target, months, rate)).toBeCloseTo(originalMonthly(current, target, months, rate), 6);
    }
  });

  it("measures repayment goals against the historical peak", () => {
    const goal = dto.goals.find((g): g is StandardGoal => !g.fire && g.value === 0)!;
    const info = goalInfo(model, goal, new Date(2026, 11, 19));
    const peak = Math.max(...info.history.map((h) => h.value));
    expect(info.progress).toBeCloseTo((peak - info.current) / peak, 6);
    expect(info.monthly).toBeLessThan(0);
  });

  describe("finish date at the current pace", () => {
    // 1000 a month: 10 000 in January 2025 up to 22 000 in January 2026.
    const growing = (type: "asset" | "liability") => buildNetWorth({
      parts: [{ id: "a", name: "A", type, isVisible: true, order: 1, currency: "PLN" }],
      entries: Array.from({ length: 13 }, (_, i) => ({ id: String(i), date: `${2025 + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, "0")}-01`, partValues: { a: 10_000 + i * 1000 }, exchangeRateDate: "2025-01-01T00:00:00" })),
      goals: [],
      rates: [],
    });
    const info = (value: number, deadline: string, returnRate = 0, type: "asset" | "liability" = "asset") =>
      goalInfo(growing(type), { parts: ["a"], deadline, value, returnRate }, new Date(2026, 0, 15));

    it("compares the projected month with the deadline", () => {
      expect(info(32_000, "2026-11-01")).toMatchObject({ pace: 1000, finishYm: ymOf("2026-11-01"), onTrack: true });
      expect(info(32_001, "2026-11-01")).toMatchObject({ finishYm: ymOf("2026-12-01"), onTrack: false });
    });

    it("splits the pace into the assumed return and deposits, and compounds the return", () => {
      const i = info(142_000, "2035-01-01", 9);
      expect(i.pace).toBe(1000);
      expect(i.deposits).toBeCloseTo(884.5, 0);
      expect(i).toMatchObject({ finishYm: ymOf("2032-12-01"), onTrack: true });
    });

    it("is on track when the deposits exceed the required amount of a long investment goal", () => {
      const m = buildNetWorth({
        parts: [{ id: "a", name: "A", type: "asset", isVisible: true, order: 1, currency: "PLN" }],
        entries: [["2025-12-01", 300_000 - 12 * 5000], ["2026-12-01", 300_000]].map(([date, a]) => ({ id: String(date), date: String(date), partValues: { a: Number(a) }, exchangeRateDate: "2025-12-01T00:00:00" })),
        goals: [],
        rates: [],
      });
      const i = goalInfo(m, { parts: ["a"], deadline: "2050-01-01", value: 4_000_000, returnRate: 8 }, new Date(2026, 11, 28));
      expect(i.deposits).toBeGreaterThan(i.monthly);
      expect(i).toMatchObject({ onTrack: true, finishYm: ymOf("2048-11-01") });
    });

    it("has no date when the value moves away from the goal or would take over 100 years", () => {
      expect(info(5_000, "2030-01-01", 0, "liability").finishYm).toBeNull();
      expect(info(10_000_000, "2099-01-01").finishYm).toBeNull();
    });
  });

  it("marks goals as reached once the value passes the target", () => {
    const part = (id: string, type: "asset" | "liability") => ({ id, name: id, type, isVisible: true, order: 1, currency: "PLN" });
    const m = buildNetWorth({
      parts: [part("savings", "asset"), part("loan", "liability")],
      entries: [
        { id: "1", date: "2025-12-01", partValues: { savings: 90_000, loan: 80_000 }, exchangeRateDate: "2025-12-01T00:00:00" },
        { id: "2", date: "2026-01-01", partValues: { savings: 120_000, loan: 40_000 }, exchangeRateDate: "2025-12-01T00:00:00" },
      ],
      goals: [],
      rates: [],
    });
    const info = (parts: string[], value: number) => goalInfo(m, { parts, deadline: "2030-01-01", value, returnRate: 5 }, new Date(2026, 0, 15));
    const reached = { progress: 1, onTrack: true, monthly: 0 };

    expect(info(["savings"], 100_000)).toMatchObject(reached);
    expect(info(["savings"], 120_000)).toMatchObject(reached);
    expect(info(["savings", "loan"], 70_000)).toMatchObject(reached);
    expect(info(["loan"], 50_000)).toMatchObject(reached);
    expect(info(["savings"], 240_000).progress).toBeCloseTo(0.5, 6);
    expect(info(["loan"], 0).progress).toBeCloseTo(0.5, 6);
  });

  it("flags overdue goals and clamps months", () => {
    const info = goalInfo(model, { parts: [dto.parts[0].id], deadline: "2020-01-01T00:00:00", value: 1, returnRate: 0 }, new Date(2026, 0, 1));
    expect(info.overdue).toBe(true);
    expect(info.months).toBe(1);
  });
});

describe("dueEntryYm", () => {
  // Demo data ends with an entry for November 2022.
  it("is the current month while it has no entry", () => {
    expect(dueEntryYm(model, new Date(2022, 11, 1))).toBe(ymOf("2022-12-01"));
    expect(dueEntryYm(model, new Date(2022, 11, 15))).toBe(ymOf("2022-12-01"));
    expect(dueEntryYm(model, new Date(2022, 11, 31))).toBe(ymOf("2022-12-01"));
  });

  it("is hidden mid-month once the current month is filled in", () => {
    expect(dueEntryYm(model, new Date(2022, 10, 1))).toBeUndefined();
    expect(dueEntryYm(model, new Date(2022, 10, 27))).toBeUndefined();
  });

  it("is the next month during the last three days of the current one", () => {
    expect(dueEntryYm(model, new Date(2022, 10, 28))).toBe(ymOf("2022-12-01")); // 30-day month: 28, 29, 30
    expect(dueEntryYm(model, new Date(2022, 10, 30, 23, 59))).toBe(ymOf("2022-12-01"));
  });

  it("handles 31-day months, February and the year boundary", () => {
    const dec = buildNetWorth({ ...dto, entries: [...dto.entries, { ...dto.entries[0], id: "dec", date: "2022-12-01" }] });
    expect(dueEntryYm(dec, new Date(2022, 11, 28))).toBeUndefined();
    expect(dueEntryYm(dec, new Date(2022, 11, 29))).toBe(ymOf("2023-01-01"));
    const feb = buildNetWorth({ ...dto, entries: [{ ...dto.entries[0], id: "feb", date: "2023-02-01" }] });
    expect(dueEntryYm(feb, new Date(2023, 1, 25))).toBeUndefined();
    expect(dueEntryYm(feb, new Date(2023, 1, 26))).toBe(ymOf("2023-03-01"));
  });

  it("is hidden when the next month is already filled in too", () => {
    const both = buildNetWorth({ ...dto, entries: [...dto.entries, { ...dto.entries[0], id: "dec", date: "2022-12-01" }] });
    expect(dueEntryYm(both, new Date(2022, 10, 29))).toBeUndefined();
  });
});

describe("suggestedEntryYm", () => {
  it("suggests the current month when missing, otherwise the next free month", () => {
    expect(suggestedEntryYm(model, new Date(2026, 4, 10))).toBe(ymOf("2026-05-01"));
    expect(suggestedEntryYm(model, new Date(2022, 10, 10))).toBe(ymOf("2022-12-01"));
  });
});
