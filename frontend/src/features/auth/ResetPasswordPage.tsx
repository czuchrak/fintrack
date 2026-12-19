import { zodResolver } from "@hookform/resolvers/zod";
import { MailCheck, Mail } from "lucide-react";
import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { z } from "zod";
import { useAuth } from "@/auth/AuthProvider";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { notifyError } from "@/lib/errors";
import { useDocumentTitle } from "@/lib/useDocumentTitle";
import { AuthLayout } from "./AuthLayout";
import { emailField } from "./schemas";

export default function ResetPasswordPage() {
  const { t } = useTranslation();
  useDocumentTitle(t("auth.resetTitle"));
  const { resetPassword } = useAuth();
  const [sent, setSent] = useState(false);
  const schema = useMemo(() => z.object({ email: emailField(t) }), [t]);
  const form = useForm<z.infer<typeof schema>>({ resolver: zodResolver(schema), defaultValues: { email: "" } });
  const onSubmit = form.handleSubmit(async (v) => {
    try {
      const error = await resetPassword(v.email.trim());
      if (error === "auth/user-not-found") form.setError("email", { message: t("auth.userNotFound") });
      else if (error) form.setError("email", { message: t(`auth.errors.${error.replace("auth/", "")}`, { defaultValue: t("errors.generic") }) });
      else setSent(true);
    } catch (e) {
      notifyError(e);
    }
  });

  return (
    <AuthLayout
      title={t("auth.resetTitle")}
      subtitle={sent ? undefined : t("auth.resetSubtitle")}
      footer={
        <Link to="/login" className="font-semibold text-accent hover:underline">
          {t("auth.backToLogin")}
        </Link>
      }
    >
      {sent ? (
        <div className="flex flex-col items-center gap-3 text-center">
          <span className="grid size-12 place-items-center rounded-2xl bg-[color-mix(in_srgb,var(--pos)_14%,transparent)] text-pos">
            <MailCheck className="size-6" />
          </span>
          <p className="text-muted">{t("auth.resetSent")}</p>
        </div>
      ) : (
        <form onSubmit={onSubmit} noValidate>
          <Field label={t("auth.email")} htmlFor="email" error={form.formState.errors.email?.message}>
            <Input id="email" type="email" autoComplete="email" icon={<Mail className="text-faint" />} {...form.register("email")} invalid={!!form.formState.errors.email} />
          </Field>
          <Button type="submit" variant="primary" size="lg" className="mt-2 w-full" loading={form.formState.isSubmitting}>
            {t("auth.resetPassword")}
          </Button>
        </form>
      )}
    </AuthLayout>
  );
}
