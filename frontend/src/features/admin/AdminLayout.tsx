import { ArrowLeft } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { useDocumentTitle } from "@/lib/useDocumentTitle";

export function AdminPageHeader({ title, actions }: { title: string; actions?: ReactNode }) {
  const { t } = useTranslation();
  useDocumentTitle(title);
  return (
    <PageHeader
      eyebrow={
        <Link to="/admin" className="flex items-center gap-1.5 hover:text-text">
          <ArrowLeft />
          {t("admin.title")}
        </Link>
      }
      title={title}
      actions={actions}
    />
  );
}

export const AdminBack = () => (
  <Button asChild variant="ghost" size="sm">
    <Link to="/admin">
      <ArrowLeft />
    </Link>
  </Button>
);
