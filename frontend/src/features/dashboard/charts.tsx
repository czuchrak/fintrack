import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { ChartArea, Gem, Landmark, Wallet } from "lucide-react";
import { EChart } from "@/components/charts/EChart";
import { escapeHtml, iconAxisTooltip, iconDataUrl, iconLegend, tooltipIcon, type ChartSeriesIcon } from "@/components/charts/chartIcons";
import { baseOption, categoryAxis, gradient, tooltip, valueAxis } from "@/components/charts/options";
import { partIcon } from "@/components/ui/part-icons";
import { CardHeader } from "@/components/ui/card";
import { Segmented } from "@/components/ui/segmented";
import { lastChanges, type NetWorthModel, yearsSummary } from "@/domain/netWorth";
import { fmtCompact, fmtMoney, fmtNumber, fmtSigned, fmtThousands, monthLong, monthNames, ymLabel } from "@/lib/format";
import { monthOf, yearOf } from "@/lib/months";
import { useChartTokens } from "@/lib/theme";
import { alpha } from "@/lib/utils";

export function Sparkline({ model, currency }: { model: NetWorthModel; currency: string }) {
  const tk = useChartTokens();
  const option = useMemo(() => {
    const es = model.entries.slice(-24);
    return {
      ...baseOption(tk, currency),
      grid: { left: 0, right: 0, top: 6, bottom: 0 },
      xAxis: { type: "category", show: false, boundaryGap: false, data: es.map((e) => ymLabel(e.ym)) },
      yAxis: { type: "value", show: false, scale: true },
      series: [{ type: "line", smooth: 0.35, symbol: "none", data: es.map((e) => +e.net.toFixed(2)), lineStyle: { width: 2.4, color: tk.accent }, areaStyle: { color: gradient(tk.accent, 0.32) } }],
    };
  }, [model, tk, currency]);
  return <EChart option={option} height={96} />;
}

export type HistoryTab = "net" | "asset" | "liability";
export type Range = 6 | 12 | 24 | 0;

export function HistoryChart({ model, currency }: { model: NetWorthModel; currency: string }) {
  const { t } = useTranslation();
  const tk = useChartTokens();
  const [tab, setTab] = useState<HistoryTab>("net");
  const [range, setRange] = useState<Range>(12);

  const option = useMemo(() => {
    const last = model.last!;
    const es = model.entries.filter((e) => !range || e.ym > last.ym - range);
    const x = es.map((e) => ymLabel(e.ym));
    const shown = model.parts.filter((p) => p.type === tab && es.some((e) => e.pv[p.id]?.base));
    const icons: ChartSeriesIcon[] =
      tab === "net"
        ? [
            { name: t("common.netWorth"), Icon: Gem, color: tk.accent },
            { name: t("common.assets"), Icon: Wallet, color: tk.pos },
            { name: t("common.liabilities"), Icon: Landmark, color: tk.neg },
          ]
        : shown.map((p) => ({ name: p.name, Icon: partIcon(p, currency), color: model.partColor[p.id] }));
    const series =
      tab === "net"
        ? [
            { name: t("common.netWorth"), type: "line", smooth: 0.3, showSymbol: es.length < 3, symbolSize: 6, data: es.map((e) => +e.net.toFixed(2)), lineStyle: { width: 3, color: tk.accent }, itemStyle: { color: tk.accent }, areaStyle: { color: gradient(tk.accent, 0.3) }, emphasis: { focus: "series" } },
            { name: t("common.assets"), type: "line", smooth: 0.3, showSymbol: es.length < 3, data: es.map((e) => +e.assets.toFixed(2)), lineStyle: { width: 1.6, color: tk.pos }, itemStyle: { color: tk.pos } },
            { name: t("common.liabilities"), type: "line", smooth: 0.3, showSymbol: es.length < 3, data: es.map((e) => +e.liabilities.toFixed(2)), lineStyle: { width: 1.6, color: tk.neg, type: [6, 4] }, itemStyle: { color: tk.neg } },
          ]
        : shown.map((p) => ({
              name: p.name,
              type: "line",
              stack: "s",
              smooth: 0.3,
              showSymbol: false,
              data: es.map((e) => +(e.pv[p.id]?.base ?? 0).toFixed(2)),
              lineStyle: { width: 1.2, color: model.partColor[p.id] },
              itemStyle: { color: model.partColor[p.id] },
              areaStyle: { color: gradient(model.partColor[p.id], 0.55, 0.12) },
              emphasis: { focus: "series" },
            }));
    return {
      ...baseOption(tk, currency),
      legend: iconLegend(tk, icons),
      tooltip: iconAxisTooltip(tk, currency, icons, (v) => fmtMoney(v, currency)),
      xAxis: categoryAxis(tk, x),
      yAxis: valueAxis(tk, { scale: tab === "net" }),
      series,
    };
  }, [model, tab, range, tk, t, currency]);

  return (
    <>
      <CardHeader
        icon={ChartArea}
        title={t("dashboard.historyTitle")}
        subtitle={t("dashboard.historyHint")}
        actions={
          <>
            <Segmented
              value={tab}
              onChange={setTab}
              ariaLabel={t("dashboard.historyTitle")}
              options={[
                { value: "net", label: t("common.netWorth") },
                { value: "asset", label: t("common.assets") },
                { value: "liability", label: t("common.liabilities") },
              ]}
            />
            <Segmented
              value={range}
              onChange={setRange}
              ariaLabel={t("dashboard.range")}
              options={[
                { value: 6, label: t("dashboard.range6m") },
                { value: 12, label: t("dashboard.range1y") },
                { value: 24, label: t("dashboard.range2y") },
                { value: 0, label: t("dashboard.rangeMax") },
              ]}
            />
          </>
        }
      />
      <EChart option={option} height={340} ariaLabel={t("dashboard.historyTitle")} />
    </>
  );
}

