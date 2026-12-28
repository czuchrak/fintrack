import type { FireGoal, StandardGoal } from "@/api/types";
import { fireInfo, isFireGoal, type FireInfo } from "./fire";
import { goalInfo, type GoalInfo, type NetWorthModel } from "./netWorth";

export type GoalWithInfo = { kind: "standard"; goal: StandardGoal; info: GoalInfo } | { kind: "fire"; goal: FireGoal; info: FireInfo };

const isOverdue = (g: GoalWithInfo) => g.kind === "standard" && g.info.overdue;
const dueYm = (g: GoalWithInfo) => (g.kind === "standard" ? g.info.deadlineYm : (g.info.main.year ?? 9999) * 12);

/** FIRE goals first, then from the nearest date (the deadline or the projected FIRE year); overdue ones last. */
export const sortedGoals = (m: NetWorthModel, now: Date) =>
  m.goals
    .map((goal): GoalWithInfo => (isFireGoal(goal) ? { kind: "fire", goal, info: fireInfo(m, goal, now) } : { kind: "standard", goal, info: goalInfo(m, goal, now) }))
    .sort((a, b) => Number(b.kind === "fire") - Number(a.kind === "fire") || Number(isOverdue(a)) - Number(isOverdue(b)) || dueYm(a) - dueYm(b));
