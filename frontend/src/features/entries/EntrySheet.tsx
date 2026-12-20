import { ChevronDown, EyeOff, Layers, Trash2, WandSparkles } from "lucide-react";
import { useMemo, useState, type KeyboardEvent } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { netWorthApi, queryKeys } from "@/api/endpoints";
import { useApiMutation, useNetWorth, useProfile } from "@/api/hooks";
import type { NetWorthPart } from "@/api/types";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm";
import { Delta } from "@/components/ui/delta";
import { PartIconTile } from "@/components/ui/part-icon-tile";
import { EmptyState } from "@/components/ui/empty-state";
import { CurrencyTag, Field, Input } from "@/components/ui/field";
import { MonthPicker } from "@/components/ui/month-picker";
import { Sheet } from "@/components/ui/sheet";
import { Spinner } from "@/components/ui/spinner";
import { rateFor, suggestedEntryYm, type Entry, type NetWorthModel } from "@/domain/netWorth";
import { fmtMoney, parseDecimal, toInputValue, ymLabel, ymLong } from "@/lib/format";
import { ymToIsoDate } from "@/lib/months";
import { cn } from "@/lib/utils";

const MAX_VALUE = 100_000_000;

export default function EntrySheet({ open, editYm, onOpenChange }: { open: boolean; editYm?: number; onOpenChange: (open: boolean) => void }) {
  const { t } = useTranslation();
  const { data: model, isPending } = useNetWorth();
  const close = () => onOpenChange(false);

  if (isPending || !model)
    return (
      <Sheet open={open} onOpenChange={onOpenChange} title={t("values.newEntry")}>
        <div className="grid h-40 place-items-center">
          <Spinner className="text-accent" />
        </div>
      </Sheet>
    );

  if (!model.parts.length)
    return (
      <Sheet open={open} onOpenChange={onOpenChange} title={t("values.newEntry")}>
        <EmptyState
          icon={Layers}
          title={t("dashboard.emptyParts.title")}
          className="border-0 bg-transparent shadow-none"
          actions={
            <Button variant="primary" asChild onClick={close}>
              <Link to="/networth/parts">{t("dashboard.emptyParts.action")}</Link>
            </Button>
          }
        >
          {t("dashboard.emptyParts.text")}
        </EmptyState>
      </Sheet>
    );

  return <EntryForm model={model} open={open} editYm={editYm} onOpenChange={onOpenChange} />;
}