export function WaterfallChart({ model, currency }: { model: NetWorthModel; currency: string }) {
  const tk = useChartTokens();
  const option = useMemo(() => {
    const { prev, last } = model;
    const items = lastChanges(model);
    const labels = [ymLabel(prev!.ym), ...items.map((i) => i.part.name), ymLabel(last!.ym)];
    const partIcons = items.map((i) => ({ Icon: partIcon(i.part, currency), color: model.partColor[i.part.id] }));
    const rich: Record<string, object> = { n: { color: tk.faint, fontSize: 11, lineHeight: 15 } };
    partIcons.forEach((i, k) => {
      const url = iconDataUrl(i.Icon, i.color, 32);
      if (url) rich[`i${k}`] = { backgroundColor: { image: url }, width: 16, height: 16, lineHeight: 20 };
    });
    const base: number[] = [0];
    const values: { value: number; raw?: number; itemStyle: object }[] = [
      { value: +prev!.net.toFixed(2), itemStyle: { color: alpha(tk.muted, 0.35), borderRadius: [8, 8, 0, 0] } },
    ];
    let run = prev!.net;
    for (const i of items) {
      base.push(+Math.min(run, run + i.delta).toFixed(2));
      run += i.delta;
      const c = i.delta >= 0 ? tk.pos : tk.neg;
      values.push({ value: +Math.abs(i.delta).toFixed(2), raw: i.delta, itemStyle: { color: gradient(c, 0.95, 0.55), borderRadius: 6 } });
    }
    base.push(0);
    values.push({ value: +last!.net.toFixed(2), itemStyle: { color: gradient(tk.accent, 0.95, 0.5), borderRadius: [8, 8, 0, 0] } });
    const middle = base.slice(1, -1);
    const lows = [prev!.net, last!.net, ...middle];
    const highs = [prev!.net, last!.net, ...middle.map((b, i) => b + values[i + 1].value)];
    const mn = Math.min(...lows);
    const mx = Math.max(...highs);
    const pad = (mx - mn) * 0.25 || Math.max(1000, Math.abs(mx) * 0.05);
    const step = Math.pow(10, Math.max(2, Math.floor(Math.log10(Math.max(pad, 1)))));
    return {
      ...baseOption(tk, currency),
      grid: { left: 4, right: 8, top: 24, bottom: 4, containLabel: true },
      tooltip: tooltip(tk, currency, {
        trigger: "item",
        formatter: (p: { dataIndex: number; name: string }) => {
          const v = values[p.dataIndex];
          const icon = partIcons[p.dataIndex - 1];
          return `<b>${icon ? tooltipIcon(icon.Icon, icon.color) : ""}${escapeHtml(p.name)}</b><br/>${v.raw !== undefined ? fmtSigned(v.raw, currency) : fmtMoney(v.value, currency)}`;
        },
      }),
      xAxis: categoryAxis(tk, labels, {
        boundaryGap: true,
        axisLabel: {
          color: tk.faint,
          fontSize: 11,
          interval: 0,
          width: 74,
          overflow: "truncate",
          rotate: items.length > 5 ? 35 : 0,
          rich,
          // Accounts get their icon above the name (icon only on narrow screens); the first/last bars are months.
          formatter: (value: string, index: number) => {
            const text = value.replace(/[{}]/g, "");
            if (!rich[`i${index - 1}`]) return `{n|${text}}`;
            return window.innerWidth < 640 ? `{i${index - 1}|}` : `{i${index - 1}|}\n{n|${text}}`;
          },
        },
      }),
      yAxis: valueAxis(tk, {
        min: Math.floor((mn - pad) / step) * step,
        max: Math.ceil((mx + pad * 0.4) / step) * step,
        axisLabel: { color: tk.faint, fontSize: 11, showMinLabel: false, showMaxLabel: false, formatter: (v: number) => fmtThousands(v) },
      }),
      series: [
        { type: "bar", stack: "w", data: base, itemStyle: { color: "transparent" }, emphasis: { disabled: true }, tooltip: { show: false } },
        {
          type: "bar",
          stack: "w",
          barMaxWidth: 48,
          data: values,
          label: {
            show: true,
            position: "top",
            fontSize: 11,
            color: tk.muted,
            formatter: (p: { dataIndex: number }) => {
              const v = values[p.dataIndex];
              return v.raw !== undefined ? `${v.raw > 0 ? "+" : "−"}${fmtCompact(Math.abs(v.raw))}` : fmtThousands(v.value);
            },
          },
        },
      ],
    };
  }, [model, tk, currency]);
  return <EChart option={option} height={300} />;
}

