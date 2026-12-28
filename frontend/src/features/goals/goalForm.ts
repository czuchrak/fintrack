import type { GoalInput } from "@/api/endpoints";
import type { NetWorthGoal } from "@/api/types";
import type { NetWorthModel } from "@/domain/netWorth";

/** The sheet's save button submits the form of the selected goal type by this id. */
export const GOAL_FORM_ID = "goal-form";

export interface GoalFormProps<T extends NetWorthGoal> {
  goal?: T;
  model: NetWorthModel;
  currency: string;
  onSave: (goal: GoalInput) => void;
}
