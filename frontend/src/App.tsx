import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Fragment, useEffect, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { BrowserRouter, useLocation } from "react-router";
import { Toaster } from "sonner";
import { AuthProvider } from "@/auth/AuthProvider";
import { ConfirmProvider } from "@/components/ui/confirm";
import { env } from "@/config/env";
import { notifyError } from "@/lib/errors";
import { ThemeProvider, useTheme } from "@/lib/theme";
import { AppRoutes } from "./routes";

const queryClient = new QueryClient({
  queryCache: new QueryCache({ onError: (error, query) => query.state.data === undefined || notifyError(error) }),
  mutationCache: new MutationCache({ onError: notifyError }),
  defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false } },
});

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [pathname]);
  return null;
}

/** Remounts the routed tree when the language changes so every formatted value is refreshed. */
function LanguageBoundary({ children }: { children: ReactNode }) {
  const { i18n } = useTranslation();
  return <Fragment key={i18n.language}>{children}</Fragment>;
}

function ThemedToaster() {
  const { theme } = useTheme();
  return <Toaster theme={theme} position="bottom-center" richColors closeButton toastOptions={{ className: "font-sans" }} />;
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <AuthProvider>
          <ConfirmProvider>
            <BrowserRouter basename={env.publicUrl || undefined}>
              <ScrollToTop />
              <LanguageBoundary>
                <AppRoutes />
              </LanguageBoundary>
            </BrowserRouter>
            <ThemedToaster />
          </ConfirmProvider>
        </AuthProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}
