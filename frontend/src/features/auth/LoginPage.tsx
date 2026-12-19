import { zodResolver } from "@hookform/resolvers/zod";
import { Lock, Mail } from "lucide-react";
import { useMemo } from "react";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { z } from "zod";
import { useAuth } from "@/auth/AuthProvider";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, Input } from "@/components/ui/field";
import { notifyError } from "@/lib/errors";
import { useDocumentTitle } from "@/lib/useDocumentTitle";
import { AuthLayout, OrDivider } from "./AuthLayout";
import { GoogleButton } from "./GoogleButton";
import { emailField } from "./schemas";

export default function LoginPage() {
  const { t } = useTranslation();
  useDocumentTitle(t("auth.loginTitle"));
  const { login } = useAuth();
  const schema = useMemo(() => z.object({ email: emailField(t), password: z.string().min(1, t("auth.passwordRequired")), remember: z.boolean() }), [t]);
  const form = useForm<z.infer<typeof schema>>({ resolver: zodResolver(schema), defaultValues: { email: "", password: "", remember: true } });

  const onSubmit = form.handleSubmit(async (v) => {
    try {
      const error = await login(v.email.trim(), v.password, v.remember);
      if (error === "auth/wrong-password") form.setError("password", { message: t("auth.wrongPassword") });
      else if (error === "auth/user-not-found") form.setError("email", { message: t("auth.userNotFound") });
      else if (error === "auth/invalid-credential") form.setError("password", { message: t("auth.invalidCredentials") });
      else if (error) form.setError("email", { message: t(`auth.errors.${error.replace("auth/", "")}`, { defaultValue: t("errors.generic") }) });
    } catch (e) {
      notifyError(e);
    }
  });
  const errors = form.formState.errors;

  return (
    <AuthLayout
      title={t("auth.loginTitle")}
      subtitle={t("auth.loginSubtitle")}
      footer={
        <>
          {t("auth.noAccount")}{" "}
          <Link to="/register" className="font-semibold text-accent hover:underline">
            {t("auth.createItNow")}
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
        <Field label={t("auth.password")} htmlFor="password" error={errors.password?.message}>
          <Input id="password" type="password" autoComplete="current-password" icon={<Lock className="text-faint" />} {...form.register("password")} invalid={!!errors.password} />
        </Field>
        <div className="mb-5 flex items-center justify-between gap-3 text-[13.5px]">
          <Checkbox label={t("auth.remember")} {...form.register("remember")} />
          <Link to="/resetpassword" className="font-medium text-accent hover:underline">
            {t("auth.resetPassword")}
          </Link>
        </div>
        <Button type="submit" variant="primary" size="lg" className="w-full" loading={form.formState.isSubmitting}>
          {t("auth.loginAction")}
        </Button>
      </form>
    </AuthLayout>
  );
}
