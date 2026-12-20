import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { useMutation } from "@tanstack/react-query";
import { CheckCircle2, Database, Download, FileDown, KeyRound, Mail, Moon, SlidersHorizontal, Sun, Trash2, Upload, UserRoundX } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { z } from "zod";
import { queryKeys, userApi } from "@/api/endpoints";
import { useProfile } from "@/api/hooks";
import type { ImportResult } from "@/api/types";
import { useAuth } from "@/auth/AuthProvider";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { useConfirm } from "@/components/ui/confirm";
import { Checkbox, CurrencyTag, Field, Input, Switch } from "@/components/ui/field";
import { Segmented } from "@/components/ui/segmented";
import { Modal } from "@/components/ui/sheet";
import { asset, env } from "@/config/env";
import { currentLang, LANGUAGES, setLanguage, type Lang } from "@/i18n";
import { notifyError } from "@/lib/errors";
import { fmtMoney, fmtPct, ymLabel } from "@/lib/format";
import { currentYm } from "@/lib/months";
import { useTheme } from "@/lib/theme";
import { useDocumentTitle } from "@/lib/useDocumentTitle";
import { cn } from "@/lib/utils";
import { exportCsv } from "./dataTransfer";

export default function SettingsPage() {
  const { t } = useTranslation();
  useDocumentTitle(t("nav.settings"));
  const { provider } = useAuth();

  return (
    <>
      <div className="mb-6">
        <div className="mb-1.5 text-[12.5px] font-medium text-muted">{t("settings.eyebrow")}</div>
        <h1 className="text-[26px] font-[650] sm:text-[30px]">{t("settings.title")}</h1>
      </div>
      <section className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <div className="flex flex-col gap-4 xl:col-span-7">
          <Preferences />
          {!env.demo && provider === "password" && <ChangePassword />}
        </div>
        <div className="flex flex-col gap-4 xl:col-span-5">
          {env.demo ? (
            <Card index={1}>
              <CardHeader icon={UserRoundX} title={t("settings.account")} />
              <p className="text-muted">{t("demo.settingsUnavailable")}</p>
            </Card>
          ) : (
            <>
              <EmailNotifications />
              <DataTransfer />
              <DeleteAccount />
            </>
          )}
        </div>
      </section>
    </>
  );
}

function Preferences() {
  const { t } = useTranslation();
  const { theme, setTheme } = useTheme();
  const { data: profile } = useProfile();
  const sample = 1234567.89;
  const lang = currentLang();
  return (
    <Card index={0}>
      <CardHeader icon={SlidersHorizontal} title={t("settings.preferences")} subtitle={t("settings.preferencesSub")} />
      <div className="font-[550]">{t("settings.language")}</div>
      <p className="mt-0.5 mb-3 text-[12.5px] leading-snug text-muted">{t("settings.languageHint")}</p>
      <div className="grid gap-2.5 sm:grid-cols-2" role="radiogroup" aria-label={t("settings.language")}>
        {(Object.keys(LANGUAGES) as Lang[]).map((code) => {
          const selected = code === lang;
          return (
            <button
              key={code}
              type="button"
              role="radio"
              aria-checked={selected}
              lang={code}
              onClick={() => !selected && void setLanguage(code)}
              className={cn(
                "flex items-center gap-3 rounded-[14px] border border-border-strong bg-panel-solid p-3 text-left transition active:scale-[0.98]",
                selected ? "border-accent shadow-[0_0_0_4px_color-mix(in_srgb,var(--accent)_16%,transparent)]" : "hover:border-[color-mix(in_srgb,var(--accent)_50%,var(--border-strong))]",
              )}
            >
              <span className={cn("grid size-9 place-items-center rounded-[10px] text-[12px] font-bold", selected ? "bg-[color-mix(in_srgb,var(--accent)_18%,transparent)] text-accent" : "bg-panel-2 text-muted")}>
                {code.toUpperCase()}
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <b className="font-semibold">{LANGUAGES[code].label}</b>
                <span className="num truncate text-[12.5px] text-faint">
                  {new Intl.NumberFormat(LANGUAGES[code].locale, { style: "currency", currency: "PLN", maximumFractionDigits: 0 }).format(sample)}
                </span>
              </span>
              {selected && <CheckCircle2 className="size-5 text-accent" />}
            </button>
          );
        })}
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-dashed border-border pt-4">
        <div className="font-[550]">{t("settings.theme")}</div>
        <Segmented
          value={theme}
          onChange={setTheme}
          ariaLabel={t("settings.theme")}
          options={[
            { value: "light", label: <><Sun className="size-3.5" />{t("settings.light")}</> },
            { value: "dark", label: <><Moon className="size-3.5" />{t("settings.dark")}</> },
          ]}
        />
      </div>
      <div className="mt-4 border-t border-dashed border-border pt-4">
        <div className="font-[550]">{t("settings.formatPreview")}</div>
        <div className="num mt-1 text-[13px] text-muted">
          {fmtMoney(sample, "PLN", 2)} · {fmtPct(0.123)} · {new Intl.DateTimeFormat(LANGUAGES[lang].locale, { dateStyle: "long" }).format(new Date())} · {ymLabel(currentYm())}
        </div>
      </div>
      <div className="mt-4 flex items-center justify-between gap-3 border-t border-dashed border-border pt-4">
        <div>
          <div className="font-[550]">{t("settings.baseCurrency")}</div>
          <div className="mt-0.5 text-[12.5px] text-muted">{t("settings.baseCurrencyHint")}</div>
        </div>
        <CurrencyTag>{profile?.currency ?? "PLN"}</CurrencyTag>
      </div>
    </Card>
  );
}

