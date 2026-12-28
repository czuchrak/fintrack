import { zodResolver } from "@hookform/resolvers/zod";
import { useMemo, type ReactNode } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import type { FireGoal, FirePlan, FireTarget } from "@/api/types";
import { CurrencyTag, Field, Input, Select } from "@/components/ui/field";
import { Segmented } from "@/components/ui/segmented";
import { FIRE_TARGETS, fireInfo } from "@/domain/fire";
import { fmtMoney, parseDecimal, toInputValue } from "@/lib/format";
import { PhaseOutcome, PHASES } from "./FireCard";
import { FireGuide } from "./FireGuide";
import { GOAL_FORM_ID, type GoalFormProps } from "./goalForm";
import { PartsPicker } from "./PartsPicker";

const MAX_MONTHLY = 1_000_000;
const MAX_YEAR = 2200;

interface Values {
  name: string;
  parts: string[];
  need: string;
  deposit: string;
  returnRate: string;
  method: "rate" | "year";
  withdrawalRate: string;
  lastsUntilYear: string;
  retirementReturnRate: string;
  lean: string;
  fat: string;
  partTimeIncome: string;
  partTimeUntilYear: string;
  retirementYear: string;
  mainTarget: FireTarget;
}

const toPlan = (v: Values): FirePlan => {
  const byYear = v.method === "year";
  return {
    monthlyNeed: parseDecimal(v.need)!,
    monthlyDeposit: parseDecimal(v.deposit)!,
    withdrawalRate: byYear ? null : parseDecimal(v.withdrawalRate),
    lastsUntilYear: byYear ? parseDecimal(v.lastsUntilYear) : null,
    retirementReturnRate: byYear ? parseDecimal(v.retirementReturnRate) : null,
    leanPercent: parseDecimal(v.lean)!,
    fatPercent: parseDecimal(v.fat)!,
    partTimeIncome: parseDecimal(v.partTimeIncome),
    partTimeUntilYear: parseDecimal(v.partTimeUntilYear),
    retirementYear: parseDecimal(v.retirementYear),
    mainTarget: v.mainTarget,
  };
};

