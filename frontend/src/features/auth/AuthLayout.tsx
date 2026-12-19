import { Languages, Moon, Sun } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/ui/logo";
import { currentLang, setLanguage } from "@/i18n";
import { useTheme } from "@/lib/theme";

export function PreferenceToggles() {
  const { t } = useTranslation();
  const { theme, toggleTheme } = useTheme();
  return (
    <div className="flex items-center gap-2">
      <Button size="sm" variant="ghost" onClick={() => setLanguage(currentLang() === "pl" ? "en" : "pl")} aria-label={t("settings.switchLanguage")}>
        <Languages />
        {currentLang() === "pl" ? "EN" : "PL"}
      </Button>
      <Button size="iconSm" variant="ghost" onClick={toggleTheme} aria-label={t("settings.theme")}>
        {theme === "dark" ? <Sun /> : <Moon />}
      </Button>
    </div>
  );
}

export function AuthLayout({ title, subtitle, children, footer }: { title: string; subtitle?: ReactNode; children: ReactNode; footer?: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="flex items-center justify-between px-5 py-4 sm:px-8">
        <Link to="/" aria-label="Fintrack.app">
          <Logo />
        </Link>
        <PreferenceToggles />
      </header>
      <main className="flex flex-1 items-start justify-center px-4 pt-6 pb-16 sm:items-center sm:pt-0">
        <div className="w-full max-w-[420px]">
          <div className="card card-anim p-6 sm:p-8">
            <h1 className="text-center text-[24px] font-[650]">{title}</h1>
            {subtitle && <p className="mt-1.5 text-center text-[13.5px] text-muted">{subtitle}</p>}
            <div className="mt-6">{children}</div>
          </div>
          {footer && <div className="mt-5 text-center text-[13.5px] text-muted">{footer}</div>}
        </div>
      </main>
    </div>
  );
}

export function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-[18px]" aria-hidden="true">
      <path fill="#EA4335" d="M12 10.2v3.9h5.5c-.24 1.4-1.66 4.1-5.5 4.1-3.31 0-6-2.74-6-6.2s2.69-6.2 6-6.2c1.88 0 3.14.8 3.86 1.49l2.63-2.54C16.8 3.2 14.6 2.2 12 2.2 6.6 2.2 2.2 6.6 2.2 12s4.4 9.8 9.8 9.8c5.66 0 9.41-3.98 9.41-9.58 0-.64-.07-1.14-.16-1.62H12Z" />
    </svg>
  );
}

export function OrDivider() {
  const { t } = useTranslation();
  return (
    <div className="my-5 flex items-center gap-3 text-[12px] font-medium tracking-[0.06em] text-faint uppercase">
      <span className="h-px flex-1 bg-border" />
      {t("auth.or")}
      <span className="h-px flex-1 bg-border" />
    </div>
  );
}
