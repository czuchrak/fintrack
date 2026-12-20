import { RefreshCw } from "lucide-react";
import { useTranslation } from "react-i18next";
import { adminApi, queryKeys } from "@/api/endpoints";
import { useAdminRates, useApiMutation } from "@/api/hooks";
import type { ExchangeRate } from "@/api/types";
import { Button } from "@/components/ui/button";
import { DataTable } from "@/components/ui/data-table";
import { CurrencyTag } from "@/components/ui/field";
import { fmtNumber } from "@/lib/format";
import { PageError, PageLoading } from "@/features/common/PageState";
import { AdminPageHeader } from "./AdminLayout";

export default function RatesPage() {
  const { t } = useTranslation();
  const { data, isPending, isError, error, refetch } = useAdminRates();
  const fill = useApiMutation(adminApi.fillRates, { invalidate: [queryKeys.admin.rates], success: t("admin.rates.refreshed") });
  return (
    <>
      <AdminPageHeader
        title={t("admin.rates.title")}
        actions={
          <Button variant="primary" onClick={() => fill.mutate(undefined)} loading={fill.isPending} data-cy="refreshRates">
            <RefreshCw />
            {t("admin.rates.refresh")}
          </Button>
        }
      />
      {isPending ? (
        <PageLoading />
      ) : isError ? (
        <PageError error={error} onRetry={refetch} />
      ) : (
        <DataTable<ExchangeRate>
          rows={data}
          rowKey={(r) => `${r.date}-${r.currency}`}
          initialSort={{ key: "date", desc: true }}
          pageSize={50}
          columns={[
            { key: "date", header: t("admin.rates.date"), cell: (r) => r.date.slice(0, 10), sortValue: (r) => r.date },
            { key: "currency", header: t("admin.rates.currency"), cell: (r) => <CurrencyTag>{r.currency}</CurrencyTag>, sortValue: (r) => r.currency },
            { key: "rate", header: t("admin.rates.rate"), cell: (r) => <span className="num">{fmtNumber(r.rate, 4)}</span>, sortValue: (r) => r.rate, className: "text-right" },
          ]}
        />
      )}
    </>
  );
}
