import { zodResolver } from "@hookform/resolvers/zod";
import { useMemo } from "react";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import { propertyApi, queryKeys } from "@/api/endpoints";
import { useApiMutation } from "@/api/hooks";
import type { PropertySummary } from "@/api/types";
import { Button } from "@/components/ui/button";
import { Field, Input, Switch } from "@/components/ui/field";
import { Sheet } from "@/components/ui/sheet";

export function PropertySheet({ open, onOpenChange, property }: { open: boolean; onOpenChange: (o: boolean) => void; property?: PropertySummary }) {
  const { t } = useTranslation();
  const schema = useMemo(
    () => z.object({ name: z.string().trim().min(1, t("validation.required")).max(40, t("validation.maxLength", { max: 40 })), isActive: z.boolean() }),
    [t],
  );
  const form = useForm<z.infer<typeof schema>>({ resolver: zodResolver(schema), defaultValues: { name: property?.name ?? "", isActive: property?.isActive ?? true } });
  const save = useApiMutation(propertyApi.save, {
    invalidate: [queryKeys.properties, queryKeys.profile, ...(property ? [queryKeys.property(property.id)] : [])],
    success: t("properties.saved"),
  });
  const onSubmit = form.handleSubmit((v) => save.mutate({ ...v, name: v.name.trim(), id: property?.id }, { onSuccess: () => onOpenChange(false) }));

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      eyebrow={property ? t("properties.edit") : t("properties.new")}
      title={property?.name ?? t("properties.newTitle")}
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
        <Field label={t("properties.name")} htmlFor="property-name" error={form.formState.errors.name?.message}>
          <Input id="property-name" autoFocus maxLength={40} placeholder={t("properties.namePlaceholder")} {...form.register("name")} invalid={!!form.formState.errors.name} />
        </Field>
        <div className="surface-2 mt-5 rounded-xl p-3.5">
          <Switch label={t("properties.active")} description={t("properties.activeHint")} {...form.register("isActive")} />
        </div>
        <button type="submit" hidden />
      </form>
    </Sheet>
  );
}
