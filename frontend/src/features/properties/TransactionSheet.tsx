import { zodResolver } from "@hookform/resolvers/zod";
import { Trash2 } from "lucide-react";
import { useMemo } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import { propertyApi, queryKeys } from "@/api/endpoints";
import { useApiMutation, useProfile } from "@/api/hooks";
import type { PropertyDetails, PropertyTransaction } from "@/api/types";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { useConfirm } from "@/components/ui/confirm";
import { CurrencyTag, Field, Input, Select } from "@/components/ui/field";
import { Sheet } from "@/components/ui/sheet";
import { fmtMoney, parseDecimal, toInputValue } from "@/lib/format";
import { todayIso } from "@/lib/months";
import { categoryName } from "./categories";

const MAX = 10_000_000;

export function TransactionSheet({
  open,
  onOpenChange,
  property,
  transaction,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  property: PropertyDetails;
  transaction?: PropertyTransaction;
}) {
  const { t } = useTranslation();
  const confirm = useConfirm();
  const { data: profile } = useProfile();
  const currency = profile?.currency ?? "PLN";
  const schema = useMemo(
    () =>
      z.object({
        date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, t("validation.required")),
        categoryId: z.string().min(1, t("validation.required")),
        value: z
          .string()
          .refine((v) => parseDecimal(v) !== null, t("validation.required"))
          .refine((v) => !Number.isNaN(parseDecimal(v)), t("validation.number"))
          .refine((v) => Math.abs(parseDecimal(v) ?? 0) <= MAX, t("validation.maxMillion", { max: MAX / 1_000_000 })),
        details: z.string().max(50, t("validation.maxLength", { max: 50 })),
      }),
    [t],
  );
  type Values = z.infer<typeof schema>;
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      date: transaction?.date.slice(0, 10) ?? todayIso(),
      categoryId: transaction?.categoryId ?? "",
      value: transaction ? toInputValue(transaction.value) : "",
      details: transaction?.details ?? "",
    },
  });
  const categoryId = useWatch({ control: form.control, name: "categoryId" });
  const lastForCategory = useMemo(
    () => (transaction || !categoryId ? undefined : [...property.transactions].filter((x) => x.categoryId === categoryId).sort((a, b) => (a.date < b.date ? 1 : -1))[0]),
    [categoryId, property.transactions, transaction],
  );

  const invalidate = [queryKeys.property(property.id)];
  const save = useApiMutation(propertyApi.saveTransaction, { invalidate, success: t("transactions.saved") });
  const remove = useApiMutation((id: string) => propertyApi.deleteTransaction(property.id, id), { invalidate, success: t("transactions.deleted") });

  const onSubmit = form.handleSubmit((v) =>
    save.mutate(
      { id: transaction?.id, propertyId: property.id, categoryId: v.categoryId, date: `${v.date}T00:00:00`, value: parseDecimal(v.value)!, details: v.details.trim() || null },
      { onSuccess: () => onOpenChange(false) },
    ),
  );

  const sortedCats = [...property.categories].sort((a, b) => categoryName(a).localeCompare(categoryName(b)));
  const errors = form.formState.errors;

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      eyebrow={property.name}
      title={transaction ? t("transactions.edit") : t("transactions.new")}
      footer={
        <div className="flex gap-2.5">
          {transaction && (
            <Button
              variant="danger"
              size="icon"
              data-cy="delete"
              aria-label={t("common.delete")}
              loading={remove.isPending}
              onClick={async () => {
                if (await confirm({ title: t("transactions.deleteTitle") })) remove.mutate(transaction.id, { onSuccess: () => onOpenChange(false) });
              }}
            >
              <Trash2 />
            </Button>
          )}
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
        <Field label={t("transactions.date")} htmlFor="tx-date" error={errors.date?.message}>
          <Controller control={form.control} name="date" render={({ field }) => <DatePicker id="tx-date" value={field.value} onChange={field.onChange} invalid={!!errors.date} />} />
        </Field>
        <Field label={t("transactions.category")} htmlFor="tx-category" error={errors.categoryId?.message}>
          <Select id="tx-category" {...form.register("categoryId")} invalid={!!errors.categoryId}>
            <option value="" disabled>
              {t("transactions.chooseCategory")}
            </option>
            <optgroup label={t("transactions.costs")}>
              {sortedCats.filter((c) => c.isCost).map((c) => (
                <option key={c.id} value={c.id}>
                  {categoryName(c)}
                </option>
              ))}
            </optgroup>
            <optgroup label={t("transactions.incomes")}>
              {sortedCats.filter((c) => !c.isCost).map((c) => (
                <option key={c.id} value={c.id}>
                  {categoryName(c)}
                </option>
              ))}
            </optgroup>
          </Select>
        </Field>
        <Field
          label={t("transactions.amount")}
          htmlFor="tx-value"
          error={errors.value?.message}
          aside={
            lastForCategory ? (
              <button type="button" className="num text-accent hover:underline" onClick={() => form.setValue("value", toInputValue(lastForCategory.value), { shouldValidate: true })}>
                {t("transactions.lastValue", { value: fmtMoney(lastForCategory.value, currency, 2) })}
              </button>
            ) : undefined
          }
        >
          <Input id="tx-value" inputMode="decimal" className="num text-right" addon={<CurrencyTag>{currency}</CurrencyTag>} {...form.register("value")} invalid={!!errors.value} />
        </Field>
        <Field label={t("transactions.details")} htmlFor="tx-details" error={errors.details?.message}>
          <Input id="tx-details" maxLength={50} placeholder={t("transactions.detailsPlaceholder")} {...form.register("details")} invalid={!!errors.details} />
        </Field>
        <button type="submit" hidden />
      </form>
    </Sheet>
  );
}
