import { Gauge, History, Target } from "lucide-react";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import type { StandardGoal } from "@/api/types";
import { EChart } from "@/components/charts/EChart";
import { iconAxisTooltip, iconLegend } from "@/components/charts/chartIcons";
import { baseOption, gradient, valueAxis } from "@/components/charts/options";
import type { GoalInfo } from "@/domain/netWorth";
import { fmtMoney, ymLabel } from "@/lib/format";
import { currentYm, ymOf, ymToIsoDate } from "@/lib/months";
import { useChartTokens } from "@/lib/theme";

/** The pace line is cut after this many months (or twice the time to the deadline), so a slow pace does not squeeze the chart. */
const MIN_PACE_MONTHS = 120;

export function GoalChart({ goal, info, lastYm, currency }: { goal: StandardGoal; info: GoalInfo; lastYm?: number; currency: string }) {
  const { t } = useTranslation();
  const tk = useChartTokens();
  const option = useMemo(() => {
    const history = info.history.map((h) => [ymToIsoDate(h.ym), +h.value.toFixed(2)]);
    const now = currentYm();
    const project = (monthly: number, months: number) => {
      const points: [string, number][] = [];
      if (lastYm === undefined) return points;
      const i = goal.returnRate / 1200;
      let v = info.current;
      points.push([ymToIsoDate(lastYm), +v.toFixed(2)]);
      if (now > lastYm) points.push([ymToIsoDate(now), +v.toFixed(2)]);
      for (let k = 1; k <= months; k++) {
        v = v * (1 + i) + monthly;
        if (k % 3 === 0 || k === months) points.push([ymToIsoDate(now + k), +v.toFixed(2)]);
      }
      return points;
    };
    const plan = info.overdue ? [] : project(info.monthly, info.months);
    const paceLimit = Math.max(MIN_PACE_MONTHS, info.months * 2);
    const finishMonths = info.finishYm === null ? Infinity : info.finishYm - now;
    const pace = info.progress < 1 && info.history.length > 1 ? project(info.deposits, Math.min(finishMonths, paceLimit)) : [];
    // The last deposit usually overshoots the target a little.
    if (pace.length && finishMonths <= paceLimit) pace[pace.length - 1][1] = goal.value;
    const icons = [
      { name: t("goals.history"), Icon: History, color: tk.accent },
      { name: t("goals.plan"), Icon: Target, color: tk.pos },
      ...(pace.length ? [{ name: t("goals.currentPace"), Icon: Gauge, color: tk.warn }] : []),
    ];
    return {
      ...baseOption(tk, currency),
      legend: iconLegend(tk, icons),
      grid: { left: 4, right: 18, top: 34, bottom: 4, containLabel: true },
      tooltip: iconAxisTooltip(tk, currency, icons, (v) => fmtMoney(v, currency), (ps) => ymLabel(ymOf((ps[0].value as [string, number])[0]))),
      xAxis: {
        type: "time",
        axisLine: { show: false },
        axisTick: { show: false },
        splitLine: { show: false },
        axisLabel: { color: tk.faint, fontSize: 11, hideOverlap: true, formatter: (v: number) => String(new Date(v).getFullYear()) },
      },
      yAxis: valueAxis(tk),
      series: [
        { name: t("goals.history"), type: "line", smooth: 0.3, showSymbol: history.length < 3, data: history, lineStyle: { width: 2.4, color: tk.accent }, itemStyle: { color: tk.accent }, areaStyle: { color: gradient(tk.accent, 0.25) } },
        {
          name: t("goals.plan"),
          type: "line",
          smooth: 0.2,
          showSymbol: false,
          data: plan,
          lineStyle: { width: 2, type: [6, 5], color: tk.pos },
          itemStyle: { color: tk.pos },
          markLine: { symbol: "none", silent: true, lineStyle: { color: tk.faint, type: "dotted" }, label: { color: tk.muted, formatter: t("goals.target"), position: "insideEndTop" }, data: [{ yAxis: goal.value }] },
        },
        ...(pace.length
          ? [{ name: t("goals.currentPace"), type: "line", smooth: 0.2, showSymbol: false, data: pace, lineStyle: { width: 2, type: [6, 5], color: tk.warn }, itemStyle: { color: tk.warn } }]
          : []),
      ],
    };
  }, [goal, info, lastYm, tk, t, currency]);
  return <EChart option={option} height={220} ariaLabel={goal.name} />;
}
