import { Layers, Pencil, Plus, Target, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { netWorthApi, queryKeys } from "@/api/endpoints";
import { useApiMutation, useNetWorth, useProfile } from "@/api/hooks";
import type { NetWorthGoal } from "@/api/types";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useConfirm } from "@/components/ui/confirm";
import { EmptyState } from "@/components/ui/empty-state";
import { MenuItem, RowMenu } from "@/components/ui/menu";
import { PageHeader } from "@/components/ui/page-header";
import { sortedGoals } from "@/domain/goals";
import { useDocumentTitle } from "@/lib/useDocumentTitle";
import { PageError, PageLoading } from "@/features/common/PageState";
import { FireCard } from "./FireCard";
import { FireChart } from "./FireChart";
import { FireDetails } from "./FireDetails";
import { GoalCard } from "./GoalCard";
import { GoalChart } from "./GoalChart";
import { GoalSheet } from "./GoalSheet";

export default function GoalsPage() {
  const { t } = useTranslation();
  useDocumentTitle(t("nav.goals"));
  const { data: model, isPending, isError, error, refetch } = useNetWorth();
  const { data: profile } = useProfile();
  const confirm = useConfirm();
  const currency = profile?.currency ?? "PLN";
  const [sheet, setSheet] = useState<{ open: boolean; goal?: NetWorthGoal; key: number }>({ open: false, key: 0 });
  const open = (goal?: NetWorthGoal) => setSheet((s) => ({ open: true, goal, key: s.key + 1 }));
  const [details, setDetails] = useState<{ open: boolean; id?: string }>({ open: false });
  const remove = useApiMutation(netWorthApi.deleteGoal, { invalidate: [queryKeys.netWorth], success: t("goals.deleted") });
  const now = useMemo(() => new Date(), []);

  if (isPending) return <PageLoading />;
  if (isError) return <PageError error={error} onRetry={refetch} />;

  const goals = sortedGoals(model, now);
  const detailed = goals.find((g) => g.kind === "fire" && g.goal.id === details.id);
  const canAdd = model.parts.length > 0 && !!model.last;

  return (
    <>
      <PageHeader
        eyebrow={t("goals.eyebrow")}
        title={t("goals.title")}
        actions={
          canAdd && goals.length > 0 && (
            <Button variant="primary" onClick={() => open()} data-cy="addGoal">
              <Plus />
              {t("goals.add")}
            </Button>
          )
        }
      />
      {!canAdd ? (
        <EmptyState
          icon={Layers}
          title={t("goals.needData.title")}
          actions={
            <Button variant="primary" asChild>
              <Link to={model.parts.length ? "/networth/data" : "/networth/parts"}>{model.parts.length ? t("goals.needData.entries") : t("goals.needData.parts")}</Link>
            </Button>
          }
        >
          {t("goals.needData.text")}
        </EmptyState>
      ) : goals.length === 0 ? (
        <EmptyState
          icon={Target}
          title={t("goals.empty.title")}
          actions={
            <Button variant="primary" onClick={() => open()} data-cy="addGoal">
              <Plus />
              {t("goals.empty.action")}
            </Button>
          }
        >
          {t("goals.empty.text")}
        </EmptyState>
      ) : (
        <section className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          {goals.map((g, i) => {
            const { goal } = g;
            const common = {
              currency,
              partColor: model.partColor,
              actions: (
                <RowMenu>
                  <MenuItem onSelect={() => open(goal)} data-cy="edit">
                    <Pencil />
                    {t("common.edit")}
                  </MenuItem>
                  <MenuItem
                    danger
                    data-cy="delete"
                    onSelect={async () => {
                      if (await confirm({ title: t("goals.deleteTitle", { name: goal.name }) })) remove.mutate(goal.id);
                    }}
                  >
                    <Trash2 />
                    {t("common.delete")}
                  </MenuItem>
                </RowMenu>
              ),
            };
            return (
              <Card key={goal.id} index={i} data-cy="goalCard">
                {g.kind === "fire" ? (
                  <FireCard goal={g.goal} info={g.info} onClick={() => setDetails({ open: true, id: goal.id })} {...common} />
                ) : (
                  <GoalCard goal={g.goal} info={g.info} onClick={() => open(goal)} {...common} />
                )}
                <div className="mt-3.5">
                  {g.kind === "fire" ? (
                    <FireChart name={goal.name} info={g.info} currency={currency} />
                  ) : (
                    <GoalChart goal={g.goal} info={g.info} lastYm={model.last?.ym} currency={currency} />
                  )}
                </div>
              </Card>
            );
          })}
        </section>
      )}
      {detailed?.kind === "fire" && (
        <FireDetails
          key={detailed.goal.id}
          goal={detailed.goal}
          info={detailed.info}
          currency={currency}
          partColor={model.partColor}
          open={details.open}
          onOpenChange={(o) => setDetails((d) => ({ ...d, open: o }))}
          onEdit={() => {
            setDetails((d) => ({ ...d, open: false }));
            open(detailed.goal);
          }}
        />
      )}
      {sheet.key > 0 && <GoalSheet key={sheet.key} open={sheet.open} goal={sheet.goal} model={model} onOpenChange={(o) => setSheet((s) => ({ ...s, open: o }))} />}
    </>
  );
}
