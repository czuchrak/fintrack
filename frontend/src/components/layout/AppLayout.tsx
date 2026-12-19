import { Suspense, useEffect } from "react";
import { Outlet } from "react-router";
import { currentLang, setLanguage } from "@/i18n";
import { useLanguageSync } from "@/i18n/useLanguageSync";
import { useTheme } from "@/lib/theme";
import { isTypingTarget } from "@/lib/utils";
import { FullScreenLoader } from "@/components/ui/spinner";
import { BottomNav } from "./BottomNav";
import { CommandPalette } from "./CommandPalette";
import { Sidebar } from "./Sidebar";
import { Topbar } from "./Topbar";
import { UiProvider, useUi } from "./ui-context";

function Hotkeys() {
  const { openEntry, paletteOpen, setPaletteOpen } = useUi();
  const { toggleTheme } = useTheme();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen(!paletteOpen);
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat || isTypingTarget(e.target)) return;
      if (document.querySelector('[role="dialog"]')) return;
      const key = e.key.toLowerCase();
      if (key === "n") openEntry();
      else if (key === "t") toggleTheme();
      else if (key === "l") void setLanguage(currentLang() === "pl" ? "en" : "pl");
      else if (key === "/") {
        e.preventDefault();
        setPaletteOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [openEntry, paletteOpen, setPaletteOpen, toggleTheme]);

  return null;
}

function LanguageSync() {
  useLanguageSync();
  return null;
}

export function AppLayout() {
  return (
    <UiProvider>
      <div className="grid min-h-screen lg:grid-cols-[252px_minmax(0,1fr)]">
        <Sidebar />
        <div className="min-w-0">
          <Topbar />
          <main className="mx-auto max-w-[1440px] px-4 pt-5 pb-28 sm:px-6 lg:px-8 lg:pt-7 lg:pb-16">
            <Suspense fallback={<FullScreenLoader />}>
              <Outlet />
            </Suspense>
          </main>
        </div>
      </div>
      <BottomNav />
      <CommandPalette />
      <Hotkeys />
      <LanguageSync />
    </UiProvider>
  );
}
