import {
  ArrowDownLeft, ArrowUpRight, ChartColumnBig, CircleCheck, CirclePause, ListTree, Percent, Plus, Receipt, Scale, Search, SearchX, ShoppingCart, CalendarClock, CalendarRange,
} from "lucide-react";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Navigate, useParams } from "react-router";
import { useProfile, usePropertyDetails } from "@/api/hooks";
import type { PropertyDetails, PropertyTransaction } from "@/api/types";
import { EChart } from "@/components/charts/EChart";
import { iconAxisTooltip, iconLegend } from "@/components/charts/chartIcons";
import { baseOption, categoryAxis, gradient, valueAxis } from "@/components/charts/options";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, IconTile } from "@/components/ui/card";
import { categoryIcon } from "@/components/ui/dynamic-icon";
import { EmptyState, InlineEmpty } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/field";
import { PageHeader } from "@/components/ui/page-header";
import { propertyStats, type PropertyStats } from "@/domain/property";
import { fmtMoney, fmtNumber, fmtPct, fmtSigned, monthShort, ymLabel, ymLong } from "@/lib/format";
import { monthOf } from "@/lib/months";
import { useChartTokens } from "@/lib/theme";
import { useDocumentTitle } from "@/lib/useDocumentTitle";
import { cn } from "@/lib/utils";
import { toneClass } from "@/components/ui/delta";
import { PageError, PageLoading } from "@/features/common/PageState";
import { categoryName } from "./categories";
import { TransactionSheet } from "./TransactionSheet";

export default function PropertyPage() {
  const { id } = useParams();
  const { data: profile } = useProfile();
  const known = profile?.properties.some((p) => p.id === id);
  const query = usePropertyDetails(known ? id : undefined);
  useDocumentTitle(query.data?.name);

  if (!known) return <Navigate to="/property/settings" replace />;
  if (query.isPending) return <PageLoading />;
  if (query.isError) return <PageError error={query.error} onRetry={query.refetch} />;
  return <Property property={query.data} currency={profile?.currency ?? "PLN"} />;
}

function Property({ property, currency }: { property: PropertyDetails; currency: string }) {
  const { t } = useTranslation();
  const stats = useMemo(() => propertyStats(property), [property]);
  const [sheet, setSheet] = useState<{ open: boolean; tx?: PropertyTransaction; key: number }>({ open: false, key: 0 });
  const open = (tx?: PropertyTransaction) => setSheet((s) => ({ open: true, tx, key: s.key + 1 }));

  return (
    <>
      <PageHeader
        eyebrow={
          <>
            {property.isActive ? <CircleCheck /> : <CirclePause />}
            {property.isActive ? t("properties.statusActive") : t("properties.statusInactive")} · {t("properties.txCount", { count: stats.tx.length })}
          </>
        }
        title={property.name}
        actions={
          <Button variant="primary" onClick={() => open()} data-cy="addTransaction">
            <Plus />
            {t("transactions.add")}
          </Button>
        }
      />
      {stats.tx.length === 0 ? (
        <EmptyState
          icon={ShoppingCart}
          title={t("transactions.empty.title")}
          actions={
            <Button variant="primary" onClick={() => open()} data-cy="addTransaction">
              <Plus />
              {t("transactions.empty.action")}
            </Button>
          }
        >
          <p>{t("transactions.empty.text1")}</p>
          <p className="mt-2">{t("transactions.empty.text2")}</p>
          <p className="mt-2">{t("transactions.empty.text3")}</p>
        </EmptyState>
      ) : (
        <PropertyDashboard stats={stats} currency={currency} onEdit={open} />
      )}
      {sheet.key > 0 && <TransactionSheet key={sheet.key} open={sheet.open} property={property} transaction={sheet.tx} onOpenChange={(o) => setSheet((s) => ({ ...s, open: o }))} />}
    </>
  );
}

function Kpi({ index, label, icon, color, value, sub }: { index: number; label: string; icon: typeof Receipt; color: string; value: React.ReactNode; sub: React.ReactNode }) {
  return (
    <Card index={index} className="col-span-6 p-4 sm:p-[18px] xl:col-span-3">
      <IconTile icon={icon} color={color} className="mb-3.5" />
      <div className="text-[12.5px] font-medium text-muted">{label}</div>
      <div className="num mt-1 mb-2 truncate text-[19px] font-semibold tracking-[-0.04em] sm:text-[24px]">{value}</div>
      <div className="text-[12px] text-muted">{sub}</div>
    </Card>
  );
}

