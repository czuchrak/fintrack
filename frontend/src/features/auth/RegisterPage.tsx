import { zodResolver } from "@hookform/resolvers/zod";
import { Lock, Mail } from "lucide-react";
import { useMemo } from "react";
import { useForm } from "react-hook-form";
import { Trans, useTranslation } from "react-i18next";
import { Link } from "react-router";
import { z } from "zod";
import { useAuth } from "@/auth/AuthProvider";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { notifyError } from "@/lib/errors";
import { useDocumentTitle } from "@/lib/useDocumentTitle";
import { AuthLayout, OrDivider } from "./AuthLayout";
import { GoogleButton } from "./GoogleButton";
import { emailField, newPasswordField } from "./schemas";

export default function RegisterPage() {
  const { t } = useTranslation();
  useDocumentTitle(t("auth.registerTitle"));
  const { register } = useAuth();
  const schema = useMemo(() => z.object({ email: emailField(t), password: newPasswordField(t) }), [t]);
  const form = useForm<z.infer<typeof schema>>({ resolver: zodResolver(schema), defaultValues: { email: "", password: "" } });

  const onSubmit = form.handleSubmit(async (v) => {
    try {
      const error = await register(v.email.trim(), v.password);
      if (error === "auth/email-already-in-use") form.setError("email", { message: t("auth.emailInUse") });
      else if (error) form.setError("email", { message: t(`auth.errors.${error.replace("auth/", "")}`, { defaultValue: t("errors.generic") }) });
    } catch (e) {
      notifyError(e);
    }
  });
  const errors = form.formState.errors;

  return (
    <AuthLayout
      title={t("auth.registerTitle")}
      subtitle={t("auth.registerSubtitle")}
      footer={
        <>
          {t("auth.haveAccount")}{" "}
          <Link to="/login" className="font-semibold text-accent hover:underline">
            {t("auth.loginAction")}
          </Link>
        </>
      }
    >
      <GoogleButton />
      <OrDivider />
      <form onSubmit={onSubmit} noValidate>
        <Field label={t("auth.email")} htmlFor="email" error={errors.email?.message}>
          <Input id="email" type="email" autoComplete="email" icon={<Mail className="text-faint" />} {...form.register("email")} invalid={!!errors.email} />
        </Field>
        <Field label={t("auth.password")} htmlFor="password" error={errors.password?.message} hint={t("auth.passwordHint")}>
          <Input id="password" type="password" autoComplete="new-password" icon={<Lock className="text-faint" />} {...form.register("password")} invalid={!!errors.password} />
        </Field>
        <Button type="submit" variant="primary" size="lg" className="mt-2 w-full" loading={form.formState.isSubmitting}>
          {t("auth.registerAction")}
        </Button>
        <p className="mt-4 text-center text-[12.5px] leading-relaxed text-muted">
          <Trans
            i18nKey="auth.acceptTerms"
            components={{
              terms: <Link to="/terms" className="text-text underline" />,
              privacy: <Link to="/privacy" className="text-text underline" />,
            }}
          />
        </p>
      </form>
    </AuthLayout>
  );
}
