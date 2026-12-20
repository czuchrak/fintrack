import { zodResolver } from "@hookform/resolvers/zod";
import { Copy, Pencil, Plus, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import { adminApi, queryKeys } from "@/api/endpoints";
import { useAdminNotifications, useApiMutation } from "@/api/hooks";
import type { AdminNotification } from "@/api/types";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm";
import { DataTable } from "@/components/ui/data-table";
import { DateTimePicker } from "@/components/ui/date-picker";
import { Checkbox, Field, Input, Select } from "@/components/ui/field";
import { MenuItem, RowMenu } from "@/components/ui/menu";
import { Sheet } from "@/components/ui/sheet";
import { fmtDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { PageError, PageLoading } from "@/features/common/PageState";
import { AdminPageHeader } from "./AdminLayout";

const TYPES = ["maintenance", "update", "networthdata", "contact", "propertySettings"];
const URLS = [
  ["", "—"],
  ["https://github.com/czuchrak/fintrack/blob/main/CHANGELOG.md", "Changelog"],
  ["/networth/data", "/networth/data"],
  ["/contact", "/contact"],
  ["/settings", "/settings"],
];

const toLocalInput = (iso: string) => iso.slice(0, 16);
const nowLocal = () => {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
};

export default function NotificationsPage() {
  const { t } = useTranslation();
  const confirm = useConfirm();
  const { data, isPending, isError, error, refetch } = useAdminNotifications();
  const [sheet, setSheet] = useState<{ open: boolean; item?: AdminNotification; key: number }>({ open: false, key: 0 });
  const open = (item?: AdminNotification) => setSheet((s) => ({ open: true, item, key: s.key + 1 }));
  const invalidate = [queryKeys.admin.notifications];
  const duplicate = useApiMutation(adminApi.duplicateNotification, { invalidate, success: t("admin.notifications.duplicated") });
  const remove = useApiMutation(adminApi.deleteNotification, { invalidate, success: t("admin.notifications.deleted") });
  const now = new Date().toISOString();

  return (
    <>
      <AdminPageHeader
        title={t("admin.notifications.title")}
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
        <DataTable<AdminNotification>
          rows={data}
          rowKey={(r) => r.id}
          initialSort={{ key: "validUntil", desc: true }}
          columns={[
            { key: "type", header: t("admin.notifications.type"), cell: (r) => t(`notifications.types.${r.type}`, { defaultValue: r.type }), sortValue: (r) => r.type },
            { key: "message", header: t("admin.notifications.message"), cell: (r) => <span className="line-clamp-2">{r.message}</span>, className: "min-w-[240px]" },
            { key: "url", header: "Url", cell: (r) => <span className="font-mono text-[12px] text-muted">{r.url ? r.url.slice(0, 24) : "—"}</span> },
            { key: "validFrom", header: t("admin.notifications.validFrom"), cell: (r) => <span className={cn("whitespace-nowrap", r.validFrom > now ? "text-warn" : "text-pos")}>{fmtDateTime(r.validFrom)}</span>, sortValue: (r) => r.validFrom },
            { key: "validUntil", header: t("admin.notifications.validUntil"), cell: (r) => <span className={cn("whitespace-nowrap", r.validUntil < now ? "text-neg" : "text-pos")}>{fmtDateTime(r.validUntil)}</span>, sortValue: (r) => r.validUntil },
            { key: "isActive", header: t("admin.notifications.active"), cell: (r) => <span className={r.isActive ? "text-pos" : "text-muted"}>{r.isActive ? t("common.yes") : t("common.no")}</span>, sortValue: (r) => r.isActive },
            { key: "read", header: t("admin.notifications.read"), cell: (r) => <span className="num">{r.readCount}/{r.usersCount}</span>, sortValue: (r) => r.readCount, className: "text-right" },
            {
              key: "actions",
              header: "",
              cell: (r) => (
                <RowMenu>
                  <MenuItem onSelect={() => open(r)} data-cy="edit">
                    <Pencil />
                    {t("common.edit")}
                  </MenuItem>
                  <MenuItem onSelect={() => duplicate.mutate(r.id)} data-cy="duplicate">
                    <Copy />
                    {t("common.duplicate")}
                  </MenuItem>
                  <MenuItem danger data-cy="delete" onSelect={async () => (await confirm({ title: t("admin.notifications.deleteTitle") })) && remove.mutate(r.id)}>
                    <Trash2 />
                    {t("common.delete")}
                  </MenuItem>
                </RowMenu>
              ),
              className: "w-10",
            },
          ]}
        />
      )}
      {sheet.key > 0 && <NotificationSheet key={sheet.key} open={sheet.open} item={sheet.item} onOpenChange={(o) => setSheet((s) => ({ ...s, open: o }))} />}
    </>
  );
}

