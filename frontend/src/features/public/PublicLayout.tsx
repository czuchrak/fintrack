import { Languages, Moon, Sun } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { useAuth } from "@/auth/AuthProvider";
import { Button } from "@/components/ui/button";
import { GithubIcon, Logo } from "@/components/ui/logo";
import { env } from "@/config/env";
import { currentLang, setLanguage } from "@/i18n";
import { useTheme } from "@/lib/theme";

export function PublicLayout({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const { status } = useAuth();
  const { theme, toggleTheme } = useTheme();
  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-30 border-b border-border bg-[color-mix(in_srgb,var(--bg)_72%,transparent)] backdrop-blur-[18px]">
        <div className="mx-auto flex max-w-[1200px] items-center gap-2 px-4 py-3 max-sm:gap-1 sm:px-6">
          <Link to="/" onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })} aria-label="Fintrack.app">
            <Logo className="max-[359px]:[&>span:last-child]:hidden" />
          </Link>
          <div className="flex-1" />
          <Button size="sm" variant="ghost" asChild className="max-sm:hidden">
            <a href={env.githubUrl} target="_blank" rel="noopener noreferrer">
              <GithubIcon />
              GitHub
            </a>
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setLanguage(currentLang() === "pl" ? "en" : "pl")} aria-label={t("settings.switchLanguage")}>
            <Languages />
            {currentLang() === "pl" ? "EN" : "PL"}
          </Button>
          <Button size="iconSm" variant="ghost" onClick={toggleTheme} aria-label={t("settings.theme")}>
            {theme === "dark" ? <Sun /> : <Moon />}
          </Button>
          <Button size="sm" asChild className="max-sm:hidden">
            <a href={env.demoUrl}>{t("home.demo")}</a>
          </Button>
          {/* Fixed width: the label changes once the session is known and must not move the header. */}
          <Button size="sm" variant="primary" asChild className="w-24 shrink-0">
            {status === "signedIn" ? <Link to="/networth/dashboard">{t("home.openApp")}</Link> : <Link to="/login">{t("auth.loginAction")}</Link>}
          </Button>
        </div>
      </header>
      <main className="flex-1 overflow-x-clip">{children}</main>
      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-[1200px] flex-col items-center justify-between gap-3 px-4 py-6 text-[13px] text-muted sm:flex-row sm:px-6">
          <span>© 2021–{new Date().getFullYear()} Fintrack.app</span>
          <nav className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
            <Link to="/terms" className="hover:text-text">
              {t("legal.terms")}
            </Link>
            <Link to="/privacy" className="hover:text-text">
              {t("legal.privacy")}
            </Link>
            <a href={env.githubUrl} target="_blank" rel="noopener noreferrer" className="hover:text-text">
              GitHub
            </a>
            {env.version && <span className="text-faint">v{env.version}</span>}
          </nav>
        </div>
      </footer>
    </div>
  );
}
