import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { NetWorthGoal } from "@/api/types";
import { Progress } from "@/components/ui/progress";
import type { GoalInfo } from "@/domain/netWorth";
import { fmtMoney, fmtNumber, fmtSigned, ymLabel } from "@/lib/format";
import { PartIconTile } from "@/components/ui/part-icon-tile";
import { cn } from "@/lib/utils";

export function GoalStatus({ info }: { info: GoalInfo }) {
  const { t } = useTranslation();
  const reached = info.progress >= 1;
  const tone = reached || info.onTrack ? "pos" : info.overdue ? "neg" : "warn";
  const label = reached ? t("goals.reached") : info.overdue ? t("goals.overdue") : info.onTrack ? t("goals.onTrack") : t("goals.attention");
  return (
    <span
      className={cn(
        "shrink-0 rounded-full px-2.5 py-[3px] text-[11.5px] font-semibold whitespace-nowrap",
        tone === "pos" && "bg-[color-mix(in_srgb,var(--pos)_13%,transparent)] text-pos",
        tone === "warn" && "bg-[color-mix(in_srgb,var(--warn)_15%,transparent)] text-warn",
        tone === "neg" && "bg-[color-mix(in_srgb,var(--neg)_13%,transparent)] text-neg",
      )}
    >
      {label}
    </span>
  );
}

export function GoalCard({
  goal,
  info,
  currency,
  actions,
  onClick,
  className,
  partColor,
}: {
  goal: NetWorthGoal;
  info: GoalInfo;
  currency: string;
  /** Account colors (NetWorthModel.partColor); accounts are shown with their icons. */
  partColor?: Record<string, string>;
  actions?: ReactNode;
  onClick?: () => void;
  className?: string;
}) {
  const { t } = useTranslation();
  const color = info.onTrack || info.progress >= 1 ? "var(--pos)" : "var(--warn)";
  return (
    <div
      className={cn("surface-2 rounded-[14px] p-3.5", onClick && "cursor-pointer transition hover:border-border-strong", className)}
      onClick={onClick}
      role={onClick ? "button" : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={onClick ? (e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onClick()) : undefined}
    >
      <div className="flex items-start justify-between gap-2.5">
        <div className="min-w-0">
          <div className="truncate font-semibold">{goal.name}</div>
          <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[12px] text-faint">
            {info.parts.map((p) => (
              <span key={p.id} className="inline-flex min-w-0 items-center gap-1.5">
                <PartIconTile part={p} color={partColor?.[p.id] ?? "var(--muted)"} currency={currency} size="xs" />
                <span className="truncate">{p.name}</span>
              </span>
            ))}
            {goal.returnRate ? <span>{t("goals.assumedReturnShort", { rate: fmtNumber(goal.returnRate, goal.returnRate % 1 ? 2 : 0) })}</span> : null}
          </div>
        </div>
        <div className="flex items-center gap-1">
          <GoalStatus info={info} />
          {actions}
        </div>
      </div>
      <Progress value={info.progress} color={color} className="mt-3" />
      <div className="mt-1.5 flex justify-between gap-2 text-[12px] text-muted">
        <span className="num">{fmtMoney(info.current, currency)}</span>
        <span className="num truncate">
          {fmtNumber(info.progress * 100)}% · {t("goals.target")} {fmtMoney(goal.value, currency)}
        </span>
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2.5">
        <div className="min-w-0">
          <div className="text-[11.5px] text-muted">{t("goals.deadline")}</div>
          <div className="mt-0.5 truncate font-semibold">
            {ymLabel(info.deadlineYm)} <span className="font-normal text-faint">· {t("common.monthsShort", { count: info.overdue ? 0 : info.months })}</span>
          </div>
        </div>
        <div className="min-w-0">
          <div className="truncate text-[11.5px] text-muted">{info.monthly >= 0 ? t("goals.saveMonthly") : t("goals.repayMonthly")}</div>
          <div className="num mt-0.5 font-semibold">{fmtMoney(Math.abs(info.monthly), currency)}</div>
        </div>
        <div className="min-w-0">
          <div className="text-[11.5px] text-muted">{t("goals.currentPace")}</div>
          <div className="num mt-0.5 font-semibold" style={{ color }}>
            {fmtSigned(info.pace, currency)}
          </div>
        </div>
      </div>
    </div>
  );
}
