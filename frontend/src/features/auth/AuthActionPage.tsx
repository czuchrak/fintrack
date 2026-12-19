import { zodResolver } from "@hookform/resolvers/zod";
import { CircleCheck, Lock, TriangleAlert } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { Link, useSearchParams } from "react-router";
import { z } from "zod";
import { useAuth } from "@/auth/AuthProvider";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { notifyError } from "@/lib/errors";
import { useDocumentTitle } from "@/lib/useDocumentTitle";
import { AuthLayout } from "./AuthLayout";
import { newPasswordField } from "./schemas";

type State = "checking" | "invalid" | "verified" | "reset" | "done";

function Result({ icon, tone, children }: { icon: ReactNode; tone: "pos" | "neg"; children: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 text-center">
      <span className={tone === "pos" ? "grid size-12 place-items-center rounded-2xl bg-[color-mix(in_srgb,var(--pos)_14%,transparent)] text-pos" : "grid size-12 place-items-center rounded-2xl bg-[color-mix(in_srgb,var(--neg)_14%,transparent)] text-neg"}>
        {icon}
      </span>
      <p className="text-muted">{children}</p>
    </div>
  );
}

export default function AuthActionPage() {
  const { t } = useTranslation();
  useDocumentTitle(t("auth.actionTitle"));
  const [params] = useSearchParams();
  const code = params.get("oobCode") ?? "";
  const mode = params.get("mode");
  const { applyVerificationCode, verifyResetCode, confirmReset, status } = useAuth();
  const [state, setState] = useState<State>("checking");
  const started = useRef(false);

  useEffect(() => {
    if (started.current || status === "loading") return;
    started.current = true;
    (async () => {
      try {
        if (!code) return setState("invalid");
        if (mode === "verifyEmail") setState((await applyVerificationCode(code)) ? "verified" : "invalid");
        else setState((await verifyResetCode(code)) ? "reset" : "invalid");
      } catch (e) {
        notifyError(e);
        setState("invalid");
      }
    })();
  }, [applyVerificationCode, code, mode, status, verifyResetCode]);

  const schema = useMemo(() => z.object({ password: newPasswordField(t) }), [t]);
  const form = useForm<z.infer<typeof schema>>({ resolver: zodResolver(schema), defaultValues: { password: "" } });
  const onSubmit = form.handleSubmit(async (v) => {
    try {
      await confirmReset(code, v.password);
      setState("done");
    } catch (e) {
      notifyError(e);
    }
  });

  const title = mode === "verifyEmail" ? t("auth.verifyTitle") : t("auth.setPasswordTitle");
  return (
    <AuthLayout
      title={title}
      footer={
        <Link to={status === "signedIn" ? "/networth/dashboard" : "/login"} className="font-semibold text-accent hover:underline">
          {t("common.back")}
        </Link>
      }
    >
      {state === "checking" && (
        <div className="grid place-items-center py-6">
          <Spinner className="text-accent" />
        </div>
      )}
      {state === "invalid" && <Result icon={<TriangleAlert className="size-6" />} tone="neg">{t("auth.invalidLink")}</Result>}
      {state === "verified" && <Result icon={<CircleCheck className="size-6" />} tone="pos">{t("auth.emailVerified")}</Result>}
      {state === "done" && <Result icon={<CircleCheck className="size-6" />} tone="pos">{t("auth.passwordSet")}</Result>}
      {state === "reset" && (
        <form onSubmit={onSubmit} noValidate>
          <Field label={t("auth.newPassword")} htmlFor="password" error={form.formState.errors.password?.message} hint={t("auth.passwordHint")}>
            <Input id="password" type="password" autoComplete="new-password" icon={<Lock className="text-faint" />} {...form.register("password")} invalid={!!form.formState.errors.password} />
          </Field>
          <Button type="submit" variant="primary" size="lg" className="mt-2 w-full" loading={form.formState.isSubmitting}>
            {t("auth.setPasswordAction")}
          </Button>
        </form>
      )}
    </AuthLayout>
  );
}