function EntryForm({ model, open, editYm, onOpenChange }: { model: NetWorthModel; open: boolean; editYm?: number; onOpenChange: (o: boolean) => void }) {
  const { t } = useTranslation();
  const confirm = useConfirm();
  const { data: profile } = useProfile();
  const currency = profile?.currency ?? "PLN";
  const editing: Entry | undefined = editYm !== undefined ? model.byYm.get(editYm) : undefined;
  const source = editing ?? model.last;

  const [ym, setYm] = useState(() => editing?.ym ?? editYm ?? suggestedEntryYm(model));
  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(model.parts.map((p) => [p.id, source ? toInputValue(source.pv[p.id]?.value ?? 0) : ""])),
  );
  const [showHidden, setShowHidden] = useState(() => model.parts.some((p) => !p.isVisible && (editing?.pv[p.id]?.value ?? 0) !== 0));
  const [submitted, setSubmitted] = useState(false);

  const visible = model.parts.filter((p) => p.isVisible);
  const hidden = model.parts.filter((p) => !p.isVisible);
  const taken = useMemo(() => new Set(model.entries.map((e) => e.ym)), [model]);

  const rate = (p: NetWorthPart) => {
    if (p.currency === currency) return 1;
    if (editing) return editing.pv[p.id]?.rate ?? 1;
    const latest = model.rates.filter((r) => r.currency === p.currency).sort((a, b) => (a.date < b.date ? 1 : -1))[0];
    return latest ? rateFor(model.rates, p.currency, latest.date, currency) : (model.last?.pv[p.id]?.rate ?? 1);
  };

  const parsed = Object.fromEntries(model.parts.map((p) => [p.id, parseDecimal(values[p.id] ?? "")]));
  const errors: Record<string, string> = {};
  for (const p of model.parts) {
    const v = parsed[p.id];
    if (v !== null && Number.isNaN(v)) errors[p.id] = t("validation.number");
    else if (v !== null && Math.abs(v) > MAX_VALUE) errors[p.id] = t("validation.maxMillion", { max: MAX_VALUE / 1_000_000 });
  }
  const dateError = !editing && taken.has(ym) ? t("values.monthTaken") : undefined;
  const valid = !dateError && Object.keys(errors).length === 0;

  const net = model.parts.reduce((sum, p) => {
    const v = parsed[p.id];
    const base = (v === null || Number.isNaN(v) ? 0 : v) * rate(p);
    return sum + (p.type === "asset" ? base : -base);
  }, 0);
  const reference = editing ? model.byYm.get(editing.ym - 1) : model.entries.filter((e) => e.ym < ym).at(-1);

  const save = useApiMutation(netWorthApi.saveEntry, { invalidate: [queryKeys.netWorth, queryKeys.profile], success: t("values.saved") });
  const remove = useApiMutation(netWorthApi.deleteEntry, { invalidate: [queryKeys.netWorth, queryKeys.profile], success: t("values.deleted") });

  const submit = () => {
    setSubmitted(true);
    if (!valid) return;
    const partValues = Object.fromEntries(model.parts.map((p) => [p.id, parsed[p.id] ?? 0]));
    save.mutate({ id: editing?.id, date: ymToIsoDate(ym), partValues }, { onSuccess: () => onOpenChange(false) });
  };

  const onDelete = async () => {
    if (!editing) return;
    if (await confirm({ title: t("values.deleteTitle", { month: ymLong(editing.ym) }) })) remove.mutate(editing.id, { onSuccess: () => onOpenChange(false) });
  };

  const onKeyDown = (p: NetWorthPart) => (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
    e.preventDefault();
    const current = parsed[p.id];
    const step = e.shiftKey ? 1000 : 100;
    const next = (current === null || Number.isNaN(current) ? 0 : current) + (e.key === "ArrowUp" ? step : -step);
    setValues((v) => ({ ...v, [p.id]: toInputValue(next) }));
  };

  const renderPart = (p: NetWorthPart) => {
    const before = editing ? undefined : model.last?.pv[p.id]?.value;
    return (
      <Field
        key={p.id}
        htmlFor={`entry-${p.id}`}
        label={
          <>
            <PartIconTile part={p} color={model.partColor[p.id]} currency={currency} />
            <span className="truncate">{p.name}</span>
          </>
        }
        aside={before !== undefined ? <span className="num">{t("values.was", { value: fmtMoney(before, p.currency, 2) })}</span> : undefined}
        error={submitted || values[p.id] !== (source ? toInputValue(source.pv[p.id]?.value ?? 0) : "") ? errors[p.id] : undefined}
      >
        <Input
          id={`entry-${p.id}`}
          inputMode="decimal"
          autoComplete="off"
          className="num text-right"
          addon={<CurrencyTag>{p.currency}</CurrencyTag>}
          value={values[p.id] ?? ""}
          placeholder="0"
          invalid={!!errors[p.id]}
          onChange={(e) => setValues((v) => ({ ...v, [p.id]: e.target.value }))}
          onKeyDown={onKeyDown(p)}
        />
      </Field>
    );
  };

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      eyebrow={editing ? t("values.editEntry") : t("values.newEntry")}
      title={<span className="inline-block first-letter:uppercase">{ymLong(ym)}</span>}
      footer={
        <>
          <div className="mb-3 flex items-center justify-between gap-3">
            <div>
              <div className="text-[12px] text-muted">{t("values.newNetWorth")}</div>
              <div className="num text-[22px] font-semibold">{fmtMoney(net, currency, 2)}</div>
            </div>
            {reference && (
              <div className="text-right">
                <Delta value={net - reference.net} currency={currency} />
                <div className="mt-1 text-[11px] text-faint">{t("values.vs", { month: ymLabel(reference.ym) })}</div>
              </div>
            )}
          </div>
          <div className="flex gap-2.5">
            {editing && (
              <Button variant="danger" size="icon" onClick={onDelete} loading={remove.isPending} data-cy="delete" aria-label={t("common.delete")} title={t("common.delete")}>
                <Trash2 />
              </Button>
            )}
            <Button className="flex-1" onClick={() => onOpenChange(false)}>
              {t("common.cancel")}
            </Button>
            <Button variant="primary" className="flex-[2]" onClick={submit} loading={save.isPending} disabled={submitted && !valid} data-cy="save">
              {t("values.saveEntry")}
            </Button>
          </div>
        </>
      }
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        {!editing && source && (
          <div className="mb-4 flex gap-2.5 rounded-xl bg-panel-2 px-3 py-2.5 text-[12.5px] leading-snug text-muted">
            <WandSparkles className="mt-0.5 size-4 shrink-0" />
            <div>{t("values.copiedHint", { month: ymLabel(source.ym) })}</div>
          </div>
        )}
        <Field label={t("values.month")} error={dateError}>
          <MonthPicker value={ym} onChange={setYm} disabled={!!editing} taken={taken} invalid={!!dateError} />
        </Field>
        {(["asset", "liability"] as const).map((type) => {
          const parts = visible.filter((p) => p.type === type);
          if (!parts.length) return null;
          return (
            <div key={type}>
              <div className="nav-label !px-0">{type === "asset" ? t("common.assets") : t("common.liabilities")}</div>
              {parts.map(renderPart)}
            </div>
          );
        })}
        {hidden.length > 0 && (
          <div className="mt-2">
            <button type="button" onClick={() => setShowHidden(!showHidden)} className="flex w-full items-center gap-2 py-2 text-[12.5px] font-medium text-muted hover:text-text">
              <EyeOff className="size-4" />
              {t("values.hiddenParts", { count: hidden.length })}
              <ChevronDown className={cn("ml-auto size-4 transition-transform", showHidden && "rotate-180")} />
            </button>
            {showHidden ? hidden.map(renderPart) : <p className="text-[12px] text-faint">{t("values.hiddenKept")}</p>}
          </div>
        )}
        <button type="submit" hidden />
      </form>
    </Sheet>
  );
}
