import { useQueries } from "@tanstack/react-query";
import { Building2, House, Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { propertyApi, queryKeys } from "@/api/endpoints";
import { useApiMutation, usePropertyList, useProfile } from "@/api/hooks";
import type { PropertySummary } from "@/api/types";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useConfirm } from "@/components/ui/confirm";
import { EmptyState } from "@/components/ui/empty-state";
import { MenuItem, RowMenu } from "@/components/ui/menu";
import { PageHeader } from "@/components/ui/page-header";
import { Skeleton } from "@/components/ui/spinner";
import { propertyStats } from "@/domain/property";
import { fmtMoney, fmtNumber } from "@/lib/format";
import { useDocumentTitle } from "@/lib/useDocumentTitle";
import { cn } from "@/lib/utils";
import { PageError, PageLoading } from "@/features/common/PageState";
import { PropertySheet } from "./PropertySheet";

export default function PropertiesPage() {
  const { t } = useTranslation();
  useDocumentTitle(t("properties.title"));
  const navigate = useNavigate();
  const confirm = useConfirm();
  const { data: list, isPending, isError, error, refetch } = usePropertyList();
  const { data: profile } = useProfile();
  const currency = profile?.currency ?? "PLN";
  const [sheet, setSheet] = useState<{ open: boolean; property?: PropertySummary; key: number }>({ open: false, key: 0 });
  const open = (property?: PropertySummary) => setSheet((s) => ({ open: true, property, key: s.key + 1 }));
  const remove = useApiMutation(propertyApi.delete, { invalidate: [queryKeys.properties, queryKeys.profile], success: t("properties.deleted") });
  const sorted = [...(list ?? [])].sort((a, b) => Number(b.isActive) - Number(a.isActive) || a.name.localeCompare(b.name));
  const details = useQueries({
    queries: sorted.map((p) => ({ queryKey: queryKeys.property(p.id), queryFn: () => propertyApi.details(p.id), staleTime: 5 * 60_000 })),
  });

  if (isPending) return <PageLoading />;
  if (isError) return <PageError error={error} onRetry={refetch} />;

  return (
    <>
      <PageHeader
        eyebrow={t("properties.eyebrow")}
        title={t("properties.title")}
        actions={
          sorted.length > 0 && (
            <Button variant="primary" onClick={() => open()} data-cy="addProperty">
              <Plus />
              {t("properties.add")}
            </Button>
          )
        }
      />
      {sorted.length === 0 ? (
        <EmptyState
          icon={House}
          title={t("properties.empty.title")}
          actions={
            <Button variant="primary" onClick={() => open()} data-cy="addProperty">
              <Plus />
              {t("properties.empty.action")}
            </Button>
          }
        >
          <p>{t("properties.empty.text1")}</p>
          <p className="mt-2">{t("properties.empty.text2")}</p>
        </EmptyState>
      ) : (
        <section className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {sorted.map((p, i) => {
            const d = details[i]?.data;
            const stats = d ? propertyStats(d) : null;
            return (
              <Card
                key={p.id}
                index={i}
                data-cy="propertyCard"
                className={cn("cursor-pointer transition hover:-translate-y-0.5 hover:border-border-strong", !p.isActive && "opacity-70")}
                onClick={() => navigate(`/property/${p.id}`)}
                role="link"
                tabIndex={0}
                onKeyDown={(e) => e.key === "Enter" && navigate(`/property/${p.id}`)}
              >
                <div className="mb-4 flex items-start justify-between gap-3">
                  <h2 className="flex min-w-0 items-center gap-2 text-[15px] font-semibold">
                    {i === 0 ? <House className="size-4 shrink-0 text-muted" /> : <Building2 className="size-4 shrink-0 text-muted" />}
                    <span className="truncate">{p.name}</span>
                  </h2>
                  <div className="flex items-center gap-1">
                    <span
                      className={cn(
                        "rounded-full px-2.5 py-[3px] text-[11.5px] font-semibold",
                        p.isActive ? "bg-[color-mix(in_srgb,var(--pos)_13%,transparent)] text-pos" : "bg-panel-2 text-muted",
                      )}
                    >
                      {p.isActive ? t("properties.statusActive") : t("properties.statusInactive")}
                    </span>
                    <RowMenu>
                      <MenuItem onSelect={() => open(p)} data-cy="edit">
                        <Pencil />
                        {t("common.edit")}
                      </MenuItem>
                      <MenuItem
                        danger
                        data-cy="delete"
                        onSelect={async () => {
                          if (await confirm({ title: t("properties.deleteTitle", { name: p.name }), description: t("properties.deleteText") })) remove.mutate(p.id);
                        }}
                      >
                        <Trash2 />
                        {t("common.delete")}
                      </MenuItem>
                    </RowMenu>
                  </div>
                </div>
                {stats ? (
                  <div className="grid grid-cols-3 gap-2.5">
                    <Stat label={t("properties.income")} value={fmtMoney(stats.incomeSum, currency)} className="text-pos" />
                    <Stat label={t("properties.costs")} value={fmtMoney(stats.costSum, currency)} className="text-neg" />
                    <Stat label={t("properties.transactions")} value={fmtNumber(stats.tx.length)} />
                  </div>
                ) : (
                  <Skeleton className="h-11" />
                )}
              </Card>
            );
          })}
        </section>
      )}
      {sheet.key > 0 && <PropertySheet key={sheet.key} open={sheet.open} property={sheet.property} onOpenChange={(o) => setSheet((s) => ({ ...s, open: o }))} />}
    </>
  );
}

function Stat({ label, value, className }: { label: string; value: string; className?: string }) {
  return (
    <div className="min-w-0">
      <div className="text-[12px] text-muted">{label}</div>
      <div className={cn("num mt-1 truncate text-[16px] font-semibold", className)}>{value}</div>
    </div>
  );
}
