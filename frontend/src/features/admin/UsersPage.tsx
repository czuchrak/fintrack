import { Check, Minus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useAdminUsers } from "@/api/hooks";
import type { AdminUser } from "@/api/types";
import { DataTable } from "@/components/ui/data-table";
import { fmtDateTime } from "@/lib/format";
import { PageError, PageLoading } from "@/features/common/PageState";
import { AdminPageHeader } from "./AdminLayout";

const Flag = ({ on }: { on: boolean }) => (on ? <Check className="size-4 text-pos" /> : <Minus className="size-4 text-faint" />);

export default function UsersPage() {
  const { t } = useTranslation();
  const { data, isPending, isError, error, refetch } = useAdminUsers();
  return (
    <>
      <AdminPageHeader title={t("admin.users.title")} actions={data && <span className="num text-muted">{t("admin.users.count", { count: data.length })}</span>} />
      {isPending ? (
        <PageLoading />
      ) : isError ? (
        <PageError error={error} onRetry={refetch} />
      ) : (
        <DataTable<AdminUser>
          rows={data}
          rowKey={(r) => r.id}
          initialSort={{ key: "lastActivity", desc: true }}
          columns={[
            { key: "id", header: "Id", cell: (r) => <span className="font-mono text-[12px] text-muted">{r.id.slice(0, 10)}</span> },
            { key: "name", header: t("admin.users.name"), cell: (r) => r.name, sortValue: (r) => r.name },
            { key: "creationDate", header: t("admin.users.created"), cell: (r) => <span className="whitespace-nowrap">{fmtDateTime(r.creationDate)}</span>, sortValue: (r) => r.creationDate },
            { key: "lastActivity", header: t("admin.users.lastActivity"), cell: (r) => <span className="whitespace-nowrap">{fmtDateTime(r.lastActivity)}</span>, sortValue: (r) => r.lastActivity },
            { key: "newMonth", header: t("admin.users.newMonthEmail"), cell: (r) => <Flag on={r.newMonthEmailEnabled} />, sortValue: (r) => r.newMonthEmailEnabled },
            { key: "news", header: t("admin.users.newsEmail"), cell: (r) => <Flag on={r.newsEmailEnabled} />, sortValue: (r) => r.newsEmailEnabled },
            { key: "parts", header: t("admin.users.parts"), cell: (r) => <span className="num">{r.partsCount}</span>, sortValue: (r) => r.partsCount, className: "text-right" },
            { key: "entries", header: t("admin.users.entries"), cell: (r) => <span className="num">{r.entriesCount}</span>, sortValue: (r) => r.entriesCount, className: "text-right" },
            { key: "goals", header: t("admin.users.goals"), cell: (r) => <span className="num">{r.goalsCount}</span>, sortValue: (r) => r.goalsCount, className: "text-right" },
            { key: "properties", header: t("admin.users.properties"), cell: (r) => <span className="num">{r.propertiesCount}</span>, sortValue: (r) => r.propertiesCount, className: "text-right" },
          ]}
        />
      )}
    </>
  );
}
