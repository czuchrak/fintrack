import {
  CalendarCheck, CalendarDays, CalendarPlus, ChartColumn, ChevronRight, Gauge, Gem, Grid3x3, History,
  Landmark, Layers, Mountain, PieChart, Rocket, Sparkles, Target, TrendingDown, TrendingUp, Trophy, Wallet, Waves, type LucideIcon,
} from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { Trans, useTranslation } from "react-i18next";
import { Link } from "react-router";
import { useNetWorth, useProfile } from "@/api/hooks";
import { useUi } from "@/components/layout/ui-context";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, IconTile } from "@/components/ui/card";
import { Delta, toneClass } from "@/components/ui/delta";
import { EmptyState, InlineEmpty } from "@/components/ui/empty-state";
import { Progress } from "@/components/ui/progress";
import { PageHeader } from "@/components/ui/page-header";
import {
  debtRatio, dueEntryYm, entryMonthsAgo, goalInfo, lastChanges, monthlyPace, yearAgoEntry, yearsSummary, type NetWorthModel,
} from "@/domain/netWorth";
import { fmtMoney, fmtNumber, fmtPct, fmtSigned, ymLabel, ymLong } from "@/lib/format";
import { useCountUp } from "@/lib/useCountUp";
import { useDocumentTitle } from "@/lib/useDocumentTitle";
import { cn } from "@/lib/utils";
import { PageError, PageLoading } from "@/features/common/PageState";
import { PartIconTile } from "@/components/ui/part-icon-tile";
import { partIcon } from "@/components/ui/part-icons";
import { GoalCard } from "@/features/goals/GoalCard";
import { HistoryChart, MonthHeatmap, Sparkline, WaterfallChart, YearsChart } from "./charts";

export default function DashboardPage() {
  const { t } = useTranslation();
  useDocumentTitle(t("nav.dashboard"));
  const { data: model, isPending, isError, error, refetch } = useNetWorth();
  const { data: profile } = useProfile();
  const { openEntry } = useUi();
  const currency = profile?.currency ?? "PLN";

  if (isPending) return <PageLoading />;
  if (isError) return <PageError error={error} onRetry={refetch} />;

  if (!model.parts.length)
    return (
      <>
        <PageHeader title={t("dashboard.title")} />
        <EmptyState
          icon={Layers}
          title={t("dashboard.emptyParts.title")}
          actions={
            <Button variant="primary" asChild>
              <Link to="/networth/parts">{t("dashboard.emptyParts.action")}</Link>
            </Button>
          }
        >
          {t("dashboard.emptyParts.text")}
        </EmptyState>
      </>
    );

  if (!model.last)
    return (
      <>
        <PageHeader title={t("dashboard.title")} />
        <EmptyState
          icon={CalendarPlus}
          title={t("dashboard.emptyEntries.title")}
          actions={
            <Button variant="primary" onClick={() => openEntry()}>
              {t("dashboard.emptyEntries.action")}
            </Button>
          }
        >
          {t("dashboard.emptyEntries.text")}
        </EmptyState>
      </>
    );

  return <Dashboard model={model} currency={currency} />;
}