function EmailNotifications() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { data: profile } = useProfile();
  const [values, setValues] = useState({
    NewMonthEmailEnabled: profile?.userSettings.newMonthEmailEnabled ?? true,
    NewsEmailEnabled: profile?.userSettings.newsEmailEnabled ?? true,
  });
  const mutation = useMutation({
    mutationFn: ({ name, value }: { name: keyof typeof values; value: boolean }) => userApi.setSetting(name, value),
    onError: (_e, v) => setValues((s) => ({ ...s, [v.name]: !v.value })),
    onSettled: () => queryClient.invalidateQueries({ queryKey: queryKeys.profile }),
  });
  const toggle = (name: keyof typeof values) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.checked;
    setValues((s) => ({ ...s, [name]: value }));
    mutation.mutate({ name, value });
  };
  return (
    <Card index={1}>
      <CardHeader icon={Mail} title={t("settings.emailTitle")} />
      <Switch name="NewMonthEmailEnabled" id="NewMonthEmailEnabled" checked={values.NewMonthEmailEnabled} onChange={toggle("NewMonthEmailEnabled")} label={t("settings.newMonthEmail")} description={t("settings.newMonthEmailHint")} />
      <div className="my-3.5 border-t border-dashed border-border" />
      <Switch name="NewsEmailEnabled" id="NewsEmailEnabled" checked={values.NewsEmailEnabled} onChange={toggle("NewsEmailEnabled")} label={t("settings.newsEmail")} description={t("settings.newsEmailHint")} />
    </Card>
  );
}

function ChangePassword() {
  const { t } = useTranslation();
  const { changePassword } = useAuth();
  const [done, setDone] = useState(false);
  const schema = useMemo(
    () =>
      z
        .object({
          oldPassword: z.string().min(1, t("validation.required")),
          newPassword: z.string().min(8, t("auth.passwordTooShort")),
          newPassword2: z.string(),
        })
        .refine((v) => v.newPassword === v.newPassword2, { path: ["newPassword2"], message: t("auth.passwordsDiffer") }),
    [t],
  );
  const form = useForm<z.infer<typeof schema>>({ resolver: zodResolver(schema), defaultValues: { oldPassword: "", newPassword: "", newPassword2: "" } });
  const onSubmit = form.handleSubmit(async (v) => {
    try {
      const error = await changePassword(v.oldPassword, v.newPassword);
      if (error === "auth/wrong-password" || error === "auth/invalid-credential") form.setError("oldPassword", { message: t("auth.wrongPassword") });
      else if (error) form.setError("oldPassword", { message: t(`auth.errors.${error.replace("auth/", "")}`, { defaultValue: t("errors.generic") }) });
      else {
        form.reset();
        setDone(true);
        setTimeout(() => setDone(false), 4000);
      }
    } catch (e) {
      notifyError(e);
    }
  });
  const errors = form.formState.errors;
  return (
    <Card index={2}>
      <CardHeader icon={KeyRound} title={t("settings.changePassword")} />
      <form onSubmit={onSubmit} noValidate>
        <Field label={t("settings.oldPassword")} htmlFor="oldPassword" error={errors.oldPassword?.message}>
          <Input id="oldPassword" type="password" autoComplete="current-password" {...form.register("oldPassword")} invalid={!!errors.oldPassword} />
        </Field>
        <div className="grid gap-x-3 sm:grid-cols-2">
          <Field label={t("settings.newPassword")} htmlFor="newPassword" error={errors.newPassword?.message}>
            <Input id="newPassword" type="password" autoComplete="new-password" {...form.register("newPassword")} invalid={!!errors.newPassword} />
          </Field>
          <Field label={t("settings.newPassword2")} htmlFor="newPassword2" error={errors.newPassword2?.message}>
            <Input id="newPassword2" type="password" autoComplete="new-password" {...form.register("newPassword2")} invalid={!!errors.newPassword2} />
          </Field>
        </div>
        <div className="flex items-center justify-end gap-3">
          {done && (
            <span className="flex items-center gap-1.5 text-[13px] font-medium text-pos" role="status">
              <CheckCircle2 className="size-4" />
              {t("settings.passwordChanged")}
            </span>
          )}
          <Button type="submit" variant="primary" loading={form.formState.isSubmitting} data-cy="changePassword">
            {t("common.save")}
          </Button>
        </div>
      </form>
    </Card>
  );
}

