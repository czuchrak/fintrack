import { Armchair, Check, Pencil } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { FireGoal } from "@/api/types";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Sheet } from "@/components/ui/sheet";
import type { FireInfo, FireMilestone } from "@/domain/fire";
import { fmtMoney, fmtNumber, fmtPctPlain } from "@/lib/format";
import { cn } from "@/lib/utils";
import { FIRE_ICONS, FireCard, PhaseOutcome, phaseOf, PHASES } from "./FireCard";
import { FireChart } from "./FireChart";

function Milestone({ milestone: m, main, info, currency }: { milestone: FireMilestone; main: boolean; info: FireInfo; currency: string }) {
  const { t } = useTranslation();
  const Icon = FIRE_ICONS[m.target];
  const phase = phaseOf(info, m.target);
  return (
    <div className={cn("surface-2 rounded-[14px] p-3.5", main && "border-accent")} data-cy={`fire-${m.target}`}>
      <div className="flex items-start gap-3">
        <Icon className="mt-0.5 size-4 shrink-0 text-accent" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3">
            <span className="font-semibold">
              {t(`fire.targets.${m.target}`)}
              {main && <span className="ml-2 text-[11.5px] font-normal text-accent">{t("fire.mainTarget")}</span>}
            </span>
            {m.configured && (
              <span className={cn("num inline-flex items-center gap-1 font-semibold", m.year === null ? "text-warn" : m.reached && "text-pos")}>
                {m.reached && <Check className="size-4" />}
                {m.reached ? t("goals.reached") : (m.year ?? t("fire.never"))}
                {phase && <span className="font-normal text-muted">· {t("fire.retirementIn", { year: phase.retirementYear })}</span>}
              </span>
            )}
          </div>
          <div className="mt-0.5 text-[12px] text-faint">{t(`fire.descriptions.${m.target}`)}</div>
          {m.configured ? (
            <>
              <Progress value={m.progress} color={m.reached ? "var(--pos)" : "var(--accent)"} className="mt-2.5" height={6} />
              <div className="num mt-1.5 flex flex-wrap justify-between gap-x-3 text-[12px] text-muted">
                <span>
                  {fmtMoney(m.monthly, currency)}
                  {t("dashboard.perMonth")}
                </span>
                <span>
                  {fmtNumber(m.progress * 100)}% · {t("goals.target")} {fmtMoney(m.needed, currency)}
                </span>
              </div>
              <PhaseOutcome target={m.target} info={info} currency={currency} className="mt-2 text-[12.5px] text-text" />
            </>
          ) : (
            <div className="mt-1.5 text-[12.5px] text-muted">{m.target === "coast" ? t("fire.addRetirementYear") : t("fire.addPartTime")}</div>
          )}
        </div>
      </div>
    </div>
  );
}

function YearlyTable({ goal, info, currency }: { goal: FireGoal; info: FireInfo; currency: string }) {
  const { t } = useTranslation();
  const [all, setAll] = useState(false);
  const phases = PHASES.filter((p) => info[p]);
  const showRate = goal.fire.lastsUntilYear !== null;
  const rows = all ? info.rows : info.rows.slice(0, info.mainRows);
  const headers = [t("fire.year"), t("fire.deposits"), t("fire.capital"), t("fire.monthly"), t("fire.shareOfNeed"), ...(showRate ? [t("fire.withdrawal")] : []), ...phases.map((p) => (p === "coast" ? t("fire.coastCapital") : t("fire.baristaCapital")))];
  return (
    <>
      <div className="surface-2 overflow-x-auto rounded-[14px]">
        <table className="w-full text-[13px]" data-cy="fireTable">
          <thead>
            <tr>
              {headers.map((h, i) => (
                <th key={h} className={cn("border-b border-border px-3 py-2.5 text-[12px] font-[550] whitespace-nowrap text-muted", i ? "text-right" : "text-left")}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.year} className={cn("num", r.year === info.main.year && "bg-[color-mix(in_srgb,var(--accent)_12%,transparent)] font-semibold")}>
                <td className="px-3 py-2 whitespace-nowrap">
                  {r.year}
                  {r.reached.map((target) => {
                    const Icon = FIRE_ICONS[target];
                    return (
                      <span key={target} className="ml-2 inline-flex items-center gap-1 align-middle text-[11.5px] text-accent">
                        <Icon className="size-3.5" />
                        {t(`fire.targets.${target}`)}
                      </span>
                    );
                  })}
                  {phases.filter((p) => info[p]!.retirementYear === r.year).map((p) => (
                    <span key={p} className="ml-2 inline-flex items-center gap-1 align-middle text-[11.5px] text-pos">
                      <Armchair className="size-3.5" />
                      {p === "coast" ? t("fire.coastRetirement") : t("fire.baristaRetirement")}
                    </span>
                  ))}
                </td>
                <td className="px-3 py-2 text-right whitespace-nowrap">{r.deposits ? fmtMoney(r.deposits, currency) : "—"}</td>
                <td className="px-3 py-2 text-right whitespace-nowrap">{fmtMoney(r.capital, currency)}</td>
                <td className="px-3 py-2 text-right whitespace-nowrap">{fmtMoney(r.monthly, currency)}</td>
                <td className="px-3 py-2 text-right">{fmtPctPlain(r.share, 0)}</td>
                {showRate && <td className="px-3 py-2 text-right">{fmtPctPlain(r.rate, 2)}</td>}
                {phases.map((p) => {
                  const value = p === "coast" ? r.coastCapital : r.baristaCapital;
                  return (
                    <td key={p} className="px-3 py-2 text-right whitespace-nowrap">
                      {value === null ? "—" : fmtMoney(value, currency)}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {info.coast && <p className="mt-2 text-[12px] text-faint">{t("fire.coastCapitalHint", { year: info.coast.year })}</p>}
      {info.barista && <p className="mt-2 text-[12px] text-faint">{t("fire.baristaCapitalHint", { year: info.barista.year })}</p>}
      {info.rows.length > info.mainRows && (
        <Button size="sm" variant="ghost" className="mt-2" onClick={() => setAll(!all)}>
          {all ? t("fire.showLess") : t("fire.showMore")}
        </Button>
      )}
    </>
  );
}

export function FireDetails({
  goal,
  info,
  currency,
  partColor,
  open,
  onOpenChange,
  onEdit,
}: {
  goal: FireGoal;
  info: FireInfo;
  currency: string;
  partColor: Record<string, string>;
  open: boolean;
  onOpenChange: (o: boolean) => void;
  onEdit: () => void;
}) {
  const { t } = useTranslation();
  const heading = (text: string) => <h3 className="mt-6 mb-2.5 text-[15px] font-semibold">{text}</h3>;
  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      eyebrow="FIRE"
      title={goal.name}
      className="sm:w-[min(760px,100vw)]"
      footer={
        <Button className="w-full" onClick={onEdit} data-cy="editFire">
          <Pencil />
          {t("common.edit")}
        </Button>
      }
    >
      <FireCard goal={goal} info={info} currency={currency} partColor={partColor} />
      {heading(t("fire.comparison"))}
      <div className="flex flex-col gap-2.5">
        {info.milestones.map((m) => (
          <Milestone key={m.target} milestone={m} main={m.target === info.main.target} info={info} currency={currency} />
        ))}
      </div>
      {heading(t("fire.projection"))}
      <FireChart name={goal.name} info={info} currency={currency} />
      {heading(t("fire.yearly"))}
      <YearlyTable goal={goal} info={info} currency={currency} />
      <p className="mt-3 text-[12px] text-faint">{t("fire.disclaimer")}</p>
    </Sheet>
  );
}
