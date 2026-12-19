import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router";
import { useTranslation } from "react-i18next";
import { RefreshCw, TriangleAlert } from "lucide-react";
import { useProfile } from "@/api/hooks";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { FullScreenLoader } from "@/components/ui/spinner";
import { env } from "@/config/env";
import { errorMessage } from "@/lib/errors";
import { useAuth } from "./AuthProvider";

export const HOME_ROUTE = "/networth/dashboard";

export function RequireAuth({ children }: { children: ReactNode }) {
  const { status, logout } = useAuth();
  const location = useLocation();
  const profile = useProfile();
  const { t } = useTranslation();

  if (status === "loading") return <FullScreenLoader />;
  if (status === "signedOut") return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  if (profile.isPending) return <FullScreenLoader />;
  if (profile.isError)
    return (
      <div className="mx-auto max-w-lg px-4 py-24">
        <EmptyState
          icon={TriangleAlert}
          title={t("errors.profileTitle")}
          actions={
            <>
              <Button variant="primary" onClick={() => profile.refetch()}>
                <RefreshCw />
                {t("common.retry")}
              </Button>
              {!env.demo && <Button onClick={() => logout()}>{t("nav.logout")}</Button>}
            </>
          }
        >
          {errorMessage(profile.error)}
        </EmptyState>
      </div>
    );
  return <>{children}</>;
}

export function RequireVerified({ children }: { children: ReactNode }) {
  const { emailVerified } = useAuth();
  if (!env.demo && !env.testApp && !emailVerified) return <Navigate to="/onboarding/mailverification" replace />;
  return <>{children}</>;
}

export function RequireAdmin({ children }: { children: ReactNode }) {
  const { data } = useProfile();
  if (env.demo || !data?.isAdmin) return <Navigate to={HOME_ROUTE} replace />;
  return <>{children}</>;
}

export function NotInDemo({ children }: { children: ReactNode }) {
  if (env.demo) return <Navigate to={HOME_ROUTE} replace />;
  return <>{children}</>;
}

export function GuestOnly({ children }: { children: ReactNode }) {
  const { status } = useAuth();
  const location = useLocation();
  if (env.demo) return <Navigate to={HOME_ROUTE} replace />;
  if (status === "loading") return <FullScreenLoader />;
  if (status === "signedIn") {
    const from = (location.state as { from?: string } | null)?.from;
    return <Navigate to={from && from !== "/" ? from : HOME_ROUTE} replace />;
  }
  return <>{children}</>;
}
