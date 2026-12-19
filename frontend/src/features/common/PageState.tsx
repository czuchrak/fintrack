import { RefreshCw, TriangleAlert } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/spinner";
import { errorMessage } from "@/lib/errors";

export function PageLoading() {
  return (
    <div aria-busy="true">
      <Skeleton className="mb-3 h-4 w-40" />
      <Skeleton className="mb-7 h-9 w-72" />
      <div className="grid grid-cols-12 gap-4">
        <Skeleton className="col-span-12 h-64 md:col-span-7" />
        <Skeleton className="col-span-12 h-64 md:col-span-5" />
        <Skeleton className="col-span-12 h-80" />
      </div>
    </div>
  );
}

export function PageError({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const { t } = useTranslation();
  return (
    <EmptyState
      icon={TriangleAlert}
      title={t("errors.loadTitle")}
      actions={
        <Button variant="primary" onClick={onRetry}>
          <RefreshCw />
          {t("common.retry")}
        </Button>
      }
    >
      {errorMessage(error)}
    </EmptyState>
  );
}
