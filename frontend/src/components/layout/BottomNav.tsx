import { Building2, Ellipsis, Languages, LogOut, Moon, Sun } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { NavLink, useNavigate } from "react-router";
import { useProfile } from "@/api/hooks";
import { useAuth } from "@/auth/AuthProvider";
import { Sheet } from "@/components/ui/sheet";
import { env } from "@/config/env";
import { currentLang, setLanguage } from "@/i18n";
import { useTheme } from "@/lib/theme";
import { cn } from "@/lib/utils";
import { ADMIN_NAV, MAIN_NAV, OTHER_NAV, PROPERTIES_NAV } from "./nav";

export function BottomNav() {
  const { t } = useTranslation();
  const [more, setMore] = useState(false);
  const { data: profile } = useProfile();
  const { logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const properties = (profile?.properties ?? []).filter((p) => p.isActive);
  const go = (to: string) => {
    setMore(false);
    navigate(to);
  };
  const extra = [
    ...properties.map((p) => ({ to: `/property/${p.id}`, label: p.name, icon: Building2 })),
    { ...PROPERTIES_NAV, label: t(PROPERTIES_NAV.labelKey) },
    ...OTHER_NAV.filter((i) => !(env.demo && i.to === "/contact")).map((i) => ({ ...i, label: t(i.labelKey) })),
    ...(profile?.isAdmin && !env.demo ? [{ ...ADMIN_NAV, label: t(ADMIN_NAV.labelKey) }] : []),
  ];

  return (
    <>
      <nav className="fixed inset-x-3 bottom-3 z-40 flex justify-around rounded-[20px] border border-border-strong bg-[color-mix(in_srgb,var(--panel-solid)_85%,transparent)] p-1.5 shadow-[var(--shadow)] backdrop-blur-xl lg:hidden">
        {MAIN_NAV.map(({ to, labelKey, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              cn("flex min-w-0 flex-1 flex-col items-center gap-0.5 rounded-xl px-1 py-1.5 text-[10.5px] text-muted", isActive && "text-accent")
            }
          >
            <Icon className="size-5" />
            <span className="truncate">{t(labelKey)}</span>
          </NavLink>
        ))}
        <button type="button" onClick={() => setMore(true)} className="flex min-w-0 flex-1 flex-col items-center gap-0.5 rounded-xl px-1 py-1.5 text-[10.5px] text-muted">
          <Ellipsis className="size-5" />
          <span>{t("nav.more")}</span>
        </button>
      </nav>
      <Sheet open={more} onOpenChange={setMore} title={t("nav.more")}>
        <div className="flex flex-col gap-1">
          {extra.map(({ to, label, icon: Icon }) => (
            <button key={to} type="button" onClick={() => go(to)} className="flex items-center gap-3 rounded-xl px-3 py-3 text-left font-medium hover:bg-panel-2">
              <Icon className="size-5 text-muted" />
              {label}
            </button>
          ))}
          <div className="my-2 h-px bg-border" />
          <button type="button" onClick={toggleTheme} className="flex items-center gap-3 rounded-xl px-3 py-3 text-left font-medium hover:bg-panel-2">
            {theme === "dark" ? <Sun className="size-5 text-muted" /> : <Moon className="size-5 text-muted" />}
            {theme === "dark" ? t("settings.light") : t("settings.dark")}
          </button>
          <button
            type="button"
            onClick={() => {
              setMore(false);
              void setLanguage(currentLang() === "pl" ? "en" : "pl");
            }}
            className="flex items-center gap-3 rounded-xl px-3 py-3 text-left font-medium hover:bg-panel-2"
          >
            <Languages className="size-5 text-muted" />
            {t("settings.switchLanguage")}
          </button>
          {!env.demo && (
            <button
              type="button"
              onClick={async () => {
                setMore(false);
                await logout();
                navigate("/login");
              }}
              className="flex items-center gap-3 rounded-xl px-3 py-3 text-left font-medium text-neg hover:bg-panel-2"
            >
              <LogOut className="size-5" />
              {t("nav.logout")}
            </button>
          )}
        </div>
      </Sheet>
    </>
  );
}
