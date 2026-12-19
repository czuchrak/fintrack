import { Bell, ChevronRight, Coins, ScrollText, Tags, Users } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { IconTile } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { useDocumentTitle } from "@/lib/useDocumentTitle";

const LINKS = [
  { to: "/admin/logs", key: "logs", icon: ScrollText, color: "var(--neg)" },
  { to: "/admin/notifications", key: "notifications", icon: Bell, color: "var(--accent)" },
  { to: "/admin/users", key: "users", icon: Users, color: "var(--pos)" },
  { to: "/admin/propertyCategories", key: "categories", icon: Tags, color: "var(--warn)" },
  { to: "/admin/exchangeRates", key: "rates", icon: Coins, color: "var(--info)" },
];

export default function AdminPage() {
  const { t } = useTranslation();
  useDocumentTitle(t("admin.title"));
  return (
    <>
      <PageHeader eyebrow={t("admin.eyebrow")} title={t("admin.title")} />
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {LINKS.map(({ to, key, icon, color }, i) => (
          <Link key={to} to={to} className="card card-anim group flex items-center gap-4 transition hover:-translate-y-0.5 hover:border-border-strong" style={{ ["--i" as string]: i }}>
            <IconTile icon={icon} color={color} className="size-11" />
            <div className="min-w-0 flex-1">
              <div className="text-[16px] font-semibold">{t(`admin.${key}.title`)}</div>
              <div className="mt-0.5 text-[12.5px] text-muted">{t(`admin.${key}.description`)}</div>
            </div>
            <ChevronRight className="size-4 text-faint transition group-hover:translate-x-0.5 group-hover:text-text" />
          </Link>
        ))}
      </section>
    </>
  );
}
