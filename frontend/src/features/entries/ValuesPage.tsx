import { CalendarPlus, Eye, EyeOff, Layers, MousePointerClick, Pencil, Plus, Trash2 } from "lucide-react";
import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { netWorthApi, queryKeys } from "@/api/endpoints";
import { useApiMutation, useNetWorth, useProfile } from "@/api/hooks";
import { useUi } from "@/components/layout/ui-context";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm";
import { Delta, toneClass } from "@/components/ui/delta";
import { EmptyState } from "@/components/ui/empty-state";
import { PartIconTile } from "@/components/ui/part-icon-tile";
import { CurrencyTag } from "@/components/ui/field";
import { MenuItem, RowMenu } from "@/components/ui/menu";
import { PageHeader } from "@/components/ui/page-header";
import { fmtMoney, fmtNumber, ymLabel, ymLong } from "@/lib/format";
import { useDocumentTitle } from "@/lib/useDocumentTitle";
import { cn } from "@/lib/utils";
import { PageError, PageLoading } from "@/features/common/PageState";

export default function ValuesPage() {
  const { t } = useTranslation();
  useDocumentTitle(t("nav.values"));
  const { data: model, isPending, isError, error, refetch } = useNetWorth();
  const { data: profile } = useProfile();
  const { openEntry } = useUi();
  const confirm = useConfirm();
  const [showHidden, setShowHidden] = useState(false);
  const remove = useApiMutation(netWorthApi.deleteEntry, { invalidate: [queryKeys.netWorth, queryKeys.profile], success: t("values.deleted") });
  const currency = profile?.currency ?? "PLN";

  if (isPending) return <PageLoading />;
  if (isError) return <PageError error={error} onRetry={refetch} />;

  const hiddenCount = model.parts.filter((p) => !p.isVisible).length;
  const visible = model.parts.filter((p) => showHidden || p.isVisible);
  const assetParts = visible.filter((p) => p.type === "asset");
  const liabilityParts = visible.filter((p) => p.type === "liability");
  const parts = [...assetParts, ...liabilityParts];
  /** First column of each group gets a divider. */
  const groupStart = new Set([assetParts[0]?.id, liabilityParts[0]?.id].filter(Boolean));
  const rows = [...model.entries].reverse();

  const header = (
    <PageHeader
      eyebrow={t("values.eyebrow")}
      title={t("values.title")}
      actions={
        <>
          {hiddenCount > 0 && (
            <Button onClick={() => setShowHidden(!showHidden)}>
              {showHidden ? <EyeOff /> : <Eye />}
              {showHidden ? t("values.hideHidden", { count: hiddenCount }) : t("values.showHidden", { count: hiddenCount })}
            </Button>
          )}
          {model.parts.length > 0 && (
            <Button variant="primary" onClick={() => openEntry()} data-cy="newEntry">
              <Plus />
              {t("values.newEntry")}
            </Button>
          )}
        </>
      }
    />
  );

  if (!model.parts.length)
    return (
      <>
        {header}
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

  if (!rows.length)
    return (
      <>
        {header}
        <EmptyState
          icon={CalendarPlus}
          title={t("values.empty.title")}
          actions={
            <Button variant="primary" onClick={() => openEntry()} data-cy="newEntry">
              {t("dashboard.emptyEntries.action")}
            </Button>
          }
        >
          <p>{t("values.empty.text")}</p>
          {hiddenCount > 0 && <p className="mt-2">{t("values.empty.hidden")}</p>}
        </EmptyState>
      </>
    );

  return (
    <>
      {header}
      <div className="card card-anim overflow-hidden p-0">
        <div className="max-h-[calc(100dvh-230px)] min-h-[300px] overflow-auto">
          <table className="w-full border-separate border-spacing-0 text-[13px]">
            <thead>
              <tr>
                <th rowSpan={2} className={cn(headCell, "left-0 z-[3] text-left align-bottom")}>
                  {t("values.month")}
                </th>
                {assetParts.length > 0 && (
                  <th colSpan={assetParts.length} className={cn(groupCell, divider)}>
                    <GroupLabel tone="pos">{t("common.assets")}</GroupLabel>
                  </th>
                )}
                {liabilityParts.length > 0 && (
                  <th colSpan={liabilityParts.length} className={cn(groupCell, divider)}>
                    <GroupLabel tone="neg">{t("common.liabilities")}</GroupLabel>
                  </th>
                )}
                <th colSpan={4} className={cn(groupCell, divider)}>
                  <GroupLabel tone="accent">{t("values.summary")}</GroupLabel>
                </th>
                <th rowSpan={2} className={cn(headCell, "w-10")} />
              </tr>
              <tr>
                {parts.map((p) => {
                  return (
                    <th key={p.id} className={cn(headCell, "top-9 text-right", groupStart.has(p.id) && divider)}>
                      <span className="inline-flex items-center gap-1.5">
                        <PartIconTile part={p} color={model.partColor[p.id]} currency={currency} />
                        {p.name}
                        {!p.isVisible && <EyeOff className="size-3 text-faint" />}
                        {p.currency !== currency && <CurrencyTag>{p.currency}</CurrencyTag>}
                      </span>
                    </th>
                  );
                })}
                {[t("common.assets"), t("common.liabilities"), t("common.net"), t("common.change")].map((h, i) => (
                  <th key={h} className={cn(headCell, "top-9 text-right", i === 0 && divider)}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((e) => {
                const prev = model.byYm.get(e.ym - 1);
                return (
                  <tr
                    key={e.id}
                    data-cy="entryRow"
                    className="group cursor-pointer"
                    onClick={() => openEntry(e.ym)}
                    tabIndex={0}
                    onKeyDown={(ev) => ev.key === "Enter" && openEntry(e.ym)}
                    aria-label={t("values.editMonth", { month: ymLong(e.ym) })}
                  >
                    <td className={cn(bodyCell, "sticky left-0 z-[1] bg-panel-solid font-semibold")}>{ymLabel(e.ym)}</td>
                    {parts.map((p) => {
                      const v = e.pv[p.id];
                      const d = prev ? v.value - (prev.pv[p.id]?.value ?? 0) : 0;
                      return (
                        <td key={p.id} className={cn(bodyCell, "num text-right", groupStart.has(p.id) && divider)}>
                          {v.value ? fmtNumber(v.value, 2) : <span className="text-faint">—</span>}
                          {p.currency !== currency && v.value ? (
                            <SubLine className="text-faint">{fmtMoney(v.base, currency)}</SubLine>
                          ) : (
                            <ChangeLine value={prev ? d : 0} invert={p.type === "liability"} />
                          )}
                        </td>
                      );
                    })}
                    <td className={cn(bodyCell, "num text-right", divider)}>
                      {fmtMoney(e.assets, currency)}
                      <ChangeLine value={prev ? e.assets - prev.assets : 0} />
                    </td>
                    <td className={cn(bodyCell, "num text-right")}>
                      {fmtMoney(e.liabilities, currency)}
                      <ChangeLine value={prev ? e.liabilities - prev.liabilities : 0} invert />
                    </td>
                    <td className={cn(bodyCell, "num text-right font-semibold")}>
                      {fmtMoney(e.net, currency)}
                      <SubLine />
                    </td>
                    <td className={cn(bodyCell, "text-right")}>{prev ? <Delta value={e.net - prev.net} currency={currency} /> : <span className="text-faint">—</span>}</td>
                    <td className={cn(bodyCell, "px-2")}>
                      <RowMenu>
                        <MenuItem onSelect={() => openEntry(e.ym)} data-cy="edit">
                          <Pencil />
                          {t("common.edit")}
                        </MenuItem>
                        <MenuItem
                          danger
                          data-cy="delete"
                          onSelect={async () => {
                            if (await confirm({ title: t("values.deleteTitle", { month: ymLong(e.ym) }) })) remove.mutate(e.id);
                          }}
                        >
                          <Trash2 />
                          {t("common.delete")}
                        </MenuItem>
                      </RowMenu>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
      <p className="mt-3 flex items-center gap-2 text-[12.5px] text-faint">
        <MousePointerClick className="size-4" />
        {t("values.hint")}
      </p>
    </>
  );
}

const headCell = "sticky top-0 z-[2] border-b border-border bg-panel-solid px-4 py-3 text-[12px] font-[550] whitespace-nowrap text-muted";
const groupCell = "sticky top-0 z-[2] h-9 border-b border-border bg-panel-solid px-4 text-left whitespace-nowrap";
const bodyCell = "border-b border-border px-4 py-2.5 whitespace-nowrap group-hover:bg-panel-2";
const divider = "border-l border-l-border";

function GroupLabel({ tone, children }: { tone: "pos" | "neg" | "accent"; children: ReactNode }) {
  const color = { pos: "var(--pos)", neg: "var(--neg)", accent: "var(--accent)" }[tone];
  return (
    <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.06em] uppercase" style={{ color }}>
      <span className="size-1.5 rounded-full" style={{ background: color }} />
      {children}
    </span>
  );
}

/** Second line of a value cell. Always rendered (empty if needed) so every row has the same height. */
function SubLine({ className, children }: { className?: string; children?: ReactNode }) {
  return <span className={cn("block h-4 text-[11px] leading-4", className)}>{children}</span>;
}

function ChangeLine({ value, invert }: { value: number; invert?: boolean }) {
  if (Math.abs(value) <= 0.005) return <SubLine />;
  return (
    <SubLine className={toneClass(value, invert)}>
      {value > 0 ? "+" : "−"}
      {fmtNumber(Math.abs(value))}
    </SubLine>
  );
}
