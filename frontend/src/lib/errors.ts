import { toast } from "sonner";
import { ApiError, DemoModeError } from "@/api/client";
import i18n from "@/i18n";

export function errorMessage(error: unknown): string {
  if (error instanceof DemoModeError) return i18n.t("demo.readOnly");
  if (error instanceof ApiError) {
    if (error.status === 0) return i18n.t(error.message === "timeout" ? "errors.timeout" : "errors.network");
    if (error.status === 401) return i18n.t("errors.unauthorized");
    if (error.status === 403) return i18n.t("errors.forbidden");
    if (error.status === 404) return i18n.t("errors.notFound");
    if (error.status === 429) return i18n.t("errors.tooManyRequests");
    if (error.status >= 500) return i18n.t("errors.server");
    return error.message || i18n.t("errors.generic");
  }
  const code = typeof error === "object" && error && "code" in error ? String((error as { code: unknown }).code) : "";
  if (code === "auth/network-request-failed") return i18n.t("errors.network");
  if (code === "auth/too-many-requests") return i18n.t("auth.errors.tooManyRequests");
  if (code === "auth/popup-blocked") return i18n.t("auth.errors.popupBlocked");
  if (code === "auth/requires-recent-login") return i18n.t("auth.errors.recentLogin");
  return error instanceof Error && error.message ? error.message : i18n.t("errors.generic");
}

export function notifyError(error: unknown) {
  if (error instanceof DemoModeError) toast.info(errorMessage(error), { id: "demo" });
  else toast.error(errorMessage(error));
}
