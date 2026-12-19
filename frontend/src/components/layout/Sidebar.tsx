import { Building2, ChevronsUpDown, House } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link, NavLink } from "react-router";
import { useNetWorth, useProfile } from "@/api/hooks";
import { useAuth } from "@/auth/AuthProvider";
import { Logo } from "@/components/ui/logo";
import { env } from "@/config/env";
import { currentLang, LANGUAGES } from "@/i18n";
import { cn } from "@/lib/utils";
import { ADMIN_NAV, MAIN_NAV, OTHER_NAV, PROPERTIES_NAV, type NavItem } from "./nav";

const linkClass = ({ isActive }: { isActive: boolean }) =>
  cn(
    "group relative flex items-center gap-[11px] rounded-[11px] px-3 py-[9px] font-medium text-muted transition-colors hover:bg-panel-2 hover:text-text [&>svg]:size-[18px] [&>svg]:shrink-0",
    isActive && "bg-[color-mix(in_srgb,var(--accent)_13%,transparent)] text-text [&>svg]:text-accent",
  );

function Item({ item, extra }: { item: NavItem; extra?: React.ReactNode }) {
  const { t } = useTranslation();
  const Icon = item.icon;
  return (
    <NavLink to={item.to} className={linkClass}>
      <Icon />
      <span className="truncate">{t(item.labelKey)}</span>
      {extra}
    </NavLink>
  );
}

export function Sidebar() {
  const { t } = useTranslation();
  const { data: profile } = useProfile();
  const { data: model } = useNetWorth();
  const { email } = useAuth();
  const properties = [...(profile?.properties ?? [])].filter((p) => p.isActive).sort((a, b) => a.name.localeCompare(b.name));

  return (
    <aside className="sticky top-0 hidden h-screen flex-col gap-0.5 overflow-y-auto border-r border-border bg-[color-mix(in_srgb,var(--panel-solid)_55%,transparent)] px-3.5 py-[18px] backdrop-blur-xl lg:flex">
      <Link to="/networth/dashboard" className="mb-3 flex items-center px-2.5 pt-1.5 pb-2">
        <Logo />
      </Link>

      <div className="nav-label">{t("nav.sectionWealth")}</div>
      <nav className="flex flex-col gap-0.5">
        {MAIN_NAV.map((item) => (
          <Item
            key={item.to}
            item={item}
            extra={
              item.to === "/networth/goals" && model?.goals.length ? (
                <span className="num ml-auto rounded-full bg-panel-2 px-[7px] text-[11px] text-muted">{model.goals.length}</span>
              ) : undefined
            }
          />
        ))}
      </nav>

      <div className="nav-label">{t("nav.sectionProperties")}</div>
      <nav className="flex flex-col gap-0.5">
        {properties.map((p, i) => (
          <NavLink key={p.id} to={`/property/${p.id}`} className={linkClass}>
            {i === 0 ? <House /> : <Building2 />}
            <span className="truncate">{p.name}</span>
            <span className="ml-auto size-2 shrink-0 rounded-full bg-pos" />
          </NavLink>
        ))}
        <Item item={PROPERTIES_NAV} />
      </nav>

      <div className="nav-label">{t("nav.sectionOther")}</div>
      <nav className="flex flex-col gap-0.5">
        {OTHER_NAV.filter((i) => !(env.demo && i.to === "/contact")).map((item) => (
          <Item key={item.to} item={item} />
        ))}
        {profile?.isAdmin && !env.demo && <Item item={ADMIN_NAV} />}
      </nav>

      <Link
        to="/settings"
        className="mt-auto flex items-center gap-2.5 rounded-[13px] border border-border bg-panel p-2.5 transition hover:border-border-strong"
      >
        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-[linear-gradient(135deg,var(--accent),var(--pos))] text-[13px] font-semibold text-white uppercase">
          {(email || "?").charAt(0)}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13px] font-semibold">{env.demo ? t("demo.label") : email}</span>
          <span className="block text-[12px] text-faint">
            {profile?.currency ?? "PLN"} · {LANGUAGES[currentLang()].label}
          </span>
        </span>
        <ChevronsUpDown className="size-4 text-muted" />
      </Link>
    </aside>
  );
}
