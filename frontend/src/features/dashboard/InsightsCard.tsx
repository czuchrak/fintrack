import {
  ArrowUpDown, CalendarCheck, ChevronDown, CircleDollarSign, Coins, Flag, Flame, History, Hourglass, Mountain, PartyPopper,
  Sparkles, Target, TrendingDown, TrendingUp, Trophy, type LucideIcon,
} from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { Trans, useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, IconTile } from "@/components/ui/card";
import { InlineEmpty } from "@/components/ui/empty-state";
import { partIcon } from "@/components/ui/part-icons";
import { buildInsights, type Insight } from "@/domain/insights";
import type { NetWorthModel } from "@/domain/netWorth";
import { fmtMoney, fmtNumber, fmtPct, fmtPctPlain, fmtSigned, ymLabel, ymLong } from "@/lib/format";
import { cn } from "@/lib/utils";

const VISIBLE_COUNT = 5;

export function InsightsCard({ model, currency }: { model: NetWorthModel; currency: string }) {
  const { t } = useTranslation();
  const [expanded, setExpanded] = useState(false);
  const insights = useMemo(() => buildInsights(model), [model]);
  const hidden = insights.length - VISIBLE_COUNT;
  return (
    <Card index={9} className="col-span-12 xl:col-span-5">
      <CardHeader icon={Sparkles} title={t("dashboard.insightsTitle")} actions={<span className="text-[12px] text-faint">{t("dashboard.insightsSub")}</span>} />
      {(expanded ? insights : insights.slice(0, VISIBLE_COUNT)).map((insight, i) => (
        <InsightRow key={i} insight={insight} model={model} currency={currency} />
      ))}
      {model.entries.length < 2 && <InlineEmpty icon={History}>{t("dashboard.needTwoEntries")}</InlineEmpty>}
      {hidden > 0 && (
        <Button size="sm" variant="ghost" className="mt-2 w-full" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
          {expanded ? t("dashboard.insights.showLess") : t("dashboard.insights.showMore", { hidden })}
          <ChevronDown className={cn("transition-transform", expanded && "rotate-180")} />
        </Button>
      )}
    </Card>
  );
}

