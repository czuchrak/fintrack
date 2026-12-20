import { zodResolver } from "@hookform/resolvers/zod";
import { BookOpen, CheckCircle2, MessageCircle, Send } from "lucide-react";
import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import { userApi } from "@/api/endpoints";
import { useAuth } from "@/auth/AuthProvider";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Field, Input, TextArea } from "@/components/ui/field";
import { GithubIcon } from "@/components/ui/logo";
import { PageHeader } from "@/components/ui/page-header";
import { env } from "@/config/env";
import { notifyError } from "@/lib/errors";
import { useDocumentTitle } from "@/lib/useDocumentTitle";

export default function ContactPage() {
  const { t } = useTranslation();
  useDocumentTitle(t("nav.contact"));
  const { email } = useAuth();
  const [sent, setSent] = useState(false);
  const schema = useMemo(
    () =>
      z.object({
        topic: z.string().trim().min(1, t("validation.required")).max(200, t("validation.maxLength", { max: 200 })),
        message: z.string().trim().min(1, t("validation.required")).max(5000, t("validation.maxLength", { max: 5000 })),
      }),
    [t],
  );
  const form = useForm<z.infer<typeof schema>>({ resolver: zodResolver(schema), defaultValues: { topic: "", message: "" } });
  const onSubmit = form.handleSubmit(async (v) => {
    try {
      await userApi.sendMessage({ email, ...v });
      form.reset();
      setSent(true);
      setTimeout(() => setSent(false), 4000);
    } catch (e) {
      notifyError(e);
    }
  });
  const errors = form.formState.errors;

  return (
    <>
      <PageHeader eyebrow={t("contact.eyebrow")} title={t("contact.title")} />
      <section className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <Card index={0} className="xl:col-span-8">
          <CardHeader icon={MessageCircle} title={t("contact.formTitle")} subtitle={t("contact.formSub")} />
          <form onSubmit={onSubmit} noValidate>
            <Field label={t("contact.email")} htmlFor="contact-email">
              <Input id="contact-email" name="email" value={email} disabled />
            </Field>
            <Field label={t("contact.topic")} htmlFor="topic" error={errors.topic?.message}>
              <Input id="topic" maxLength={200} {...form.register("topic")} invalid={!!errors.topic} />
            </Field>
            <Field label={t("contact.message")} htmlFor="message" error={errors.message?.message}>
              <TextArea id="message" rows={8} maxLength={5000} {...form.register("message")} invalid={!!errors.message} />
            </Field>
            <div className="flex items-center justify-end gap-3">
              {sent && (
                <span className="flex items-center gap-1.5 text-[13px] font-medium text-pos" role="status">
                  <CheckCircle2 className="size-4" />
                  {t("contact.sent")}
                </span>
              )}
              <Button type="submit" variant="primary" loading={form.formState.isSubmitting} data-cy="send">
                <Send />
                {t("contact.send")}
              </Button>
            </div>
          </form>
        </Card>
        <Card index={1} className="xl:col-span-4">
          <CardHeader icon={BookOpen} title={t("contact.otherTitle")} />
          <p className="text-[13px] leading-relaxed text-muted">{t("contact.otherText")}</p>
          <div className="mt-4 flex flex-col gap-2">
            <Button asChild>
              <a href={env.githubUrl} target="_blank" rel="noopener noreferrer">
                <GithubIcon />
                {t("contact.github")}
              </a>
            </Button>
            <Button asChild variant="ghost">
              <a href={`${env.githubUrl}/blob/main/CHANGELOG.md`} target="_blank" rel="noopener noreferrer">
                {t("contact.changelog")}
              </a>
            </Button>
          </div>
        </Card>
      </section>
    </>
  );
}
