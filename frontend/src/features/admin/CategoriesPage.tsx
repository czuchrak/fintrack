import { zodResolver } from "@hookform/resolvers/zod";
import { Pencil, Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import { adminApi, queryKeys } from "@/api/endpoints";
import { useAdminCategories, useApiMutation } from "@/api/hooks";
import type { PropertyCategory } from "@/api/types";
import { Button } from "@/components/ui/button";
import { DataTable } from "@/components/ui/data-table";
import { categoryIcon } from "@/components/ui/dynamic-icon";
import { Checkbox, Field, Input } from "@/components/ui/field";
import { Sheet } from "@/components/ui/sheet";
import { PageError, PageLoading } from "@/features/common/PageState";
import { categoryName } from "@/features/properties/categories";
import { AdminPageHeader } from "./AdminLayout";

export default function CategoriesPage() {
  const { t } = useTranslation();
  const { data, isPending, isError, error, refetch } = useAdminCategories();
  const [sheet, setSheet] = useState<{ open: boolean; item?: PropertyCategory; key: number }>({ open: false, key: 0 });
  const open = (item?: PropertyCategory) => setSheet((s) => ({ open: true, item, key: s.key + 1 }));
  return (
    <>
      <AdminPageHeader
        title={t("admin.categories.title")}
        actions={
          <Button variant="primary" onClick={() => open()} data-cy="add">
            <Plus />
            {t("common.add")}
          </Button>
        }
      />
      {isPending ? (
        <PageLoading />
      ) : isError ? (
        <PageError error={error} onRetry={refetch} />
      ) : (
        <DataTable<PropertyCategory>
          rows={data}
          rowKey={(r) => r.id}
          initialSort={{ key: "name" }}
          pageSize={50}
          columns={[
            {
              key: "name",
              header: t("admin.categories.name"),
              cell: (r) => {
                const Icon = categoryIcon(r.type);
                return (
                  <span className="flex items-center gap-2">
                    <Icon className="size-4 text-faint" />
                    {r.name}
                    {categoryName(r) !== r.name && <span className="text-faint">· {categoryName(r)}</span>}
                  </span>
                );
              },
              sortValue: (r) => r.name,
            },
            { key: "type", header: t("admin.categories.type"), cell: (r) => <span className="font-mono text-[12px]">{r.type}</span>, sortValue: (r) => r.type },
            { key: "isCost", header: t("admin.categories.kind"), cell: (r) => <span className={r.isCost ? "text-neg" : "text-pos"}>{r.isCost ? t("admin.categories.cost") : t("admin.categories.income")}</span>, sortValue: (r) => r.isCost },
            { key: "count", header: t("admin.categories.count"), cell: (r) => <span className="num">{r.count ?? 0}</span>, sortValue: (r) => r.count ?? 0, className: "text-right" },
            {
              key: "edit",
              header: "",
              cell: (r) => (
                <Button size="iconSm" variant="ghost" onClick={() => open(r)} aria-label={t("common.edit")} data-cy="edit">
                  <Pencil />
                </Button>
              ),
              className: "w-10",
            },
          ]}
        />
      )}
      {sheet.key > 0 && <CategorySheet key={sheet.key} open={sheet.open} item={sheet.item} onOpenChange={(o) => setSheet((s) => ({ ...s, open: o }))} />}
    </>
  );
}

function CategorySheet({ open, onOpenChange, item }: { open: boolean; onOpenChange: (o: boolean) => void; item?: PropertyCategory }) {
  const { t } = useTranslation();
  const schema = useMemo(
    () =>
      z.object({
        name: z.string().trim().min(1, t("validation.required")).max(50, t("validation.maxLength", { max: 50 })),
        type: z.string().trim().min(1, t("validation.required")).max(20, t("validation.maxLength", { max: 20 })),
        isCost: z.boolean(),
      }),
    [t],
  );
  const form = useForm<z.infer<typeof schema>>({ resolver: zodResolver(schema), defaultValues: { name: item?.name ?? "", type: item?.type ?? "", isCost: item?.isCost ?? false } });
  const save = useApiMutation(adminApi.saveCategory, { invalidate: [queryKeys.admin.categories], success: t("admin.categories.saved") });
  const onSubmit = form.handleSubmit((v) => save.mutate({ ...v, id: item?.id }, { onSuccess: () => onOpenChange(false) }));
  const errors = form.formState.errors;
  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={item ? t("admin.categories.edit") : t("admin.categories.new")}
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
        <Field label={t("admin.categories.name")} htmlFor="c-name" error={errors.name?.message}>
          <Input id="c-name" maxLength={50} {...form.register("name")} invalid={!!errors.name} />
        </Field>
        <Field label={t("admin.categories.type")} htmlFor="c-type" error={errors.type?.message} hint={t("admin.categories.typeHint")}>
          <Input id="c-type" maxLength={20} className="font-mono" {...form.register("type")} invalid={!!errors.type} />
        </Field>
        <Checkbox label={t("admin.categories.cost")} {...form.register("isCost")} />
        <button type="submit" hidden />
      </form>
    </Sheet>
  );
}
