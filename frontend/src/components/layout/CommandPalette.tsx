import { Command } from "cmdk";
import { Building2, Languages, LogOut, Plus, Search, SunMoon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { useNetWorth, useProfile } from "@/api/hooks";
import { useAuth } from "@/auth/AuthProvider";
import { partIcon } from "@/components/ui/dynamic-icon";
import { env } from "@/config/env";
import { currentLang, setLanguage } from "@/i18n";
import { fmtMoney } from "@/lib/format";
import { useTheme } from "@/lib/theme";
import { ADMIN_NAV, MAIN_NAV, OTHER_NAV, PROPERTIES_NAV } from "./nav";
import { useUi } from "./ui-context";

const itemClass =
  "flex cursor-pointer items-center gap-3 rounded-[10px] px-3 py-2.5 text-[13.5px] text-muted data-[selected=true]:bg-panel-2 data-[selected=true]:text-text [&>svg]:size-4 [&>svg]:shrink-0";
const groupClass =
  "[&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:pt-3 [&_[cmdk-group-heading]]:pb-1.5 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:tracking-[0.08em] [&_[cmdk-group-heading]]:text-faint [&_[cmdk-group-heading]]:uppercase";

export function CommandPalette() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { paletteOpen, setPaletteOpen, openEntry } = useUi();
  const { toggleTheme } = useTheme();
  const { logout } = useAuth();
  const { data: profile } = useProfile();
  const { data: model } = useNetWorth();

  const run = (fn: () => void) => {
    setPaletteOpen(false);
    fn();
  };
  const pages = [
    ...MAIN_NAV,
    PROPERTIES_NAV,
    ...OTHER_NAV.filter((i) => !(env.demo && i.to === "/contact")),
    ...(profile?.isAdmin && !env.demo ? [ADMIN_NAV] : []),
  ];

  return (
    <Command.Dialog
      open={paletteOpen}
      onOpenChange={setPaletteOpen}
      label={t("palette.open")}
      overlayClassName="fixed inset-0 z-50 bg-[var(--overlay)] backdrop-blur-[6px] animate-fade"
      contentClassName="fixed top-[12vh] left-1/2 z-50 w-[min(620px,calc(100vw-24px))] -translate-x-1/2 overflow-hidden rounded-[18px] border border-border-strong bg-panel-solid shadow-[0_40px_80px_-20px_rgba(0,0,0,0.6)] animate-[pop_0.2s_var(--ease-out-soft)]"
    >
      <div className="flex items-center gap-2.5 border-b border-border px-4 py-3.5 text-muted">
        <Search className="size-4" />
        <Command.Input placeholder={t("palette.placeholder")} className="flex-1 border-0 bg-transparent text-[15px] text-text outline-none placeholder:text-faint" />
        <kbd className="rounded-md border border-border-strong bg-panel-2 px-1.5 py-0.5 font-mono text-[11px]">esc</kbd>
      </div>
      <Command.List className="max-h-[min(420px,60vh)] overflow-y-auto p-2">
        <Command.Empty className="py-8 text-center text-muted">{t("palette.empty")}</Command.Empty>
        <Command.Group heading={t("palette.goTo")} className={groupClass}>
          {pages.map(({ to, labelKey, icon: Icon }) => (
            <Command.Item key={to} value={`go ${t(labelKey)}`} onSelect={() => run(() => navigate(to))} className={itemClass}>
              <Icon />
              {t(labelKey)}
            </Command.Item>
          ))}
          {(profile?.properties ?? []).map((p) => (
            <Command.Item key={p.id} value={`property ${p.name}`} onSelect={() => run(() => navigate(`/property/${p.id}`))} className={itemClass}>
              <Building2 />
              {p.name}
            </Command.Item>
          ))}
        </Command.Group>
        <Command.Group heading={t("palette.actions")} className={groupClass}>
          <Command.Item value={t("values.newEntry")} onSelect={() => openEntry()} className={itemClass}>
            <Plus />
            {t("values.newEntry")}
            <kbd className="ml-auto font-mono text-[11px] text-faint">N</kbd>
          </Command.Item>
          <Command.Item value={t("palette.toggleTheme")} onSelect={() => run(toggleTheme)} className={itemClass}>
            <SunMoon />
            {t("palette.toggleTheme")}
            <kbd className="ml-auto font-mono text-[11px] text-faint">T</kbd>
          </Command.Item>
          <Command.Item value={`language ${t("settings.switchLanguage")}`} onSelect={() => run(() => void setLanguage(currentLang() === "pl" ? "en" : "pl"))} className={itemClass}>
            <Languages />
            {t("settings.switchLanguage")}
            <kbd className="ml-auto font-mono text-[11px] text-faint">L</kbd>
          </Command.Item>
          {!env.demo && (
            <Command.Item
              value={t("nav.logout")}
              onSelect={() =>
                run(async () => {
                  await logout();
                  navigate("/login");
                })
              }
              className={itemClass}
            >
              <LogOut />
              {t("nav.logout")}
            </Command.Item>
          )}
        </Command.Group>
        {model && model.parts.length > 0 && (
          <Command.Group heading={t("nav.parts")} className={groupClass}>
            {model.parts.map((p) => {
              const Icon = partIcon(p, profile?.currency);
              return (
                <Command.Item key={p.id} value={`part ${p.name}`} onSelect={() => run(() => navigate("/networth/parts"))} className={itemClass}>
                  <Icon />
                  <span className="truncate">{p.name}</span>
                  {model.last && <span className="num ml-auto text-faint">{fmtMoney(model.last.pv[p.id]?.value ?? 0, p.currency)}</span>}
                </Command.Item>
              );
            })}
          </Command.Group>
        )}
      </Command.List>
    </Command.Dialog>
  );
}
