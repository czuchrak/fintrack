import { zodResolver } from "@hookform/resolvers/zod";
import { useMemo } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import { netWorthApi, queryKeys } from "@/api/endpoints";
import { useApiMutation, useProfile } from "@/api/hooks";
import type { NetWorthPart, PartType } from "@/api/types";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Switch } from "@/components/ui/field";
import { autoPartIconKey, isPartIconKey, PART_ICON_KEYS, PART_ICONS } from "@/components/ui/part-icons";
import { Segmented } from "@/components/ui/segmented";
import { Sheet } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

export function PartSheet({ open, onOpenChange, part, defaultType }: { open: boolean; onOpenChange: (o: boolean) => void; part?: NetWorthPart; defaultType: PartType }) {
  const { t } = useTranslation();
  const { data: profile } = useProfile();
  const schema = useMemo(
    () =>
      z.object({
        name: z.string().trim().min(1, t("validation.required")).max(40, t("validation.maxLength", { max: 40 })),
        type: z.enum(["asset", "liability"]),
        currency: z.string().length(3),
        isVisible: z.boolean(),
        icon: z.string().nullable(),
      }),
    [t],
  );
  const form = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: part?.name ?? "",
      type: part?.type ?? defaultType,
      currency: part?.currency ?? profile?.currency ?? "PLN",
      isVisible: part?.isVisible ?? true,
      icon: isPartIconKey(part?.icon) ? part.icon : null,
    },
  });
  const [name, type, currency] = useWatch({ control: form.control, name: ["name", "type", "currency"] });
  const save = useApiMutation(netWorthApi.savePart, { invalidate: [queryKeys.netWorth], success: t("parts.saved") });

  const onSubmit = form.handleSubmit((v) =>
    save.mutate({ ...v, id: part?.id, order: part?.order ?? 0 }, { onSuccess: () => onOpenChange(false) }),
  );

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      eyebrow={part ? t("parts.edit") : t("parts.new")}
      title={part?.name ?? t("parts.newTitle")}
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
        <Field label={t("parts.name")} htmlFor="part-name" error={form.formState.errors.name?.message}>
          <Input id="part-name" autoFocus maxLength={40} {...form.register("name")} invalid={!!form.formState.errors.name} placeholder={t("parts.namePlaceholder")} />
        </Field>
        <Field label={t("parts.type")}>
          <Controller
            control={form.control}
            name="type"
            render={({ field }) => (
              <Segmented
                className="w-full [&>button]:flex-1 [&>button]:justify-center"
                value={field.value}
                onChange={field.onChange}
                options={[
                  { value: "asset", label: t("parts.asset") },
                  { value: "liability", label: t("parts.liability") },
                ]}
              />
            )}
          />
        </Field>
        <Field label={t("parts.currency")} hint={part ? t("parts.currencyLocked") : t("parts.currencyHint")}>
          <Select {...form.register("currency")} disabled={!!part} data-cy="partCurrency">
            {(profile?.currencies ?? ["PLN"]).map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t("parts.icon")} hint={t("parts.iconHint")}>
          <Controller
            control={form.control}
            name="icon"
            render={({ field }) => {
              const AutoIcon = PART_ICONS[autoPartIconKey({ name, type, currency }, profile?.currency)];
              const tile = (selected: boolean) =>
                cn(
                  "grid aspect-square place-items-center rounded-[10px] border transition",
                  selected ? "border-accent bg-[color-mix(in_srgb,var(--accent)_14%,transparent)] text-accent" : "border-transparent text-muted hover:bg-panel-2 hover:text-text",
                );
              return (
                <div role="radiogroup" aria-label={t("parts.icon")} className="surface-2 grid grid-cols-8 gap-1 rounded-xl p-1.5">
                  <button type="button" role="radio" aria-checked={field.value === null} title={t("parts.iconAuto")} onClick={() => field.onChange(null)} className={cn(tile(field.value === null), "relative")}>
                    <AutoIcon className="size-[18px]" />
                    <span className="absolute -bottom-px text-[8.5px] font-semibold tracking-wide uppercase">{t("parts.iconAuto")}</span>
                  </button>
                  {PART_ICON_KEYS.map((key) => {
                    const Icon = PART_ICONS[key];
                    const label = t(`icons.${key}`);
                    return (
                      <button key={key} type="button" role="radio" aria-checked={field.value === key} aria-label={label} title={label} onClick={() => field.onChange(key)} className={tile(field.value === key)}>
                        <Icon className="size-[18px]" />
                      </button>
                    );
                  })}
                </div>
              );
            }}
          />
        </Field>
        <div className="surface-2 mt-5 rounded-xl p-3.5">
          <Switch label={t("parts.visible")} description={t("parts.visibleHint")} {...form.register("isVisible")} />
        </div>
        <button type="submit" hidden />
      </form>
    </Sheet>
  );
}
