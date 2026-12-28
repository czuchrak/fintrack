import { zodResolver } from "@hookform/resolvers/zod";
import { useMemo } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import type { StandardGoal } from "@/api/types";
import { CurrencyTag, Field, Input } from "@/components/ui/field";
import { MonthPicker } from "@/components/ui/month-picker";
import { goalInfo } from "@/domain/netWorth";
import { fmtMoney, fmtNumber, parseDecimal, toInputValue } from "@/lib/format";
import { currentYm, ymOf, ymToDateTime } from "@/lib/months";
import { GOAL_FORM_ID, type GoalFormProps } from "./goalForm";
import { PartsPicker } from "./PartsPicker";

export function StandardGoalForm({ goal, model, currency, onSave }: GoalFormProps<StandardGoal>) {
  const { t } = useTranslation();
  const minYm = currentYm() + 1;
  const maxYm = 2099 * 12 + 11;

  const decimal = (min: number, max: number, maxLabel: string) =>
    z
      .string()
      .refine((v) => parseDecimal(v) !== null, t("validation.required"))
      .refine((v) => !Number.isNaN(parseDecimal(v)), t("validation.number"))
      .refine((v) => (parseDecimal(v) ?? 0) <= max, maxLabel)
      .refine((v) => (parseDecimal(v) ?? 0) >= min, t("validation.min", { min }));

  const schema = useMemo(
    () =>
      z.object({
        name: z.string().trim().min(1, t("validation.required")).max(40, t("validation.maxLength", { max: 40 })),
        parts: z.array(z.string()).min(1, t("validation.required")),
        deadlineYm: z.number(),
        value: decimal(0, 10_000_000, t("validation.maxMillion", { max: 10 })),
        returnRate: decimal(-100, 99.99, t("validation.maxPercent", { max: 99.99 })),
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [t],
  );
  type Values = z.infer<typeof schema>;
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: goal?.name ?? "",
      parts: goal?.parts ?? [],
      deadlineYm: goal ? ymOf(goal.deadline) : (new Date().getFullYear() + 2) * 12,
      value: goal ? toInputValue(goal.value) : "0",
      returnRate: goal ? toInputValue(goal.returnRate) : "0",
    },
  });
  const watched = useWatch({ control: form.control });

  const preview = useMemo(() => {
    const value = parseDecimal(watched.value ?? "");
    const rate = parseDecimal(watched.returnRate ?? "");
    if (!watched.parts?.length || value === null || Number.isNaN(value) || rate === null || Number.isNaN(rate) || watched.deadlineYm === undefined) return null;
    return goalInfo(model, { parts: watched.parts, deadline: ymToDateTime(watched.deadlineYm), value, returnRate: rate });
  }, [watched, model]);

  const onSubmit = form.handleSubmit((v) =>
    onSave({ id: goal?.id, name: v.name.trim(), parts: v.parts, deadline: ymToDateTime(v.deadlineYm), value: parseDecimal(v.value)!, returnRate: parseDecimal(v.returnRate)! }),
  );
  const errors = form.formState.errors;

  return (
    <form id={GOAL_FORM_ID} onSubmit={onSubmit}>
      <Field label={t("goals.name")} htmlFor="goal-name" error={errors.name?.message}>
        <Input id="goal-name" maxLength={40} placeholder={t("goals.namePlaceholder")} {...form.register("name")} invalid={!!errors.name} />
      </Field>
      <Field label={t("goals.parts")} error={errors.parts?.message} hint={goal ? t("goals.partsLocked") : t("goals.partsHint")}>
        <Controller
          control={form.control}
          name="parts"
          render={({ field }) => <PartsPicker model={model} value={field.value} onChange={field.onChange} currency={currency} disabled={!!goal} />}
        />
      </Field>
      <Field label={t("goals.deadline")}>
        <Controller control={form.control} name="deadlineYm" render={({ field }) => <MonthPicker value={field.value} onChange={field.onChange} min={Math.min(minYm, field.value)} max={maxYm} />} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label={t("goals.targetValue")} htmlFor="goal-value" error={errors.value?.message}>
          <Input id="goal-value" inputMode="decimal" className="num text-right" addon={<CurrencyTag>{currency}</CurrencyTag>} {...form.register("value")} invalid={!!errors.value} />
        </Field>
        <Field label={t("goals.returnRate")} htmlFor="goal-rate" error={errors.returnRate?.message}>
          <Input id="goal-rate" inputMode="decimal" className="num text-right" addon={<span className="text-faint">%</span>} {...form.register("returnRate")} invalid={!!errors.returnRate} />
        </Field>
      </div>
      <p className="-mt-1 mb-4 text-[12px] text-faint">{t("goals.returnRateHint")}</p>
      {preview && (
        <div className="grid grid-cols-3 gap-2 rounded-xl bg-panel-2 p-3.5 text-center">
          <div>
            <div className="text-[11.5px] text-muted">{t("goals.currentValue")}</div>
            <div className="num mt-1 font-semibold">{fmtMoney(preview.current, currency)}</div>
          </div>
          <div>
            <div className="text-[11.5px] text-muted">{t("goals.monthsLeft")}</div>
            <div className="num mt-1 font-semibold">{fmtNumber(preview.months)}</div>
          </div>
          <div>
            <div className="text-[11.5px] text-muted">{preview.monthly >= 0 ? t("goals.saveMonthly") : t("goals.repayMonthly")}</div>
            <div className="num mt-1 font-semibold text-accent">{fmtMoney(Math.abs(preview.monthly), currency)}</div>
          </div>
        </div>
      )}
      <button type="submit" hidden />
    </form>
  );
}
