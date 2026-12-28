import { Coffee, Flame, Gem, Leaf, TreePalm, type LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { FireGoal, FireTarget } from "@/api/types";
import { Progress } from "@/components/ui/progress";
import type { BaristaTradeOff, FireInfo, PhasePlan } from "@/domain/fire";
import { fmtMoney, fmtNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import { GoalFrame, StatusPill, type GoalFrameProps } from "./GoalCard";

export const FIRE_ICONS: Record<FireTarget, LucideIcon> = { coast: TreePalm, lean: Leaf, barista: Coffee, classic: Flame, fat: Gem };

/** Years of the main target with the return 1 pp higher and lower. */
function YearRange({ info }: { info: FireInfo }) {
  const { t } = useTranslation();
  if (info.main.reached || info.earliest === null) return null;
  return (
    <div className="mt-0.5 text-[11.5px] text-faint" title={t("fire.rangeHint")}>
      {info.latest === null ? t("fire.rangeOpen", { from: info.earliest }) : t("fire.range", { from: info.earliest, to: info.latest })}
    </div>
  );
}

/** Targets that lead to the full retirement in a later year. */
export type PhaseTarget = "coast" | "barista";
export const PHASES: PhaseTarget[] = ["coast", "barista"];
export const phaseOf = (info: FireInfo, target: FireTarget) => (target === "coast" || target === "barista" ? info[target] : null);

function BaristaComparison({ tradeOff: { classicYear, earlier, later } }: { tradeOff: BaristaTradeOff }) {
  const { t } = useTranslation();
  const values = { year: classicYear, earlier: t("fire.years", { count: earlier }), later: t("fire.years", { count: later }) };
  return (
    <div className={cn("mt-1 font-medium", earlier <= 0 ? "text-warn" : "text-text")} data-cy="baristaTradeOff">
      {earlier <= 0 ? t("fire.baristaNoGain", values) : later > 0 ? t("fire.baristaTradeOff", values) : t("fire.baristaTradeOffSameYear", values)}
    </div>
  );
}

/** Where stopping the deposits (Coast) or part-time work (Barista) leads: the retirement year, capital and monthly payout. */
export function PhaseOutcome({ target, info, currency, className }: { target: FireTarget; info: FireInfo; currency: string; className?: string }) {
  const { t } = useTranslation();
  const phase: PhasePlan | null = phaseOf(info, target);
  const tradeOff = target === "barista" ? info.baristaTradeOff : null;
  if (!phase && !tradeOff) return null;
  const values = phase && {
    year: phase.year,
    retirementYear: phase.retirementYear,
    withdrawal: fmtMoney(phase.withdrawal, currency),
    capital: fmtMoney(phase.capital, currency),
    monthly: fmtMoney(phase.monthly, currency),
  };
  return (
    <div className={className} data-cy={`${target}Outcome`}>
      {values && (target === "coast" ? t("fire.coastOutcome", values) : t("fire.baristaOutcome", values))}
      {tradeOff && <BaristaComparison tradeOff={tradeOff} />}
    </div>
  );
}

export function FireCard({ goal, info, currency, ...frame }: GoalFrameProps & { goal: FireGoal; info: FireInfo }) {
  const { t } = useTranslation();
  const { main } = info;
  const color = main.year === null ? "var(--warn)" : "var(--pos)";
  return (
    <GoalFrame
      {...frame}
      currency={currency}
      name={goal.name}
      parts={info.parts}
      note={<span>{t("fire.returnShort", { rate: fmtNumber(goal.returnRate, goal.returnRate % 1 ? 2 : 0) })}</span>}
      status={<StatusPill tone={main.year === null ? "warn" : "pos"}>{main.reached ? t("goals.reached") : `FIRE · ${t(`fire.targets.${main.target}`)}`}</StatusPill>}
    >
      <Progress value={main.progress} color={color} className="mt-3" />
      <div className="mt-1.5 flex justify-between gap-2 text-[12px] text-muted">
        <span className="num">{fmtMoney(info.current, currency)}</span>
        <span className="num truncate">
          {fmtNumber(main.progress * 100)}% · {t("goals.target")} {fmtMoney(main.needed, currency)}
        </span>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2.5">
        <div className="min-w-0" data-cy="fireYear">
          <div className="text-[11.5px] text-muted">{t(`fire.when.${main.target}`)}</div>
          <div className="mt-0.5 font-semibold" style={{ color }}>
            {main.reached ? t("fire.now") : (main.year ?? t("fire.never"))}
          </div>
          <YearRange info={info} />
        </div>
        <div className="min-w-0" data-cy="fireToday">
          <div className="text-[11.5px] text-muted">{t("fire.ifToday")}</div>
          <div className="num mt-0.5 font-semibold">
            {fmtMoney(info.todayMonthly, currency)}
            {t("dashboard.perMonth")}
          </div>
          <div className="mt-0.5 text-[11.5px] text-faint">{t("fire.ofNeed", { percent: fmtNumber(info.todayShare * 100) })}</div>
        </div>
      </div>
      <PhaseOutcome target={main.target} info={info} currency={currency} className="mt-3 border-t border-border pt-2.5 text-[12.5px] text-muted" />
    </GoalFrame>
  );
}
