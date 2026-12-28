import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { NetWorthPart, StandardGoal } from "@/api/types";
import { Progress } from "@/components/ui/progress";
import type { GoalInfo } from "@/domain/netWorth";
import { fmtMoney, fmtNumber, fmtSigned, ymLabel } from "@/lib/format";
import { PartIconTile } from "@/components/ui/part-icon-tile";
import { cn } from "@/lib/utils";

const tones = {
  pos: "bg-[color-mix(in_srgb,var(--pos)_13%,transparent)] text-pos",
  warn: "bg-[color-mix(in_srgb,var(--warn)_15%,transparent)] text-warn",
  neg: "bg-[color-mix(in_srgb,var(--neg)_13%,transparent)] text-neg",
};

export function StatusPill({ tone, children }: { tone: keyof typeof tones; children: ReactNode }) {
  return <span className={cn("shrink-0 rounded-full px-2.5 py-[3px] text-[11.5px] font-semibold whitespace-nowrap", tones[tone])}>{children}</span>;
}

export function GoalStatus({ info }: { info: GoalInfo }) {
  const { t } = useTranslation();
  const reached = info.progress >= 1;
  const tone = reached || info.onTrack ? "pos" : info.overdue ? "neg" : "warn";
  const label = reached ? t("goals.reached") : info.overdue ? t("goals.overdue") : info.onTrack ? t("goals.onTrack") : t("goals.attention");
  return <StatusPill tone={tone}>{label}</StatusPill>;
}

export interface GoalFrameProps {
  currency: string;
  /** Account colors (NetWorthModel.partColor); accounts are shown with their icons. */
  partColor?: Record<string, string>;
  actions?: ReactNode;
  onClick?: () => void;
  className?: string;
}

/** Card box with the goal's name, accounts and status, shared by standard and FIRE goals. */
export function GoalFrame({
  name,
  parts,
  note,
  status,
  currency,
  partColor,
  actions,
  onClick,
  className,
  children,
}: GoalFrameProps & { name: string; parts: NetWorthPart[]; note?: ReactNode; status: ReactNode; children: ReactNode }) {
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
          <div className="truncate font-semibold">{name}</div>
          <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[12px] text-faint">
            {parts.map((p) => (
              <span key={p.id} className="inline-flex min-w-0 items-center gap-1.5">
                <PartIconTile part={p} color={partColor?.[p.id] ?? "var(--muted)"} currency={currency} size="xs" />
                <span className="truncate">{p.name}</span>
              </span>
            ))}
            {note}
          </div>
        </div>
        <div className="flex items-center gap-1">
          {status}
          {actions}
        </div>
      </div>
      {children}
    </div>
  );
}

function FinishAtPace({ info }: { info: GoalInfo }) {
  const { t } = useTranslation();
  const diff = info.finishYm === null ? 0 : info.deadlineYm - info.finishYm;
  return (
    <div className="mt-3 border-t border-border pt-2.5 text-[12.5px]" title={t("goals.finishHint")} data-cy="finishAtPace">
      <span className="text-muted">{t("goals.finishAtPace")}: </span>
      {info.history.length < 2 ? (
        <span className="text-faint">{t("goals.finishNeedsData")}</span>
      ) : info.finishYm === null ? (
        <span className="font-semibold text-warn">{t("goals.finishNever")}</span>
      ) : (
        <>
          <span className="font-semibold">{ymLabel(info.finishYm)}</span>
          <span className={diff < 0 ? "text-warn" : "text-pos"}>
            {" · "}
            {diff > 0 ? t("goals.finishEarly", { count: diff }) : diff < 0 ? t("goals.finishLate", { count: -diff }) : t("goals.finishOnTime")}
          </span>
        </>
      )}
    </div>
  );
}

export function GoalCard({ goal, info, currency, ...frame }: GoalFrameProps & { goal: StandardGoal; info: GoalInfo }) {
  const { t } = useTranslation();
  const color = info.onTrack || info.progress >= 1 ? "var(--pos)" : "var(--warn)";
  return (
    <GoalFrame
      {...frame}
      currency={currency}
      name={goal.name}
      parts={info.parts}
      note={goal.returnRate ? <span>{t("goals.assumedReturnShort", { rate: fmtNumber(goal.returnRate, goal.returnRate % 1 ? 2 : 0) })}</span> : null}
      status={<GoalStatus info={info} />}
    >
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
          {goal.returnRate !== 0 && info.history.length > 1 && (
            <div className="mt-0.5 text-[11.5px] text-faint" title={t("goals.paceDepositsHint", { rate: fmtNumber(goal.returnRate, goal.returnRate % 1 ? 2 : 0) })}>
              {t("goals.paceDeposits", { amount: fmtSigned(info.deposits, currency) })}
            </div>
          )}
        </div>
      </div>
      {info.progress < 1 && <FinishAtPace info={info} />}
    </GoalFrame>
  );
}
