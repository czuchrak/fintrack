import { lazy, Suspense, type ReactNode } from "react";
import { Navigate, useRoutes } from "react-router";
import { GuestOnly, HOME_ROUTE, NotInDemo, RequireAdmin, RequireAuth, RequireVerified } from "@/auth/guards";
import { AppLayout } from "@/components/layout/AppLayout";
import { FullScreenLoader } from "@/components/ui/spinner";
import { env } from "@/config/env";

const HomePage = lazy(() => import("@/features/public/HomePage"));
const LegalPage = lazy(() => import("@/features/public/LegalPage"));
const LoginPage = lazy(() => import("@/features/auth/LoginPage"));
const RegisterPage = lazy(() => import("@/features/auth/RegisterPage"));
const ResetPasswordPage = lazy(() => import("@/features/auth/ResetPasswordPage"));
const AuthActionPage = lazy(() => import("@/features/auth/AuthActionPage"));
const MailVerificationPage = lazy(() => import("@/features/auth/MailVerificationPage"));
const DashboardPage = lazy(() => import("@/features/dashboard/DashboardPage"));
const ValuesPage = lazy(() => import("@/features/entries/ValuesPage"));
const PartsPage = lazy(() => import("@/features/parts/PartsPage"));
const GoalsPage = lazy(() => import("@/features/goals/GoalsPage"));
const PropertiesPage = lazy(() => import("@/features/properties/PropertiesPage"));
const PropertyPage = lazy(() => import("@/features/properties/PropertyPage"));
const SettingsPage = lazy(() => import("@/features/settings/SettingsPage"));
const ContactPage = lazy(() => import("@/features/settings/ContactPage"));
const AdminPage = lazy(() => import("@/features/admin/AdminPage"));
const LogsPage = lazy(() => import("@/features/admin/LogsPage"));
const UsersPage = lazy(() => import("@/features/admin/UsersPage"));
const RatesPage = lazy(() => import("@/features/admin/RatesPage"));
const AdminNotificationsPage = lazy(() => import("@/features/admin/NotificationsPage"));
const CategoriesPage = lazy(() => import("@/features/admin/CategoriesPage"));

const page = (node: ReactNode) => <Suspense fallback={<FullScreenLoader />}>{node}</Suspense>;
const verified = (node: ReactNode) => <RequireVerified>{node}</RequireVerified>;
const admin = (node: ReactNode) => <RequireAdmin>{node}</RequireAdmin>;

export function AppRoutes() {
  return useRoutes([
    { path: "/", element: env.demo ? <Navigate to={HOME_ROUTE} replace /> : page(<HomePage />) },
    { path: "/terms", element: page(<LegalPage doc="terms" />) },
    { path: "/privacy", element: page(<LegalPage doc="privacy" />) },
    { path: "/login", element: <GuestOnly>{page(<LoginPage />)}</GuestOnly> },
    { path: "/register", element: <GuestOnly>{page(<RegisterPage />)}</GuestOnly> },
    { path: "/resetpassword", element: <GuestOnly>{page(<ResetPasswordPage />)}</GuestOnly> },
    { path: "/auth", element: env.demo ? <Navigate to={HOME_ROUTE} replace /> : page(<AuthActionPage />) },
    {
      element: (
        <RequireAuth>
          <AppLayout />
        </RequireAuth>
      ),
      children: [
        { path: "/onboarding", element: <Navigate to="/onboarding/mailverification" replace /> },
        { path: "/onboarding/mailverification", element: <MailVerificationPage /> },
        { path: "/networth", element: <Navigate to={HOME_ROUTE} replace /> },
        { path: "/networth/dashboard", element: verified(<DashboardPage />) },
        { path: "/networth/data", element: verified(<ValuesPage />) },
        { path: "/networth/parts", element: verified(<PartsPage />) },
        { path: "/networth/goals", element: verified(<GoalsPage />) },
        { path: "/property", element: <Navigate to="/property/settings" replace /> },
        { path: "/property/settings", element: verified(<PropertiesPage />) },
        { path: "/property/:id", element: verified(<PropertyPage />) },
        { path: "/settings", element: <SettingsPage /> },
        { path: "/contact", element: <NotInDemo><ContactPage /></NotInDemo> },
        { path: "/admin", element: admin(<AdminPage />) },
        { path: "/admin/logs", element: admin(<LogsPage />) },
        { path: "/admin/users", element: admin(<UsersPage />) },
        { path: "/admin/exchangeRates", element: admin(<RatesPage />) },
        { path: "/admin/notifications", element: admin(<AdminNotificationsPage />) },
        { path: "/admin/propertyCategories", element: admin(<CategoriesPage />) },
      ],
    },
    { path: "*", element: <Navigate to="/" replace /> },
  ]);
}
