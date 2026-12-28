import { useState } from "react";
import { useTranslation } from "react-i18next";
import { netWorthApi, queryKeys, type GoalInput } from "@/api/endpoints";
import { useApiMutation, useProfile } from "@/api/hooks";
import type { NetWorthGoal } from "@/api/types";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import { Sheet } from "@/components/ui/sheet";
import { isFireGoal } from "@/domain/fire";
import type { NetWorthModel } from "@/domain/netWorth";
import { FireGoalForm } from "./FireGoalForm";
import { GOAL_FORM_ID } from "./goalForm";
import { StandardGoalForm } from "./StandardGoalForm";

export function GoalSheet({ open, onOpenChange, goal, model }: { open: boolean; onOpenChange: (o: boolean) => void; goal?: NetWorthGoal; model: NetWorthModel }) {
  const { t } = useTranslation();
  const { data: profile } = useProfile();
  const currency = profile?.currency ?? "PLN";
  const [type, setType] = useState<"standard" | "fire">(goal && isFireGoal(goal) ? "fire" : "standard");
  const save = useApiMutation(netWorthApi.saveGoal, { invalidate: [queryKeys.netWorth], success: t("goals.saved") });
  const onSave = (input: GoalInput) => save.mutate(input, { onSuccess: () => onOpenChange(false) });

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      eyebrow={goal ? t("goals.edit") : t("goals.new")}
      title={goal?.name ?? t("goals.newTitle")}
      footer={
        <div className="flex gap-2.5">
          <Button className="flex-1" onClick={() => onOpenChange(false)}>
            {t("common.cancel")}
          </Button>
          <Button type="submit" form={GOAL_FORM_ID} variant="primary" className="flex-[2]" loading={save.isPending} data-cy="save">
            {t("common.save")}
          </Button>
        </div>
      }
    >
      {!goal && (
        <Segmented
          className="mb-4"
          ariaLabel={t("goals.type")}
          value={type}
          onChange={setType}
          options={[
            { value: "standard", label: t("goals.typeStandard") },
            { value: "fire", label: t("goals.typeFire") },
          ]}
        />
      )}
      {type === "fire" ? (
        <FireGoalForm goal={goal && isFireGoal(goal) ? goal : undefined} model={model} currency={currency} onSave={onSave} />
      ) : (
        <StandardGoalForm goal={goal && !isFireGoal(goal) ? goal : undefined} model={model} currency={currency} onSave={onSave} />
      )}
    </Sheet>
  );
}