function Dashboard({ model, currency }: { model: NetWorthModel; currency: string }) {
  const { t } = useTranslation();
  const { openEntry } = useUi();
  const last = model.last!;
  const prev = model.prev;
  const dueYm = dueEntryYm(model);

  return (
    <>
      <PageHeader
        eyebrow={
          <>
            <CalendarDays />
            {t("dashboard.asOf", { month: ymLong(last.ym) })}
          </>
        }
        title={t("dashboard.title")}
      />
      {dueYm !== undefined && (
        <div className="mb-4 flex flex-wrap items-center gap-3.5 rounded-2xl border border-[color-mix(in_srgb,var(--accent)_30%,transparent)] bg-[linear-gradient(90deg,color-mix(in_srgb,var(--accent)_14%,transparent),transparent)] px-4 py-3.5 animate-rise">
          <span className="grid size-9 place-items-center rounded-[11px] bg-[color-mix(in_srgb,var(--accent)_22%,transparent)] text-accent-2">
            <CalendarPlus className="size-[18px]" />
          </span>
          <div className="min-w-0 flex-1">
            <b className="font-semibold">{t("dashboard.banner.title", { month: ymLong(dueYm) })}</b>{" "}
            <span className="text-muted">{t("dashboard.banner.text", { month: ymLabel(last.ym) })}</span>
          </div>
          <Button size="sm" variant="primary" onClick={() => openEntry(dueYm)}>
            {t("dashboard.banner.action")}
          </Button>
        </div>
      )}

      <section className="grid grid-cols-12 gap-4">
        <HeroCard model={model} currency={currency} />
        <div className="col-span-12 grid grid-cols-2 gap-3 sm:gap-4 xl:col-span-5">
          <Kpi index={1} icon={Wallet} color="var(--pos)" label={t("common.assets")} value={fmtMoney(last.assets, currency)}>
            {prev && <><Delta value={last.assets - prev.assets} currency={currency} /> {t("dashboard.mom")}</>}
          </Kpi>
          <Kpi index={2} icon={Landmark} color="var(--neg)" label={t("common.liabilities")} value={fmtMoney(last.liabilities, currency)}>
            {prev && <><Delta value={last.liabilities - prev.liabilities} invert currency={currency} /> {t("dashboard.mom")}</>}
          </Kpi>
          <DebtKpi model={model} />
          <PaceKpi model={model} currency={currency} />
        </div>

        <Card index={5} className="col-span-12">
          <HistoryChart model={model} currency={currency} />
        </Card>

        <Card index={6} className="col-span-12 xl:col-span-7">
          {prev ? (
            <>
              <CardHeader
                icon={Waves}
                title={t("dashboard.changesTitle")}
                subtitle={`${ymLabel(prev.ym)} → ${ymLabel(last.ym)} · ${t("dashboard.changesSub")}`}
                actions={<Delta value={last.net - prev.net} currency={currency} />}
              />
              {lastChanges(model).length ? (
                <WaterfallChart model={model} currency={currency} />
              ) : (
                <InlineEmpty icon={Waves}>{t("dashboard.noChanges")}</InlineEmpty>
              )}
            </>
          ) : (
            <>
              <CardHeader icon={Waves} title={t("dashboard.changesTitle")} />
              <InlineEmpty icon={History}>{t("dashboard.needTwoEntries")}</InlineEmpty>
            </>
          )}
        </Card>
        <AllocationCard model={model} currency={currency} />

        <GoalsCard model={model} currency={currency} />
        <InsightsCard model={model} currency={currency} />

        <YearsCard model={model} currency={currency} />
        <Card index={11} className="col-span-12 xl:col-span-7">
          <CardHeader icon={Grid3x3} title={t("dashboard.heatmapTitle")} subtitle={t("dashboard.heatmapSub")} />
          {model.monthly.length ? <MonthHeatmap model={model} currency={currency} /> : <InlineEmpty icon={Grid3x3}>{t("dashboard.needTwoEntries")}</InlineEmpty>}
        </Card>
      </section>
    </>
  );
}