export function YearsChart({ model, currency }: { model: NetWorthModel; currency: string }) {
  const tk = useChartTokens();
  const option = useMemo(() => {
    const ys = yearsSummary(model);
    return {
      ...baseOption(tk, currency),
      grid: { left: 4, right: 4, top: 22, bottom: 4, containLabel: true },
      tooltip: tooltip(tk, currency, { trigger: "item" }),
      xAxis: categoryAxis(tk, ys.map((y) => y.year), { boundaryGap: true }),
      yAxis: valueAxis(tk, { show: false }),
      series: [
        {
          type: "bar",
          barMaxWidth: 44,
          data: ys.map((y) => ({
            value: +y.value.toFixed(2),
            itemStyle: { color: y.value >= 0 ? gradient(tk.pos, 0.95, 0.45) : gradient(tk.neg, 0.45, 0.95), borderRadius: y.value >= 0 ? [8, 8, 3, 3] : [3, 3, 8, 8] },
          })),
          label: { show: true, position: "top", color: tk.muted, fontSize: 11, formatter: (p: { value: number }) => `${p.value > 0 ? "+" : p.value < 0 ? "−" : ""}${fmtCompact(Math.abs(p.value))}` },
        },
      ],
    };
  }, [model, tk, currency]);
  return <EChart option={option} height={170} />;
}

export function MonthHeatmap({ model, currency }: { model: NetWorthModel; currency: string }) {
  const tk = useChartTokens();
  const years = useMemo(() => [...new Set(model.monthly.map((m) => yearOf(m.ym)))].sort((a, b) => a - b), [model]);
  const option = useMemo(() => {
    const max = Math.max(1, ...model.monthly.map((m) => Math.abs(m.diff)));
    return {
      ...baseOption(tk, currency),
      grid: { left: 4, right: 4, top: 4, bottom: 4, containLabel: true },
      tooltip: tooltip(tk, currency, {
        trigger: "item",
        formatter: (p: { value: [number, number, number] }) => `<b>${monthLong(p.value[0])} ${years[p.value[1]]}</b><br/>${fmtSigned(p.value[2], currency)}`,
      }),
      xAxis: { type: "category", data: monthNames("short"), position: "top", axisLine: { show: false }, axisTick: { show: false }, axisLabel: { color: tk.faint, fontSize: 11 } },
      yAxis: { type: "category", data: years.map(String), inverse: true, axisLine: { show: false }, axisTick: { show: false }, axisLabel: { color: tk.faint, fontSize: 11 } },
      visualMap: { show: false, min: -max, max, inRange: { color: [tk.neg, alpha(tk.muted, 0.15), tk.pos] } },
      series: [
        {
          type: "heatmap",
          data: model.monthly.map((m) => [monthOf(m.ym), years.indexOf(yearOf(m.ym)), +m.diff.toFixed(2)]),
          itemStyle: { borderRadius: 8, borderColor: tk.panelSolid, borderWidth: 3 },
          label: {
            show: window.innerWidth >= 640,
            fontSize: 10.5,
            color: "#fff",
            formatter: (p: { value: [number, number, number] }) => `${p.value[2] > 0 ? "+" : p.value[2] < 0 ? "−" : ""}${fmtNumber(Math.abs(p.value[2]) / 1000, 1)}`,
          },
          emphasis: { itemStyle: { borderColor: tk.text, borderWidth: 2 } },
        },
      ],
    };
  }, [model, years, tk, currency]);
  return <EChart option={option} height={years.length * 44 + 40} className="[&_canvas]:!cursor-default" />;
}