function NotificationSheet({ open, onOpenChange, item }: { open: boolean; onOpenChange: (o: boolean) => void; item?: AdminNotification }) {
  const { t } = useTranslation();
  const schema = useMemo(
    () =>
      z
        .object({
          type: z.string().min(1),
          message: z.string().trim().min(1, t("validation.required")).max(200, t("validation.maxLength", { max: 200 })),
          url: z.string(),
          validFrom: z.string().min(1, t("validation.required")),
          validUntil: z.string().min(1, t("validation.required")),
          isActive: z.boolean(),
        })
        .refine((v) => v.validUntil >= v.validFrom, { path: ["validUntil"], message: t("admin.notifications.untilAfterFrom") }),
    [t],
  );
  const form = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: {
      type: item?.type ?? "maintenance",
      message: item?.message ?? "",
      url: item?.url ?? "",
      validFrom: item ? toLocalInput(item.validFrom) : nowLocal(),
      validUntil: item ? toLocalInput(item.validUntil) : nowLocal(),
      isActive: item?.isActive ?? false,
    },
  });
  const save = useApiMutation(adminApi.saveNotification, { invalidate: [queryKeys.admin.notifications], success: t("admin.notifications.saved") });
  const onSubmit = form.handleSubmit((v) =>
    save.mutate({ ...v, id: item?.id, url: v.url || null, validFrom: `${v.validFrom}:00`, validUntil: `${v.validUntil}:00` }, { onSuccess: () => onOpenChange(false) }),
  );
  const errors = form.formState.errors;
  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={item ? t("admin.notifications.edit") : t("admin.notifications.new")}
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
        <Field label={t("admin.notifications.type")}>
          <Select {...form.register("type")} data-cy="notificationType">
            {TYPES.map((type) => (
              <option key={type} value={type}>
                {t(`notifications.types.${type}`)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t("admin.notifications.message")} htmlFor="n-message" error={errors.message?.message}>
          <Input id="n-message" maxLength={200} {...form.register("message")} invalid={!!errors.message} />
        </Field>
        <Field label="Url">
          <Select {...form.register("url")} data-cy="notificationUrl">
            {URLS.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
        </Field>
        <div className="grid gap-x-3 sm:grid-cols-2">
          <Field label={t("admin.notifications.validFrom")} htmlFor="n-from" error={errors.validFrom?.message}>
            <Controller control={form.control} name="validFrom" render={({ field }) => <DateTimePicker id="n-from" value={field.value} onChange={field.onChange} invalid={!!errors.validFrom} />} />
          </Field>
          <Field label={t("admin.notifications.validUntil")} htmlFor="n-until" error={errors.validUntil?.message}>
            <Controller control={form.control} name="validUntil" render={({ field }) => <DateTimePicker id="n-until" value={field.value} onChange={field.onChange} invalid={!!errors.validUntil} />} />
          </Field>
        </div>
        <Checkbox label={t("admin.notifications.active")} {...form.register("isActive")} />
        <button type="submit" hidden />
      </form>
    </Sheet>
  );
}