function HeroCard({ model, currency }: { model: NetWorthModel; currency: string }) {
  const { t } = useTranslation();
  const last = model.last!;
  const shown = useCountUp(last.net);
  const periods = [1, 3, 6, 12, 24].map((n) => ({ n, e: entryMonthsAgo(model, n) })).filter((p) => p.e);
  return (
    <Card index={0} className="relative col-span-12 overflow-hidden p-6 xl:col-span-7">
      <div className="pointer-events-none absolute -right-[20%] -bottom-[60%] left-[30%] h-[120%] bg-[radial-gradient(closest-side,color-mix(in_srgb,var(--accent)_22%,transparent),transparent)]" />
      <div className="relative flex items-start justify-between gap-3">
        <h2 className="flex items-center gap-2 text-[15px] font-semibold">
          <Gem className="size-4 text-muted" />
          {t("common.netWorth")}
        </h2>
        {model.prev && <Delta value={last.net - model.prev.net} currency={currency} />}
      </div>
      <div className="num relative mt-2 mb-2.5 text-[40px] leading-[1.05] font-semibold tracking-[-0.05em] sm:text-[54px]" aria-label={fmtMoney(last.net, currency)}>
        {fmtNumber(shown)}
        <span className="ml-1.5 text-[20px] tracking-[-0.02em] text-muted sm:text-[24px]">{currency === "PLN" ? t("common.currencyShort") : currency}</span>
      </div>
      <div className="relative text-[13px] text-muted">
        {t("common.assets")} <b className="num text-text">{fmtMoney(last.assets, currency)}</b> &nbsp;·&nbsp; {t("common.liabilities")}{" "}
        <b className="num text-text">{fmtMoney(last.liabilities, currency)}</b>
      </div>
      {model.entries.length > 1 && (
        <div className="relative -mx-2 mt-2">
          <Sparkline model={model} currency={currency} />
        </div>
      )}
      {periods.length > 0 && (
        <div className="relative mt-3.5 grid grid-cols-3 gap-2 sm:grid-cols-5">
          {periods.map(({ n, e }) => {
            const v = last.net - e!.net;
            return (
              <div key={n} className="surface-2 rounded-[13px] px-3 py-2.5">
                <div className="mb-1 text-[11.5px] text-muted">{t("common.monthsShort", { count: n })}</div>
                <div className={cn("num truncate text-[13.5px] font-semibold", toneClass(v))}>{fmtSigned(v, currency)}</div>
                <div className="num mt-0.5 text-[11.5px] text-faint">{e!.net ? fmtPct(v / Math.abs(e!.net)) : "—"}</div>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}

function Kpi({ index, icon, color, label, value, children }: { index: number; icon: LucideIcon; color: string; label: string; value: ReactNode; children?: ReactNode }) {
  return (
    <Card index={index} className="p-4 sm:p-[18px]">
      <IconTile icon={icon} color={color} className="mb-3.5" />
      <div className="text-[12.5px] font-medium text-muted">{label}</div>
      <div className="num mt-1 mb-2 truncate text-[19px] font-semibold tracking-[-0.04em] sm:text-[24px]">{value}</div>
      <div className="flex flex-wrap items-center gap-1.5 text-[12px] text-muted">{children}</div>
    </Card>
  );
}

function DebtKpi({ model }: { model: NetWorthModel }) {
  const { t } = useTranslation();
  const ratio = debtRatio(model.last!);
  const ref = yearAgoEntry(model);
  const change = ratio - debtRatio(ref);
  return (
    <Kpi index={3} icon={Gauge} color="var(--warn)" label={t("dashboard.debtRatio")} value={`${fmtNumber(ratio * 100, 1)}%`}>
      <Progress value={ratio} height={6} className="mb-1.5 w-full" />
      {ref !== model.last && <><Delta value={change} invert mode="pp" /> {t("dashboard.yoy")}</>}
    </Kpi>
  );
}

function PaceKpi({ model, currency }: { model: NetWorthModel; currency: string }) {
  const { t } = useTranslation();
  const pace = monthlyPace(model);
  return (
    <Kpi
      index={4}
      icon={Rocket}
      color="var(--accent)"
      label={t("dashboard.pace")}
      value={
        <>
          {fmtSigned(pace, currency)}
          <span className="text-sm text-muted">{t("dashboard.perMonth")}</span>
        </>
      }
    >
      {t("dashboard.forecast")} <b className="num text-text">{fmtMoney(model.last!.net + pace * 12, currency)}</b>
    </Kpi>
  );
}

function AllocationCard({ model, currency }: { model: NetWorthModel; currency: string }) {
  const { t } = useTranslation();
  const [index, setIndex] = useState(model.entries.length - 1);
  const e = model.entries[Math.min(index, model.entries.length - 1)];
  const byValue = (type: "asset" | "liability") =>
    model.parts.filter((p) => p.type === type && (e.pv[p.id]?.base ?? 0) > 0).sort((a, b) => e.pv[b.id].base - e.pv[a.id].base);
  const assets = byValue("asset");
  const liabilities = byValue("liability");
  return (
    <Card index={7} className="col-span-12 flex flex-col xl:col-span-5">
      <CardHeader icon={PieChart} title={t("dashboard.allocationTitle")} subtitle={t("dashboard.allocationSub", { month: ymLong(e.ym) })} />
      {assets.length ? (
        <AllocationSection title={t("common.assets")} total={e.assets} parts={assets} entry={e} model={model} currency={currency} />
      ) : (
        <InlineEmpty icon={PieChart}>{t("dashboard.noAssets")}</InlineEmpty>
      )}
      {liabilities.length > 0 && (
        <AllocationSection title={t("common.liabilities")} total={e.liabilities} parts={liabilities} entry={e} model={model} currency={currency} className="mt-4 border-t border-dashed border-border pt-4" />
      )}
      <div className="flex-1" />
      {model.entries.length > 1 && (
        <div className="mt-3 flex items-center gap-3 border-t border-border pt-3">
          <History className="size-4 text-faint" />
          <input
            type="range"
            className="flex-1"
            min={0}
            max={model.entries.length - 1}
            value={model.entries.indexOf(e)}
            onChange={(ev) => setIndex(Number(ev.target.value))}
            aria-label={t("dashboard.allocationSlider")}
          />
          <span className="num w-[72px] text-right text-muted">{ymLabel(e.ym)}</span>
        </div>
      )}
    </Card>
  );
}

/** One side of the balance sheet: total, a stacked share bar and a full-width list (names are never squeezed by a chart). */
function AllocationSection({
  title,
  total,
  parts,
  entry,
  model,
  currency,
  className,
}: {
  title: string;
  total: number;
  parts: NetWorthModel["parts"];
  entry: NetWorthModel["entries"][number];
  model: NetWorthModel;
  currency: string;
  className?: string;
}) {
  const [hovered, setHovered] = useState<string | null>(null);
  const share = (id: string) => (total > 0 ? entry.pv[id].base / total : 0);
  const fmtShare = (v: number) => (v > 0 && v < 0.001 ? `<${fmtNumber(0.1, 1)}%` : `${fmtNumber(v * 100, 1)}%`);
  return (
    <div className={className}>
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-[12.5px] font-medium text-muted">{title}</span>
        <span className="num font-semibold">{fmtMoney(total, currency)}</span>
      </div>
      <div className="my-2.5 flex h-2.5 gap-0.5 overflow-hidden rounded-full" role="img" aria-label={title}>
        {parts.map((p) => (
          <i
            key={p.id}
            title={`${p.name} · ${fmtShare(share(p.id))}`}
            className="block h-full min-w-[3px] transition-[flex-grow,opacity] duration-300"
            style={{ flexGrow: entry.pv[p.id].base, background: model.partColor[p.id], opacity: hovered && hovered !== p.id ? 0.3 : 1 }}
          />
        ))}
      </div>
      <ul className="-mx-2 flex flex-col">
        {parts.map((p) => (
          <li
            key={p.id}
            className="grid grid-cols-[20px_minmax(0,1fr)_auto_54px] items-center gap-2.5 rounded-[10px] px-2 py-1.5 transition-colors hover:bg-panel-2"
            onMouseEnter={() => setHovered(p.id)}
            onMouseLeave={() => setHovered(null)}
          >
            <PartIconTile part={p} color={model.partColor[p.id]} currency={currency} />
            <span className="truncate" title={p.name}>
              {p.name}
            </span>
            <span className="num">{fmtMoney(entry.pv[p.id].base, currency)}</span>
            <span className="num text-right text-[12px] text-muted">{fmtShare(share(p.id))}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function GoalsCard({ model, currency }: { model: NetWorthModel; currency: string }) {
  const { t } = useTranslation();
  const now = useMemo(() => new Date(), []);
  const goals = model.goals
    .map((g) => ({ goal: g, info: goalInfo(model, g, now) }))
    .filter((g) => !g.info.overdue)
    .sort((a, b) => a.info.deadlineYm - b.info.deadlineYm);
  return (
    <Card index={8} className="col-span-12 xl:col-span-7">
      <CardHeader
        icon={Target}
        title={t("dashboard.goalsTitle")}
        subtitle={t("dashboard.goalsSub")}
        actions={
          <Button size="sm" variant="ghost" asChild>
            <Link to="/networth/goals">
              {t("common.all")}
              <ChevronRight />
            </Link>
          </Button>
        }
      />
      {goals.length ? (
        <div className="flex flex-col gap-2.5">
          {goals.slice(0, 3).map(({ goal, info }) => (
            <GoalCard key={goal.id} goal={goal} info={info} currency={currency} partColor={model.partColor} />
          ))}
        </div>
      ) : (
        <InlineEmpty icon={Target}>
          {t("dashboard.noGoals")}{" "}
          <Link to="/networth/goals" className="font-medium text-accent hover:underline">
            {t("dashboard.addGoal")}
          </Link>
        </InlineEmpty>
      )}
    </Card>
  );
}

function InsightsCard({ model, currency }: { model: NetWorthModel; currency: string }) {
  const { t } = useTranslation();
  const last = model.last!;
  const items: { icon: LucideIcon; color: string; node: ReactNode }[] = [];
  const ref = yearAgoEntry(model);
  const b = <b className="font-semibold text-text" />;

  if (ref !== last) {
    const change = last.net - ref.net;
    items.push({
      icon: change >= 0 ? TrendingUp : TrendingDown,
      color: change >= 0 ? "var(--pos)" : "var(--neg)",
      node: (
        <Trans
          i18nKey={change >= 0 ? "dashboard.insights.grew" : "dashboard.insights.fell"}
          count={last.ym - ref.ym}
          values={{ amount: fmtMoney(Math.abs(change), currency), pct: ref.net ? fmtPct(change / Math.abs(ref.net)) : "—" }}
          components={{ b }}
        />
      ),
    });
  }
  const record = model.entries.reduce((a, e) => (e.net > a.net ? e : a));
  items.push(
    record === last
      ? { icon: Trophy, color: "var(--warn)", node: <Trans i18nKey="dashboard.insights.record" components={{ b }} /> }
      : {
          icon: Mountain,
          color: "var(--warn)",
          node: <Trans i18nKey="dashboard.insights.belowRecord" values={{ amount: fmtMoney(record.net - last.net, currency), month: ymLabel(record.ym) }} components={{ b }} />,
        },
  );
  if (model.monthly.length > 1) {
    const best = model.monthly.reduce((a, m) => (m.diff > a.diff ? m : a));
    const worst = model.monthly.reduce((a, m) => (m.diff < a.diff ? m : a));
    items.push({
      icon: CalendarCheck,
      color: "var(--accent)",
      node: (
        <Trans
          i18nKey="dashboard.insights.bestWorst"
          values={{ best: ymLong(best.ym), bestValue: fmtSigned(best.diff, currency), worst: ymLong(worst.ym), worstValue: fmtSigned(worst.diff, currency) }}
          components={{ b }}
        />
      ),
    });
  }
  if (ref !== last) {
    const span = Math.max(1, last.ym - ref.ym);
    const paid = model.parts
      .filter((p) => p.type === "liability")
      .map((p) => ({ p, d: (last.pv[p.id]?.base ?? 0) - (ref.pv[p.id]?.base ?? 0) }))
      .sort((a, c) => a.d - c.d)[0];
    if (paid && paid.d < 0)
      items.push({
        icon: partIcon(paid.p, currency),
        color: model.partColor[paid.p.id],
        node: (
          <Trans
            i18nKey="dashboard.insights.liabilityDown"
            values={{ name: paid.p.name, amount: fmtMoney(-paid.d, currency), avg: fmtMoney(-paid.d / span, currency) }}
            components={{ b }}
          />
        ),
      });
  }
  for (const p of model.parts.filter((p) => p.currency !== currency && last.pv[p.id]?.value)) {
    const v = last.pv[p.id];
    items.push({
      icon: partIcon(p, currency),
      color: model.partColor[p.id],
      node: (
        <Trans
          i18nKey="dashboard.insights.fx"
          values={{ name: p.name, value: fmtMoney(v.value, p.currency), rate: fmtNumber(v.rate, 4), base: fmtMoney(v.base, currency) }}
          components={{ b }}
        />
      ),
    });
  }

  return (
    <Card index={9} className="col-span-12 xl:col-span-5">
      <CardHeader icon={Sparkles} title={t("dashboard.insightsTitle")} actions={<span className="text-[12px] text-faint">{t("dashboard.insightsSub")}</span>} />
      {items.slice(0, 5).map(({ icon, color, node }, i) => (
        <div key={i} className="flex gap-3 border-b border-dashed border-border py-3 last:border-0">
          <IconTile icon={icon} color={color} className="size-8" />
          <p className="m-0 leading-[1.45] text-muted">{node}</p>
        </div>
      ))}
    </Card>
  );
}

function YearsCard({ model, currency }: { model: NetWorthModel; currency: string }) {
  const { t } = useTranslation();
  const years = yearsSummary(model);
  return (
    <Card index={10} className="col-span-12 xl:col-span-5">
      <CardHeader icon={ChartColumn} title={t("dashboard.yearsTitle")} subtitle={t("dashboard.yearsSub")} />
      {years.length ? (
        <>
          <YearsChart model={model} currency={currency} />
          <table className="mt-1.5 w-full text-[13px]">
            <thead>
              <tr className="text-[12px] text-muted">
                <th className="py-2 text-left font-[550]">{t("common.year")}</th>
                <th className="py-2 text-right font-[550]">{t("common.change")}</th>
                <th className="py-2 text-right font-[550]">%</th>
                <th className="py-2 text-right font-[550]">{t("dashboard.avgMonth")}</th>
              </tr>
            </thead>
            <tbody>
              {[...years].reverse().map((y) => (
                <tr key={y.year} className="border-t border-border">
                  <td className="py-2.5">
                    {y.year}
                    {y.partial && <span className="text-faint" title={t("dashboard.partialYear")}> *</span>}
                  </td>
                  <td className={cn("num py-2.5 text-right", toneClass(y.value))}>{fmtSigned(y.value, currency)}</td>
                  <td className="num py-2.5 text-right text-muted">{fmtPct(y.pct)}</td>
                  <td className="num py-2.5 text-right">{fmtSigned(y.avg, currency)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      ) : (
        <InlineEmpty icon={ChartColumn}>{t("dashboard.needTwoEntries")}</InlineEmpty>
      )}
    </Card>
  );
}
