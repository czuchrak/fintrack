import { describe, expect, it } from "vitest";
import type { PropertyDetails } from "@/api/types";
import { propertyDetails } from "@/api/demo/PropertyDetails";
import { propertyStats } from "./property";

const rental = propertyDetails("6a672a64-835f-4c5b-88ce-a10260f5569a") as unknown as PropertyDetails;
const costs = propertyDetails("42f8e10b-cd67-4ca5-8e65-1eb5b9195b35") as unknown as PropertyDetails;

describe("propertyStats", () => {
  it("summarises income, costs and return like the original app", () => {
    const s = propertyStats(rental);
    expect(s.incomeSum).toBe(32500);
    expect(s.buySum).toBe(350000);
    expect(Math.round(s.opCost)).toBe(16923);
    expect(s.rate).toBeCloseTo(32500 / s.costSum, 10);
    expect((s.rate! * 100).toFixed(2)).toBe("8.86");
  });

  it("excludes the purchase from monthly cash flow and yearly costs", () => {
    const s = propertyStats(rental);
    const monthlyCost = s.monthly.reduce((a, m) => a + m.cost, 0);
    expect(monthlyCost).toBeCloseTo(s.opCost, 6);
    expect(s.years.reduce((a, y) => a + y.costs, 0)).toBeCloseTo(s.opCost, 6);
  });

  it("has no return without income-producing purchase data", () => {
    const s = propertyStats({ ...costs, transactions: costs.transactions.filter((t) => t.value < 0) });
    expect(s.tx).toEqual([]);
    expect(s.rate).toBeNull();
    expect(s.monthly).toEqual([]);
  });
});