function PropertyDashboard({ stats, currency, onEdit }: { stats: PropertyStats; currency: string; onEdit: (tx: PropertyTransaction) => void }) {
  const { t } = useTranslation();
  const costs = stats.cats.filter((c) => c.cat.isCost && c.cat.type !== "buy");
  const incomes = stats.cats.filter((c) => !c.cat.isCost);
  const max = Math.max(1, ...costs.map((c) => c.sum), ...incomes.map((c) => c.sum));

  return (
    <section className="grid grid-cols-12 gap-4">
      <Kpi index={0} label={t("properties.income")} icon={ArrowDownLeft} color="var(--pos)" value={fmtMoney(stats.incomeSum, currency)} sub={incomes.length ? t("properties.categoriesCount", { count: incomes.length }) : t("properties.noIncome")} />
      <Kpi index={1} label={t("properties.opCosts")} icon={ArrowUpRight} color="var(--neg)" value={fmtMoney(stats.opCost, currency)} sub={stats.buySum ? t("properties.plusPurchase", { amount: fmtMoney(stats.buySum, currency) }) : t("properties.noPurchase")} />
      <Kpi index={2} label={t("properties.balance")} icon={Scale} color="var(--accent)" value={fmtSigned(stats.incomeSum - stats.costSum, currency)} sub={t("properties.balanceSub")} />
      {stats.incomeSum ? (
        <Kpi
          index={3}
          label={t("properties.return")}
          icon={Percent}
          color="var(--warn)"
          value={stats.rate !== null ? `${fmtNumber(stats.rate * 100, 2)}%` : "—"}
          sub={stats.rateYearly !== null ? t("properties.perYear", { value: fmtNumber(stats.rateYearly * 100, 2) }) : t("properties.addPurchaseHint")}
        />
      ) : (
        <Kpi
          index={3}
          label={t("properties.avgCost")}
          icon={CalendarClock}
          color="var(--warn)"
          value={
            <>
              {fmtMoney(stats.opCost / Math.max(1, stats.monthly.length), currency)}
              <span className="text-sm text-muted">{t("dashboard.perMonth")}</span>
            </>
          }
          sub={t("properties.avgCostSub", { count: stats.monthly.length })}
        />
      )}

      <Card index={4} className="col-span-12 xl:col-span-8">
        <CardHeader icon={ChartColumnBig} title={t("properties.cashflowTitle")} subtitle={t("properties.cashflowSub")} />
        <CashflowChart stats={stats} currency={currency} />
      </Card>
      <Card index={5} className="col-span-12 xl:col-span-4">
        <CardHeader icon={ListTree} title={t("properties.whereTitle")} subtitle={`${t("properties.whereSub")}${stats.buySum ? t("properties.purchaseSkipped", { amount: fmtMoney(stats.buySum, currency) }) : ""}`} />
        <div className="flex flex-col gap-1">
          {[...costs, ...incomes].map((c) => {
            const Icon = categoryIcon(c.cat.type);
            return (
              <div key={c.cat.id} className="grid grid-cols-[minmax(0,1fr)_minmax(60px,0.8fr)_auto] items-center gap-3 py-1.5">
                <span className="flex min-w-0 items-center gap-2">
                  <Icon className="size-[15px] shrink-0 text-faint" />
                  <span className="truncate">{categoryName(c.cat)}</span>
                </span>
                <div className="h-2 overflow-hidden rounded-full bg-panel-2">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${(Math.abs(c.sum) / max) * 100}%`,
                      background: c.cat.isCost ? "linear-gradient(90deg,var(--neg),color-mix(in srgb,var(--neg) 55%,var(--warn)))" : "linear-gradient(90deg,var(--pos),color-mix(in srgb,var(--pos) 55%,var(--accent)))",
                    }}
                  />
                </div>
                <span className={cn("num text-right", !c.cat.isCost && "text-pos")}>{fmtMoney(c.sum, currency)}</span>
              </div>
            );
          })}
          {costs.length + incomes.length === 0 && <InlineEmpty icon={ListTree}>{t("properties.onlyPurchase")}</InlineEmpty>}
        </div>
      </Card>

      <Card index={6} className="col-span-12 xl:col-span-7">
        <TransactionsList stats={stats} currency={currency} onEdit={onEdit} />
      </Card>
      <Card index={7} className="col-span-12 xl:col-span-5">
        <CardHeader icon={CalendarRange} title={t("properties.yearsTitle")} />
        <YearsChart stats={stats} currency={currency} />
        <table className="mt-1 w-full text-[13px]">
          <thead>
            <tr className="text-[12px] text-muted">
              <th className="py-2 text-left font-[550]">{t("common.year")}</th>
              <th className="py-2 text-right font-[550]">{t("properties.income")}</th>
              <th className="py-2 text-right font-[550]">{t("properties.costs")}</th>
              <th className="py-2 text-right font-[550]">{t("properties.balance")}</th>
              {stats.buySum > 0 && <th className="py-2 text-right font-[550]">{t("properties.return")}</th>}
            </tr>
          </thead>
          <tbody>
            {[...stats.years].reverse().map((y) => (
              <tr key={y.year} className="border-t border-border">
                <td className="py-2.5">{y.year}</td>
                <td className="num py-2.5 text-right text-pos">{fmtMoney(y.incomes, currency)}</td>
                <td className="num py-2.5 text-right text-neg">{fmtMoney(y.costs, currency)}</td>
                <td className={cn("num py-2.5 text-right", toneClass(y.balance))}>{fmtSigned(y.balance, currency)}</td>
                {stats.buySum > 0 && <td className="num py-2.5 text-right text-muted">{fmtPct(y.rate, 2)}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </section>
  );
}

function TransactionsList({ stats, currency, onEdit }: { stats: PropertyStats; currency: string; onEdit: (tx: PropertyTransaction) => void }) {
  const { t } = useTranslation();
  const [filter, setFilter] = useState("all");
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const list = stats.tx.filter(
    (x) =>
      (filter === "all" || (filter === "cost" && x.cat.isCost) || (filter === "income" && !x.cat.isCost) || filter === x.cat.id) &&
      (!q ||
        categoryName(x.cat).toLowerCase().includes(q) ||
        x.cat.name.toLowerCase().includes(q) ||
        (x.details ?? "").toLowerCase().includes(q) ||
        fmtMoney(x.value, currency, 2).toLowerCase().includes(q) ||
        ymLong(x.ym).toLowerCase().includes(q)),
  );
  const groups = new Map<number, typeof list>();
  for (const x of list) groups.set(x.ym, [...(groups.get(x.ym) ?? []), x]);
  const chips = [
    ["all", t("common.all")],
    ["cost", t("properties.costs")],
    ["income", t("properties.income")],
    ...stats.cats.slice(0, 5).map((c) => [c.cat.id, categoryName(c.cat)]),
  ];

  return (
    <>
      <CardHeader
        icon={Receipt}
        title={t("properties.transactions")}
        actions={<Input icon={<Search className="text-faint" />} wrapperClassName="w-full sm:w-[260px]" placeholder={t("transactions.search")} value={query} onChange={(e) => setQuery(e.target.value)} aria-label={t("transactions.search")} />}
      />
      <div className="flex flex-wrap gap-1.5">
        {chips.map(([value, label]) => (
          <button
            key={value}
            type="button"
            aria-pressed={filter === value}
            onClick={() => setFilter(value)}
            className={cn(
              "rounded-full border border-border bg-panel px-3 py-1.5 text-[12.5px] text-muted transition",
              filter === value && "border-[color-mix(in_srgb,var(--accent)_60%,transparent)] bg-[color-mix(in_srgb,var(--accent)_14%,transparent)] text-text",
            )}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="-mx-1.5 mt-1 max-h-[560px] overflow-y-auto px-1.5">
        {list.length === 0 ? (
          <InlineEmpty icon={SearchX}>{t("transactions.noResults")}</InlineEmpty>
        ) : (
          [...groups].map(([ym, items]) => {
            const net = items.reduce((a, x) => a + (x.cat.isCost ? -x.value : x.value), 0);
            return (
              <div key={ym} className="mt-3.5">
                <h3 className="mb-1.5 flex justify-between px-1.5 text-[12px] font-[550] text-muted">
                  <span className="first-letter:uppercase">{ymLong(ym)}</span>
                  <span className={cn("num", toneClass(net))}>{fmtSigned(net, currency, 2)}</span>
                </h3>
                {items.map((x) => {
                  const Icon = categoryIcon(x.cat.type);
                  const color = x.cat.isCost ? "var(--neg)" : "var(--pos)";
                  return (
                    <button
                      key={x.id}
                      type="button"
                      data-cy="transactionRow"
                      onClick={() => onEdit(x)}
                      className="grid w-full grid-cols-[36px_minmax(0,1fr)_auto] items-center gap-3 rounded-xl px-1.5 py-2 text-left transition hover:bg-panel-2"
                    >
                      <IconTile icon={Icon} color={color} className="size-9 [&_svg]:size-4" />
                      <span className="min-w-0">
                        <span className="block truncate font-[550]">{categoryName(x.cat)}</span>
                        <span className="block truncate text-[12px] text-muted">
                          {Number(x.date.slice(8, 10))} {monthShort(monthOf(x.ym))}
                          {x.details ? ` · ${x.details}` : ""}
                        </span>
                      </span>
                      <span className={cn("num font-semibold", !x.cat.isCost && "text-pos")}>
                        {x.cat.isCost ? "−" : "+"}
                        {fmtMoney(x.value, currency, 2)}
                      </span>
                    </button>
                  );
                })}
              </div>
            );
          })
        )}
      </div>
    </>
  );
}

function CashflowChart({ stats, currency }: { stats: PropertyStats; currency: string }) {
  const { t } = useTranslation();
  const tk = useChartTokens();
  const option = useMemo(() => {
    let cum = 0;
    const icons = [
      { name: t("properties.income"), Icon: ArrowDownLeft, color: tk.pos },
      { name: t("properties.costs"), Icon: ArrowUpRight, color: tk.neg },
      { name: t("properties.cumulative"), Icon: Scale, color: tk.accent },
    ];
    return {
      ...baseOption(tk, currency),
      legend: iconLegend(tk, icons),
      tooltip: iconAxisTooltip(tk, currency, icons, (v) => fmtMoney(v, currency)),
      xAxis: categoryAxis(tk, stats.monthly.map((m) => ymLabel(m.ym)), { boundaryGap: true }),
      yAxis: [valueAxis(tk), valueAxis(tk, { splitLine: { show: false } })],
      series: [
        { name: t("properties.income"), type: "bar", stack: "c", barMaxWidth: 14, data: stats.monthly.map((m) => +m.income.toFixed(2)), itemStyle: { color: gradient(tk.pos, 0.95, 0.6), borderRadius: [5, 5, 0, 0] } },
        { name: t("properties.costs"), type: "bar", stack: "c", barMaxWidth: 14, data: stats.monthly.map((m) => -m.cost.toFixed(2)), itemStyle: { color: gradient(tk.neg, 0.6, 0.95), borderRadius: [0, 0, 5, 5] } },
        { name: t("properties.cumulative"), type: "line", yAxisIndex: 1, smooth: 0.3, showSymbol: false, data: stats.monthly.map((m) => +(cum += m.income - m.cost).toFixed(2)), lineStyle: { width: 2.4, color: tk.accent }, itemStyle: { color: tk.accent } },
      ],
    };
  }, [stats, tk, t, currency]);
  return <EChart option={option} height={320} ariaLabel={t("properties.cashflowTitle")} />;
}

function YearsChart({ stats, currency }: { stats: PropertyStats; currency: string }) {
  const { t } = useTranslation();
  const tk = useChartTokens();
  const option = useMemo(() => {
    const icons = [
      { name: t("properties.income"), Icon: ArrowDownLeft, color: tk.pos },
      { name: t("properties.costs"), Icon: ArrowUpRight, color: tk.neg },
    ];
    return {
      ...baseOption(tk, currency),
      legend: iconLegend(tk, icons),
      tooltip: iconAxisTooltip(tk, currency, icons, (v) => fmtMoney(v, currency)),
      xAxis: categoryAxis(tk, stats.years.map((y) => y.year), { boundaryGap: true }),
      yAxis: valueAxis(tk),
      series: [
        { name: t("properties.income"), type: "bar", barGap: "20%", barMaxWidth: 22, data: stats.years.map((y) => +y.incomes.toFixed(2)), itemStyle: { color: tk.pos, borderRadius: [6, 6, 0, 0] } },
        { name: t("properties.costs"), type: "bar", barMaxWidth: 22, data: stats.years.map((y) => +y.costs.toFixed(2)), itemStyle: { color: tk.neg, borderRadius: [6, 6, 0, 0] } },
      ],
    };
  }, [stats, tk, t, currency]);
  return <EChart option={option} height={200} />;
}
