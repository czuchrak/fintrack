import { History, TrendingUp } from "lucide-react";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { EChart } from "@/components/charts/EChart";
import { iconAxisTooltip, iconLegend } from "@/components/charts/chartIcons";
import { baseOption, gradient, valueAxis } from "@/components/charts/options";
import type { FireInfo } from "@/domain/fire";
import { fmtMoney, ymLabel } from "@/lib/format";
import { currentYm, ymOf, ymToIsoDate } from "@/lib/months";
import { useChartTokens } from "@/lib/theme";
import { FIRE_ICONS } from "./FireCard";

export function FireChart({ name, info, currency }: { name: string; info: FireInfo; currency: string }) {
  const { t } = useTranslation();
  const tk = useChartTokens();
  const option = useMemo(() => {
    const now = currentYm();
    const history = info.history.map((h) => [ymToIsoDate(h.ym), +h.value.toFixed(2)]);
    const forecast = info.rows.slice(0, info.chartRows).map((r, k) => [ymToIsoDate(now + k * 12), +r.capital.toFixed(2)]);
    const { target } = info.main;
    const phaseName = target === "coast" ? t("fire.coastCapital") : t("fire.baristaCapital");
    const phase = info.rows.flatMap((r, k) => {
      const value = target === "coast" ? r.coastCapital : target === "barista" ? r.baristaCapital : null;
      return value === null ? [] : [[ymToIsoDate(now + k * 12), +value.toFixed(2)]];
    });
    const icons = [
      { name: t("goals.history"), Icon: History, color: tk.accent },
      { name: t("fire.projection"), Icon: TrendingUp, color: tk.pos },
      ...(phase.length ? [{ name: phaseName, Icon: FIRE_ICONS[target], color: tk.warn }] : []),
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
          name: t("fire.projection"),
          type: "line",
          smooth: 0.2,
          showSymbol: false,
          data: forecast,
          lineStyle: { width: 2, type: [6, 5], color: tk.pos },
          itemStyle: { color: tk.pos },
          markLine: { symbol: "none", silent: true, lineStyle: { color: tk.faint, type: "dotted" }, label: { color: tk.muted, formatter: t("goals.target"), position: "insideEndTop" }, data: [{ yAxis: info.main.needed }] },
        },
        ...(phase.length
          ? [{ name: phaseName, type: "line", smooth: 0.2, showSymbol: false, data: phase, lineStyle: { width: 2, type: [6, 5], color: tk.warn }, itemStyle: { color: tk.warn } }]
          : []),
      ],
    };
  }, [info, tk, t, currency]);
  return <EChart option={option} height={220} ariaLabel={name} />;
}
