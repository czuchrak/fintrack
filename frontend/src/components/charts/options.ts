import type { ChartTokens } from "@/lib/theme";
import { alpha } from "@/lib/utils";
import { fmtCompact, fmtMoney } from "@/lib/format";
import { echarts, type EChartsOption } from "./echarts";

export const gradient = (color: string, from = 0.35, to = 0) =>
  new echarts.graphic.LinearGradient(0, 0, 0, 1, [
    { offset: 0, color: alpha(color, from) },
    { offset: 1, color: alpha(color, to) },
  ]);

export function tooltip(t: ChartTokens, currency = "PLN", extra: Record<string, unknown> = {}) {
  return {
    trigger: "axis",
    backgroundColor: t.panelSolid,
    borderColor: t.borderStrong,
    borderWidth: 1,
    padding: [10, 12],
    textStyle: { color: t.text, fontSize: 12.5 },
    extraCssText: "border-radius:12px;box-shadow:0 18px 40px -12px rgba(0,0,0,.45);",
    axisPointer: { type: "line", lineStyle: { color: t.borderStrong, type: "dashed" } },
    valueFormatter: (v: unknown) => (typeof v === "number" ? fmtMoney(v, currency) : "—"),
    ...extra,
  };
}

export function baseOption(t: ChartTokens, currency = "PLN"): EChartsOption {
  return {
    animationDuration: 900,
    animationEasing: "cubicOut",
    animationDurationUpdate: 600,
    animationEasingUpdate: "cubicInOut",
    textStyle: { fontFamily: "Geist Variable, system-ui, sans-serif", color: t.muted },
    grid: { left: 4, right: 18, top: 36, bottom: 4, containLabel: true },
    tooltip: tooltip(t, currency),
  };
}

export const categoryAxis = (t: ChartTokens, data: (string | number)[], extra: Record<string, unknown> = {}) => ({
  type: "category",
  data,
  boundaryGap: false,
  axisLine: { show: false },
  axisTick: { show: false },
  axisLabel: { color: t.faint, fontSize: 11, hideOverlap: true },
  ...extra,
});

export const valueAxis = (t: ChartTokens, extra: Record<string, unknown> = {}) => ({
  type: "value",
  splitNumber: 4,
  axisLabel: { color: t.faint, fontSize: 11, formatter: (v: number) => fmtCompact(v) },
  splitLine: { lineStyle: { color: t.border, type: [4, 4] } },
  ...extra,
});

export const legend = (t: ChartTokens) => ({
  top: 0,
  left: 0,
  icon: "roundRect",
  itemWidth: 10,
  itemHeight: 10,
  itemGap: 16,
  textStyle: { color: t.muted, fontSize: 12 },
});
