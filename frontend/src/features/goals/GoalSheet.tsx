import { zodResolver } from "@hookform/resolvers/zod";
import { useMemo } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import { netWorthApi, queryKeys } from "@/api/endpoints";
import { useApiMutation, useProfile } from "@/api/hooks";
import type { NetWorthGoal } from "@/api/types";
import { Button } from "@/components/ui/button";
import { Checkbox, CurrencyTag, Field, Input } from "@/components/ui/field";
import { PartIconTile } from "@/components/ui/part-icon-tile";
import { MonthPicker } from "@/components/ui/month-picker";
import { Sheet } from "@/components/ui/sheet";
import { goalInfo, type NetWorthModel } from "@/domain/netWorth";
import { fmtMoney, fmtNumber, parseDecimal, toInputValue } from "@/lib/format";
import { currentYm, ymOf, ymToDateTime } from "@/lib/months";

export function GoalSheet({ open, onOpenChange, goal, model }: { open: boolean; onOpenChange: (o: boolean) => void; goal?: NetWorthGoal; model: NetWorthModel }) {
  const { t } = useTranslation();
  const { data: profile } = useProfile();
  const currency = profile?.currency ?? "PLN";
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
  const save = useApiMutation(netWorthApi.saveGoal, { invalidate: [queryKeys.netWorth], success: t("goals.saved") });

  const preview = useMemo(() => {
    const value = parseDecimal(watched.value ?? "");
    const rate = parseDecimal(watched.returnRate ?? "");
    if (!watched.parts?.length || value === null || Number.isNaN(value) || rate === null || Number.isNaN(rate) || watched.deadlineYm === undefined) return null;
    return goalInfo(model, { parts: watched.parts, deadline: ymToDateTime(watched.deadlineYm), value, returnRate: rate });
  }, [watched, model]);

  const onSubmit = form.handleSubmit((v) =>
    save.mutate(
      { id: goal?.id, name: v.name.trim(), parts: v.parts, deadline: ymToDateTime(v.deadlineYm), value: parseDecimal(v.value)!, returnRate: parseDecimal(v.returnRate)! },
      { onSuccess: () => onOpenChange(false) },
    ),
  );
  const errors = form.formState.errors;

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      eyebrow={goal ? t("goals.edit") : t("goals.new")}
      title={goal?.name ?? t("goals.newTitle")}
      footer={
        <div className="flex gap-2.5">
          <Button className="flex-1" onClick={() => onOpenChange(false)}>
            {t("common.cancel")}
          </Button>
          <Button variant="primary" className="flex-[2]" onClick={onSubmit} loading={save.isPending} data-cy="save">
            {t("common.save")}
          </Button>
        </div>
      }
    >
      <form onSubmit={onSubmit}>
        <Field label={t("goals.name")} htmlFor="goal-name" error={errors.name?.message}>
          <Input id="goal-name" autoFocus maxLength={40} placeholder={t("goals.namePlaceholder")} {...form.register("name")} invalid={!!errors.name} />
        </Field>
        <Field label={t("goals.parts")} error={errors.parts?.message} hint={goal ? t("goals.partsLocked") : t("goals.partsHint")}>
          <Controller
            control={form.control}
            name="parts"
            render={({ field }) => (
              <div className="surface-2 max-h-60 overflow-y-auto rounded-xl p-1.5">
                {(["asset", "liability"] as const).map((type) => {
                  const parts = model.parts.filter((p) => p.type === type);
                  if (!parts.length) return null;
                  return (
                    <div key={type}>
                      <div className="px-2 pt-2 pb-1 text-[11px] font-semibold tracking-[0.08em] text-faint uppercase">{type === "asset" ? t("common.assets") : t("common.liabilities")}</div>
                      {parts.map((p) => (
                        <Checkbox
                          key={p.id}
                          className="w-full rounded-lg px-2 py-2 hover:bg-panel-2"
                          label={
                            <span className="inline-flex items-center gap-2">
                              <PartIconTile part={p} color={model.partColor[p.id]} currency={profile?.currency} />
                              {p.name}
                            </span>
                          }
                          checked={field.value.includes(p.id)}
                          disabled={!!goal}
                          onChange={(e) => field.onChange(e.target.checked ? [...field.value, p.id] : field.value.filter((id) => id !== p.id))}
                        />
                      ))}
                    </div>
                  );
                })}
              </div>
            )}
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
    </Sheet>
  );
}