function DataTransfer() {
  const { t } = useTranslation();
  const confirm = useConfirm();
  const queryClient = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const [exporting, setExporting] = useState(false);
  const [result, setResult] = useState<ImportResult | null>(null);
  const importMutation = useMutation({
    mutationFn: userApi.importData,
    onSuccess: async (r) => {
      setResult(r);
      await queryClient.invalidateQueries();
    },
  });

  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (await confirm({ title: t("settings.importConfirmTitle"), description: t("settings.importConfirmText"), confirmLabel: t("settings.importAction") })) importMutation.mutate(file);
  };

  return (
    <Card index={3}>
      <CardHeader icon={Database} title={t("settings.dataTitle")} subtitle={t("settings.dataSub")} />
      <div className="flex flex-wrap gap-2.5">
        <Button
          data-cy="export"
          loading={exporting}
          onClick={async () => {
            setExporting(true);
            await exportCsv();
            setExporting(false);
          }}
        >
          <Download />
          {t("settings.exportAction")}
        </Button>
        <Button onClick={() => fileRef.current?.click()} loading={importMutation.isPending} data-cy="import">
          <Upload />
          {t("settings.importAction")}
        </Button>
        <input ref={fileRef} type="file" accept=".csv,text/csv" hidden onChange={onFile} data-cy="importFile" />
      </div>
      <p className="mt-3 text-[12.5px] leading-snug text-muted">
        <b className="text-warn">{t("settings.importWarning")}</b>{" "}
        <a href={asset("/static/data/fintrack_export_example.csv")} download className="inline-flex items-center gap-1 text-accent hover:underline">
          <FileDown className="size-3.5" />
          {t("settings.exampleFile")}
        </a>
      </p>
      <Modal open={!!result} onOpenChange={(o) => !o && setResult(null)} title={result?.errors.length ? t("settings.importErrors") : t("settings.importDone")}>
        {result && (
          <div className="mt-3 text-[13.5px]">
            {result.errors.length ? (
              <ul className="max-h-60 list-disc overflow-y-auto pl-5 text-neg">
                {result.errors.map((e, i) => (
                  <li key={i}>{e}</li>
                ))}
              </ul>
            ) : (
              <dl className="grid grid-cols-[1fr_auto] gap-y-1.5">
                {(["partsAdded", "entriesAdded", "propertiesAdded", "propertyTransactionsAdded"] as const).map((k) => (
                  <div key={k} className="contents">
                    <dt className="text-muted">{t(`settings.import.${k}`)}</dt>
                    <dd className="num text-right font-semibold">{result[k]}</dd>
                  </div>
                ))}
              </dl>
            )}
            <div className="mt-5 flex justify-end">
              <Button variant="primary" onClick={() => setResult(null)} data-cy="importDone">
                {t("common.ok")}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </Card>
  );
}

function DeleteAccount() {
  const { t } = useTranslation();
  const { provider, deleteAccount } = useAuth();
  const navigate = useNavigate();
  const isPassword = provider === "password";
  const schema = useMemo(() => z.object({ password: isPassword ? z.string().min(1, t("validation.required")) : z.string(), checked: z.boolean() }), [t, isPassword]);
  const form = useForm<z.infer<typeof schema>>({ resolver: zodResolver(schema), defaultValues: { password: "", checked: false } });
  const checked = form.watch("checked");
  const onSubmit = form.handleSubmit(async (v) => {
    try {
      const error = await deleteAccount(v.password);
      if (error === "auth/wrong-password" || error === "auth/invalid-credential") form.setError("password", { message: t("auth.wrongPassword") });
      else if (error) form.setError("password", { message: t(`auth.errors.${error.replace("auth/", "")}`, { defaultValue: t("errors.generic") }) });
      else navigate("/login", { replace: true });
    } catch (e) {
      notifyError(e);
    }
  });
  return (
    <Card index={4} className="border-[color-mix(in_srgb,var(--neg)_25%,var(--border))]">
      <CardHeader icon={Trash2} title={t("settings.deleteTitle")} />
      <p className="text-[13px] leading-relaxed text-muted">
        {t("settings.deleteText")} <b className="text-text">{t("common.cannotUndo")}</b>
      </p>
      <form onSubmit={onSubmit} noValidate className="mt-4">
        {isPassword && (
          <Field label={t("auth.password")} htmlFor="delete-password" error={form.formState.errors.password?.message}>
            <Input id="delete-password" type="password" autoComplete="current-password" {...form.register("password")} invalid={!!form.formState.errors.password} />
          </Field>
        )}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Checkbox label={t("settings.deleteConfirm")} {...form.register("checked")} data-cy="deleteConfirm" />
          <Button type="submit" variant="dangerSolid" disabled={!checked} loading={form.formState.isSubmitting} data-cy="deleteAccount">
            {t("settings.deleteAction")}
          </Button>
        </div>
      </form>
    </Card>
  );
}
