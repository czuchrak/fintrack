import { Moon, Search, Sun } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { Button } from "@/components/ui/button";
import { LogoMark } from "@/components/ui/logo";
import { env } from "@/config/env";
import { useTheme } from "@/lib/theme";
import { AccountMenu } from "./AccountMenu";
import { NotificationsPopover } from "./NotificationsPopover";
import { useUi } from "./ui-context";

const isMac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);

export function Topbar() {
  const { t } = useTranslation();
  const { theme, toggleTheme } = useTheme();
  const { setPaletteOpen } = useUi();

  return (
    <header className="sticky top-0 z-30 flex items-center gap-2.5 border-b border-border bg-[color-mix(in_srgb,var(--bg)_72%,transparent)] px-4 py-3 backdrop-blur-[18px] backdrop-saturate-150 sm:px-6 lg:px-8">
      <Link to="/networth/dashboard" className="lg:hidden" aria-label="Fintrack.app">
        <LogoMark />
      </Link>
      <button
        type="button"
        onClick={() => setPaletteOpen(true)}
        className="flex h-10 items-center gap-2.5 rounded-xl border border-border bg-panel px-3 text-muted transition hover:border-border-strong sm:flex-1 sm:max-w-[440px]"
        aria-label={t("palette.open")}
      >
        <Search className="size-4" />
        <span className="hidden flex-1 text-left sm:block">{t("palette.searchHint")}</span>
        <kbd className="hidden rounded-md border border-border-strong bg-panel-2 px-1.5 py-0.5 font-mono text-[11px] text-muted sm:block">
          {isMac ? "⌘K" : "Ctrl K"}
        </kbd>
      </button>
      <div className="flex-1" />
      {env.demo && (
        <a
          href={`${env.productionUrl}/register`}
          className="hidden rounded-full border border-[color-mix(in_srgb,var(--warn)_40%,transparent)] bg-[color-mix(in_srgb,var(--warn)_12%,transparent)] px-3 py-1 text-[12px] font-semibold text-warn md:block"
        >
          {t("demo.badge")}
        </a>
      )}
      <NotificationsPopover />
      <Button size="icon" onClick={toggleTheme} aria-label={t("settings.theme")} title={t("settings.theme")}>
        {theme === "dark" ? <Sun /> : <Moon />}
      </Button>
      <AccountMenu />
    </header>
  );
}
