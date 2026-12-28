import { describe, expect, it } from "vitest";
import type { NetWorthDto, NetWorthGoal } from "@/api/types";
import { netWorthDemo } from "@/api/demo/recentData";
import { sortedGoals } from "./goals";
import { buildNetWorth } from "./netWorth";

describe("sortedGoals", () => {
  it("puts FIRE goals first, then the nearest deadlines and overdue goals last", () => {
    const dto = netWorthDemo as unknown as NetWorthDto;
    const parts = [dto.parts[1].id];
    const standard = (name: string, deadline: string): NetWorthGoal => ({ id: name, name, parts, deadline, value: 1_000_000, returnRate: 0 });
    const fire = dto.goals.find((g) => g.fire)!;
    const model = buildNetWorth({ ...dto, goals: [standard("late", "2040-01-01"), standard("overdue", "2020-01-01"), standard("soon", "2027-06-01"), fire] });
    expect(sortedGoals(model, new Date(2026, 11, 28)).map((g) => g.goal.name)).toEqual([fire.name, "soon", "late", "overdue"]);
  });
});