export function FireGoalForm({ goal, model, currency, onSave }: GoalFormProps<FireGoal>) {
  const { t } = useTranslation();
  const plan = goal?.fire;

  const schema = useMemo(() => {
    const thisYear = new Date().getFullYear();
    return z
      .object({
        name: z.string().trim().min(1, t("validation.required")).max(40, t("validation.maxLength", { max: 40 })),
        parts: z.array(z.string()).min(1, t("validation.required")),
        need: z.string(),
        deposit: z.string(),
        returnRate: z.string(),
        method: z.enum(["rate", "year"]),
        withdrawalRate: z.string(),
        lastsUntilYear: z.string(),
        retirementReturnRate: z.string(),
        lean: z.string(),
        fat: z.string(),
        partTimeIncome: z.string(),
        partTimeUntilYear: z.string(),
        retirementYear: z.string(),
        mainTarget: z.enum(["coast", "lean", "barista", "classic", "fat"]),
      })
      .superRefine((v, ctx) => {
        const check = (key: keyof Values, min: number, max: number, { required = true, integer = false } = {}) => {
          const n = parseDecimal(v[key] as string);
          const message =
            n === null
              ? required && t("validation.required")
              : Number.isNaN(n) || (integer && !Number.isInteger(n))
                ? t("validation.number")
                : n < min
                  ? t("validation.min", { min })
                  : n > max && t("validation.max", { max });
          if (message) ctx.addIssue({ code: "custom", path: [key], message });
        };
        check("need", 1, MAX_MONTHLY);
        check("deposit", 0, MAX_MONTHLY);
        check("returnRate", -100, 99.99);
        check("lean", 1, 100);
        check("fat", 100, 1000);
        const byYear = v.method === "year";
        if (byYear) {
          check("lastsUntilYear", thisYear + 1, MAX_YEAR, { integer: true });
          check("retirementReturnRate", -99, 99.99);
        } else {
          check("withdrawalRate", 0.1, 100);
        }
        const barista = v.mainTarget === "barista" || !!v.partTimeIncome.trim() || !!v.partTimeUntilYear.trim();
        check("partTimeIncome", 1, MAX_MONTHLY, { required: barista });
        check("partTimeUntilYear", thisYear + 1, MAX_YEAR, { required: barista, integer: true });
        const lastYear = (byYear && parseDecimal(v.lastsUntilYear)) || MAX_YEAR + 1;
        check("retirementYear", thisYear + 1, lastYear - 1, { required: v.mainTarget === "coast", integer: true });
      });
  }, [t]);

  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: goal?.name ?? "",
      parts: goal?.parts ?? [],
      need: toInputValue(plan?.monthlyNeed),
      deposit: toInputValue(plan?.monthlyDeposit),
      returnRate: toInputValue(goal?.returnRate ?? 5),
      method: plan && plan.lastsUntilYear !== null ? "year" : "rate",
      withdrawalRate: toInputValue(plan?.withdrawalRate ?? 3.5),
      lastsUntilYear: toInputValue(plan?.lastsUntilYear),
      retirementReturnRate: toInputValue(plan?.retirementReturnRate ?? 2),
      lean: toInputValue(plan?.leanPercent ?? 70),
      fat: toInputValue(plan?.fatPercent ?? 150),
      partTimeIncome: toInputValue(plan?.partTimeIncome),
      partTimeUntilYear: toInputValue(plan?.partTimeUntilYear),
      retirementYear: toInputValue(plan?.retirementYear),
      mainTarget: plan?.mainTarget ?? "classic",
    },
  });
  const watched = useWatch({ control: form.control });
  const method = watched.method;
  const errors = form.formState.errors;

  const preview = useMemo(() => {
    const parsed = schema.safeParse(watched);
    // The name doesn't affect the numbers, so the preview works before it is typed.
    if (!parsed.success && parsed.error.issues.some((i) => i.path[0] !== "name")) return null;
    const v = watched as Values;
    return fireInfo(model, { parts: v.parts, returnRate: parseDecimal(v.returnRate)!, fire: toPlan(v) });
  }, [watched, schema, model]);

  const onSubmit = form.handleSubmit((v) => onSave({ id: goal?.id, name: v.name.trim(), parts: v.parts, returnRate: parseDecimal(v.returnRate)!, fire: toPlan(v) }));

  const percent = <span className="text-faint">%</span>;
  const money = <CurrencyTag>{currency}</CurrencyTag>;
  const number = (key: Exclude<keyof Values, "name" | "parts" | "method" | "mainTarget">, label: string, addon?: ReactNode, hint?: string) => (
    <Field label={label} htmlFor={`fire-${key}`} error={errors[key]?.message} hint={hint}>
      <Input id={`fire-${key}`} inputMode="decimal" className="num text-right" addon={addon} {...form.register(key)} invalid={!!errors[key]} />
    </Field>
  );
  const heading = (title: string, hint: string) => (
    <div className="mt-2 mb-3 border-t border-border pt-4">
      <div className="font-semibold">{title}</div>
      <p className="mt-0.5 text-[12px] text-faint">{hint}</p>
    </div>
  );

  return (
    <form id={GOAL_FORM_ID} onSubmit={onSubmit}>
      <FireGuide currency={currency} />
      <Field label={t("goals.name")} htmlFor="fire-name" error={errors.name?.message}>
        <Input id="fire-name" maxLength={40} placeholder={t("fire.namePlaceholder")} {...form.register("name")} invalid={!!errors.name} />
      </Field>
      <Field label={t("goals.parts")} error={errors.parts?.message} hint={goal ? t("goals.partsLocked") : t("fire.partsHint")}>
        <Controller
          control={form.control}
          name="parts"
          render={({ field }) => <PartsPicker model={model} value={field.value} onChange={field.onChange} currency={currency} disabled={!!goal} />}
        />
      </Field>
      {number("need", t("fire.need"), money, t("fire.needHint"))}
      {number("deposit", t("fire.deposit"), money, t("fire.depositHint"))}
      {number("returnRate", t("fire.returnRate"), percent, t("fire.returnRateHint"))}

      <Field label={t("fire.method")}>
        <Controller
          control={form.control}
          name="method"
          render={({ field }) => (
            <Segmented
              ariaLabel={t("fire.method")}
              value={field.value}
              onChange={field.onChange}
              options={[
                { value: "rate", label: t("fire.methodRate") },
                { value: "year", label: t("fire.methodYear") },
              ]}
            />
          )}
        />
      </Field>
      {method === "year" ? (
        <div className="grid grid-cols-2 gap-3">
          {number("lastsUntilYear", t("fire.lastsUntilYear"))}
          {number("retirementReturnRate", t("fire.retirementReturnRate"), percent)}
        </div>
      ) : (
        number("withdrawalRate", t("fire.withdrawalRate"), percent, t("fire.withdrawalRateHint"))
      )}

      {heading(t("fire.levels"), t("fire.levelsHint"))}
      <div className="grid grid-cols-2 gap-3">
        {number("lean", t("fire.targets.lean"), percent)}
        {number("fat", t("fire.targets.fat"), percent)}
      </div>
      {heading(t("fire.targets.barista"), t("fire.descriptions.barista"))}
      <div className="grid grid-cols-2 gap-3">
        {number("partTimeIncome", t("fire.partTimeIncome"), money)}
        {number("partTimeUntilYear", t("fire.partTimeUntilYear"))}
      </div>
      {heading(t("fire.targets.coast"), t("fire.descriptions.coast"))}
      {number("retirementYear", t("fire.retirementYear"))}

      <Field label={t("fire.mainTarget")} htmlFor="fire-mainTarget" hint={t("fire.mainTargetHint")}>
        <Select id="fire-mainTarget" {...form.register("mainTarget")}>
          {FIRE_TARGETS.map((target) => (
            <option key={target} value={target}>
              {t(`fire.targets.${target}`)}
            </option>
          ))}
        </Select>
      </Field>

      {preview && (
        <div className="grid grid-cols-3 gap-2 rounded-xl bg-panel-2 p-3.5 text-center" data-cy="firePreview">
          <div>
            <div className="text-[11.5px] text-muted">{t("fire.capitalNeeded")}</div>
            <div className="num mt-1 font-semibold">{fmtMoney(preview.main.needed, currency)}</div>
          </div>
          <div>
            <div className="text-[11.5px] text-muted">{t("fire.year")}</div>
            <div className="num mt-1 font-semibold text-accent">{preview.main.year ?? "—"}</div>
          </div>
          <div>
            <div className="text-[11.5px] text-muted">{t("fire.ifToday")}</div>
            <div className="num mt-1 font-semibold">
              {fmtMoney(preview.todayMonthly, currency)}
              {t("dashboard.perMonth")}
            </div>
          </div>
        </div>
      )}
      {preview && PHASES.map((p) => <PhaseOutcome key={p} target={p} info={preview} currency={currency} className="mt-2.5 text-[12.5px] text-muted" />)}
      <button type="submit" hidden />
    </form>
  );
}
