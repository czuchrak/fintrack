import { Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { adminApi, queryKeys } from "@/api/endpoints";
import { useAdminLogs, useApiMutation } from "@/api/hooks";
import type { LogItem } from "@/api/types";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm";
import { DataTable } from "@/components/ui/data-table";
import { fmtDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { PageError, PageLoading } from "@/features/common/PageState";
import { AdminPageHeader } from "./AdminLayout";

export default function LogsPage() {
  const { t } = useTranslation();
  const confirm = useConfirm();
  const { data, isPending, isError, error, refetch } = useAdminLogs();
  const clear = useApiMutation(adminApi.deleteLogs, { invalidate: [queryKeys.admin.logs], success: t("admin.logs.cleared") });

  return (
    <>
      <AdminPageHeader
        title={t("admin.logs.title")}
        actions={
          <Button variant="danger" data-cy="clearLogs" loading={clear.isPending} disabled={!data?.length} onClick={async () => (await confirm({ title: t("admin.logs.clearTitle") })) && clear.mutate(undefined)}>
            <Trash2 />
            {t("admin.logs.clear")}
          </Button>
        }
      />
      {isPending ? (
        <PageLoading />
      ) : isError ? (
        <PageError error={error} onRetry={refetch} />
      ) : (
        <DataTable<LogItem>
          rows={data}
          rowKey={(r) => r.id}
          initialSort={{ key: "id", desc: true }}
          columns={[
            { key: "id", header: "Id", cell: (r) => <span className="num text-muted">{r.id}</span>, sortValue: (r) => r.id },
            {
              key: "level",
              header: t("admin.logs.level"),
              cell: (r) => <span className={cn("rounded-md px-1.5 py-0.5 text-[11.5px] font-semibold", /error|fatal/i.test(r.level) ? "bg-[color-mix(in_srgb,var(--neg)_14%,transparent)] text-neg" : /warn/i.test(r.level) ? "bg-[color-mix(in_srgb,var(--warn)_15%,transparent)] text-warn" : "bg-panel-2 text-muted")}>{r.level}</span>,
              sortValue: (r) => r.level,
            },
            { key: "timestamp", header: t("admin.logs.timestamp"), cell: (r) => <span className="whitespace-nowrap">{fmtDateTime(r.timestamp)}</span>, sortValue: (r) => r.timestamp },
            { key: "message", header: t("admin.logs.message"), cell: (r) => <span className="line-clamp-3 break-words">{r.message?.slice(0, 500)}</span>, className: "min-w-[280px]" },
            { key: "exception", header: t("admin.logs.exception"), cell: (r) => <span className="line-clamp-3 font-mono text-[11.5px] break-all text-muted">{r.exception?.slice(0, 500)}</span>, className: "min-w-[240px]" },
          ]}
        />
      )}
    </>
  );
}