function InsightRow({ insight, model, currency }: { insight: Insight; model: NetWorthModel; currency: string }) {
  const { t } = useTranslation();
  const { icon, color, node } = describe(insight);
  return (
    <div className="flex gap-3 border-b border-dashed border-border py-3 last:border-0">
      <IconTile icon={icon} color={color} className="size-8" />
      <p className="m-0 min-w-0 leading-[1.45] break-words text-muted">{node}</p>
    </div>
  );

  function describe(i: Insight): { icon: LucideIcon; color: string; node: ReactNode } {
    const b = <b className="font-semibold text-text" />;
    const money = (v: number) => fmtMoney(v, currency);
    const signed = (v: number) => fmtSigned(v, currency);
    switch (i.kind) {
      case "outdated":
        return {
          icon: Hourglass,
          color: "var(--warn)",
          node: <Trans i18nKey="dashboard.insights.outdated" count={i.months} values={{ name: i.part.name, share: fmtPctPlain(i.share, 0) }} components={{ b }} />,
        };
      case "goalPace":
        return {
          icon: Target,
          color: i.faster ? "var(--pos)" : "var(--warn)",
          node: (
            <Trans
              i18nKey={i.faster ? "dashboard.insights.goalFaster" : "dashboard.insights.goalSlower"}
              values={{ name: i.goal.name, pace: signed(i.pace), month: ymLabel(i.deadlineYm), since: ymLabel(i.sinceYm) }}
              components={{ b }}
            />
          ),
        };
      case "milestoneReached":
        return {
          icon: PartyPopper,
          color: "var(--pos)",
          node: (
            <Trans
              i18nKey={i.target === 0 ? "dashboard.insights.milestoneZeroReached" : "dashboard.insights.milestoneReached"}
              values={{ target: money(i.target), net: money(i.net) }}
              components={{ b }}
            />
          ),
        };
      case "milestone":
        return {
          icon: Flag,
          color: "var(--accent)",
          node: (
            <Trans
              i18nKey={i.target === 0 ? "dashboard.insights.milestoneZero" : "dashboard.insights.milestone"}
              values={{ target: money(i.target), amount: money(i.missing), month: ymLabel(i.ym) }}
              components={{ b }}
            />
          ),
        };
      case "dollarMillionReached":
        return {
          icon: PartyPopper,
          color: "var(--pos)",
          node: <Trans i18nKey="dashboard.insights.dollarMillionReached" values={{ target: fmtMoney(1_000_000, "USD") }} components={{ b }} />,
        };
      case "dollarMillion":
        return {
          icon: CircleDollarSign,
          color: "var(--pos)",
          node: <Trans i18nKey="dashboard.insights.dollarMillion" values={{ amount: money(i.missing), month: ymLabel(i.ym) }} components={{ b }} />,
        };
      case "debtFree":
        return {
          icon: PartyPopper,
          color: "var(--pos)",
          node: <Trans i18nKey="dashboard.insights.debtFree" values={{ amount: money(i.amount), month: ymLabel(i.sinceYm) }} components={{ b }} />,
        };
      case "netChange":
        return {
          icon: i.change >= 0 ? TrendingUp : TrendingDown,
          color: i.change >= 0 ? "var(--pos)" : "var(--neg)",
          node: (
            <Trans
              i18nKey={i.change >= 0 ? "dashboard.insights.grew" : "dashboard.insights.fell"}
              count={i.months}
              values={{ amount: money(Math.abs(i.change)), pct: i.pct === null ? "—" : fmtPct(i.pct) }}
              components={{ b }}
            />
          ),
        };
      case "drivers": {
        const values = {
          month: ymLabel(i.sinceYm),
          up: i.up?.part.name,
          upValue: i.up && signed(i.up.delta),
          down: i.down?.part.name,
          downValue: i.down && signed(i.down.delta),
        };
        const node =
          i.up && i.down ? (
            <Trans i18nKey="dashboard.insights.drivers" values={values} components={{ b }} />
          ) : (
            <Trans i18nKey={i.up ? "dashboard.insights.driversUp" : "dashboard.insights.driversDown"} values={values} components={{ b }} />
          );
        return { icon: ArrowUpDown, color: "var(--accent)", node };
      }
      case "debtDown":
        return {
          icon: TrendingDown,
          color: "var(--pos)",
          node: <Trans i18nKey="dashboard.insights.debtDown" values={{ amount: money(i.amount), pct: fmtPct(i.pct), month: ymLabel(i.sinceYm) }} components={{ b }} />,
        };
      case "liabilityDown":
        return {
          icon: partIcon(i.part, currency),
          color: model.partColor[i.part.id],
          node: (
            <Trans
              i18nKey="dashboard.insights.liabilityDown"
              values={{ name: i.part.name, amount: money(i.amount), avg: money(i.avg), month: ymLabel(i.sinceYm) }}
              components={{ b }}
            />
          ),
        };
      case "streak":
        return {
          icon: Flame,
          color: "var(--warn)",
          node: (
            <Trans
              i18nKey={i.months === i.best ? "dashboard.insights.streakBest" : "dashboard.insights.streak"}
              count={i.months}
              values={{ best: i.best }}
              components={{ b }}
            />
          ),
        };
      case "record":
        return { icon: Trophy, color: "var(--warn)", node: <Trans i18nKey="dashboard.insights.record" components={{ b }} /> };
      case "belowRecord":
        return {
          icon: Mountain,
          color: "var(--warn)",
          node: <Trans i18nKey="dashboard.insights.belowRecord" values={{ amount: money(i.amount), month: ymLabel(i.ym) }} components={{ b }} />,
        };
      case "fx": {
        const list = i.sums.map((s) => t("dashboard.insights.fxItem", { value: fmtMoney(s.value, s.currency), rate: fmtNumber(s.rate, 4) })).join(", ");
        return {
          icon: Coins,
          color: i.type === "asset" ? "var(--pos)" : "var(--neg)",
          node: (
            <Trans
              i18nKey={i.type === "asset" ? "dashboard.insights.fx" : "dashboard.insights.fxDebt"}
              values={{ total: money(i.total), pct: fmtPctPlain(i.share), list }}
              components={{ b }}
            />
          ),
        };
      }
      case "bestWorst":
        return {
          icon: CalendarCheck,
          color: "var(--accent)",
          node: (
            <Trans
              i18nKey="dashboard.insights.bestWorst"
              values={{ best: ymLong(i.best.ym), bestValue: signed(i.best.diff), worst: ymLong(i.worst.ym), worstValue: signed(i.worst.diff) }}
              components={{ b }}
            />
          ),
        };
    }
  }
}
