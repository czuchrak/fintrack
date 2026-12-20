import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/utils";
import { Button } from "./button";

export interface Column<T> {
  key: string;
  header: ReactNode;
  cell: (row: T) => ReactNode;
  sortValue?: (row: T) => string | number | boolean | null | undefined;
  className?: string;
}

export function DataTable<T>({
  rows,
  columns,
  rowKey,
  initialSort,
  pageSize = 25,
  empty,
}: {
  rows: T[];
  columns: Column<T>[];
  rowKey: (row: T) => string | number;
  initialSort?: { key: string; desc?: boolean };
  pageSize?: number;
  empty?: ReactNode;
}) {
  const { t } = useTranslation();
  const [sort, setSort] = useState(initialSort);
  const [page, setPage] = useState(0);

  const sorted = useMemo(() => {
    const col = columns.find((c) => c.key === sort?.key);
    if (!col?.sortValue) return rows;
    const get = col.sortValue;
    return [...rows].sort((a, b) => {
      const va = get(a) ?? "";
      const vb = get(b) ?? "";
      const r = va < vb ? -1 : va > vb ? 1 : 0;
      return sort?.desc ? -r : r;
    });
  }, [rows, columns, sort]);

  const pages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const current = Math.min(page, pages - 1);
  const visible = sorted.slice(current * pageSize, current * pageSize + pageSize);

  return (
    <div className="card card-anim overflow-hidden p-0">
      <div className="overflow-x-auto">
        <table className="w-full border-separate border-spacing-0 text-[13px]">
          <thead>
            <tr>
              {columns.map((c) => (
                <th key={c.key} className={cn("sticky top-0 border-b border-border bg-panel-solid px-4 py-3 text-left text-[12px] font-[550] whitespace-nowrap text-muted", c.className)}>
                  {c.sortValue ? (
                    <button
                      type="button"
                      className="inline-flex items-center gap-1 hover:text-text"
                      onClick={() => setSort({ key: c.key, desc: sort?.key === c.key ? !sort.desc : false })}
                    >
                      {c.header}
                      {sort?.key === c.key && (sort.desc ? <ArrowDown className="size-3" /> : <ArrowUp className="size-3" />)}
                    </button>
                  ) : (
                    c.header
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visible.map((row) => (
              <tr key={rowKey(row)} data-cy="tableRow" className="transition-colors hover:bg-panel-2">
                {columns.map((c) => (
                  <td key={c.key} className={cn("border-b border-border px-4 py-2.5 align-top", c.className)}>
                    {c.cell(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length === 0 && <div className="py-12 text-center text-muted">{empty ?? t("common.noData")}</div>}
      </div>
      {pages > 1 && (
        <div className="flex items-center justify-between gap-3 border-t border-border px-4 py-2.5 text-[12.5px] text-muted">
          <span className="num">{t("common.pageOf", { page: current + 1, pages, total: rows.length })}</span>
          <div className="flex gap-1">
            <Button size="iconSm" variant="ghost" disabled={current === 0} onClick={() => setPage(current - 1)} aria-label={t("common.previous")}>
              <ChevronLeft />
            </Button>
            <Button size="iconSm" variant="ghost" disabled={current >= pages - 1} onClick={() => setPage(current + 1)} aria-label={t("common.next")}>
              <ChevronRight />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
