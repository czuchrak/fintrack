import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { EyeOff, GripVertical, Landmark, Layers, Pencil, Plus, Trash2, Wallet } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { netWorthApi, queryKeys } from "@/api/endpoints";
import { useApiMutation, useNetWorth, useProfile } from "@/api/hooks";
import type { NetWorthPart, PartType } from "@/api/types";
import { MiniSpark } from "@/components/charts/MiniSpark";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { useConfirm } from "@/components/ui/confirm";
import { partIcon } from "@/components/ui/dynamic-icon";
import { EmptyState, InlineEmpty } from "@/components/ui/empty-state";
import { CurrencyTag } from "@/components/ui/field";
import { MenuItem, RowMenu } from "@/components/ui/menu";
import { PageHeader } from "@/components/ui/page-header";
import type { NetWorthModel } from "@/domain/netWorth";
import { fmtMoney, fmtNumber } from "@/lib/format";
import { useDocumentTitle } from "@/lib/useDocumentTitle";
import { alpha, cn } from "@/lib/utils";
import { PageError, PageLoading } from "@/features/common/PageState";
import { PartSheet } from "./PartSheet";

export default function PartsPage() {
  const { t } = useTranslation();
  useDocumentTitle(t("nav.parts"));
  const { data: model, isPending, isError, error, refetch } = useNetWorth();
  const [sheet, setSheet] = useState<{ open: boolean; part?: NetWorthPart; type: PartType; key: number }>({ open: false, type: "asset", key: 0 });
  const openSheet = (type: PartType, part?: NetWorthPart) => setSheet((s) => ({ open: true, part, type, key: s.key + 1 }));

  if (isPending) return <PageLoading />;
  if (isError) return <PageError error={error} onRetry={refetch} />;

  return (
    <>
      <PageHeader
        eyebrow={model.parts.length > 1 ? t("parts.eyebrow") : undefined}
        title={t("parts.title")}
        actions={
          model.parts.length > 0 && (
            <Button variant="primary" onClick={() => openSheet("asset")} data-cy="addPart">
              <Plus />
              {t("parts.add")}
            </Button>
          )
        }
      />
      {model.parts.length === 0 ? (
        <EmptyState
          icon={Layers}
          title={t("parts.empty.title")}
          actions={
            <>
              <Button variant="primary" onClick={() => openSheet("asset")} data-cy="addAsset">
                <Plus />
                {t("parts.addAsset")}
              </Button>
              <Button onClick={() => openSheet("liability")} data-cy="addLiability">
                <Plus />
                {t("parts.addLiability")}
              </Button>
            </>
          }
        >
          <p>
            <b className="text-text">{t("parts.empty.assetsTitle")}</b> {t("parts.empty.assets")}
          </p>
          <p className="mt-2">
            <b className="text-text">{t("parts.empty.liabilitiesTitle")}</b> {t("parts.empty.liabilities")}
          </p>
        </EmptyState>
      ) : (
        <PartsBoard model={model} onEdit={(p) => openSheet(p.type, p)} />
      )}
      {sheet.key > 0 && (
        <PartSheet key={sheet.key} open={sheet.open} part={sheet.part} defaultType={sheet.type} onOpenChange={(open) => setSheet((s) => ({ ...s, open }))} />
      )}
    </>
  );
}

function PartsBoard({ model, onEdit }: { model: NetWorthModel; onEdit: (p: NetWorthPart) => void }) {
  const { t } = useTranslation();
  const { data: profile } = useProfile();
  const [order, setOrder] = useState(() => model.parts.map((p) => p.id));
  useEffect(() => {
    setOrder(model.parts.map((p) => p.id));
  }, [model.parts]);
  const reorder = useApiMutation(netWorthApi.reorderParts, { invalidate: [queryKeys.netWorth] });
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));
  const byId = new Map(model.parts.map((p) => [p.id, p]));
  const ordered = order.map((id) => byId.get(id)).filter((p): p is NetWorthPart => !!p);

  const onDragEnd = (type: PartType) => (e: DragEndEvent) => {
    if (!e.over || e.active.id === e.over.id) return;
    const ids = ordered.filter((p) => p.type === type).map((p) => p.id);
    const moved = arrayMove(ids, ids.indexOf(String(e.active.id)), ids.indexOf(String(e.over.id)));
    let i = 0;
    const next = ordered.map((p) => (p.type === type ? moved[i++] : p.id));
    setOrder(next);
    reorder.mutate(next, { onError: () => setOrder(model.parts.map((p) => p.id)) });
  };

  return (
    <section className="grid grid-cols-1 gap-4 xl:grid-cols-2">
      {(["asset", "liability"] as const).map((type, idx) => {
        const parts = ordered.filter((p) => p.type === type);
        const total = type === "asset" ? (model.last?.assets ?? 0) : (model.last?.liabilities ?? 0);
        return (
          <Card key={type} index={idx}>
            <CardHeader
              icon={type === "asset" ? Wallet : Landmark}
              title={type === "asset" ? t("common.assets") : t("common.liabilities")}
              subtitle={`${t("parts.count", { count: parts.length })}${model.last ? ` · ${fmtMoney(total, profile?.currency)}` : ""}`}
            />
            {parts.length === 0 ? (
              <InlineEmpty icon={type === "asset" ? Wallet : Landmark}>{type === "asset" ? t("parts.noAssets") : t("parts.noLiabilities")}</InlineEmpty>
            ) : (
              <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd(type)}>
                <SortableContext items={parts.map((p) => p.id)} strategy={verticalListSortingStrategy}>
                  <div className="flex flex-col gap-2">
                    {parts.map((p) => (
                      <PartRow key={p.id} part={p} model={model} total={total} onEdit={() => onEdit(p)} />
                    ))}
                  </div>
                </SortableContext>
              </DndContext>
            )}
          </Card>
        );
      })}
    </section>
  );
}

function PartRow({ part, model, total, onEdit }: { part: NetWorthPart; model: NetWorthModel; total: number; onEdit: () => void }) {
  const { t } = useTranslation();
  const confirm = useConfirm();
  const { data: profile } = useProfile();
  const currency = profile?.currency ?? "PLN";
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: part.id });
  const remove = useApiMutation(netWorthApi.deletePart, { invalidate: [queryKeys.netWorth], success: t("parts.deleted") });
  const value = model.last?.pv[part.id];
  const color = model.partColor[part.id];
  const Icon = partIcon(part, currency);

  return (
    <div
      ref={setNodeRef}
      data-cy="partRow"
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn(
        "surface-2 grid cursor-pointer grid-cols-[20px_36px_minmax(0,1fr)_auto_auto] items-center gap-3 rounded-[14px] p-3 transition-shadow sm:grid-cols-[20px_36px_minmax(0,1fr)_auto_110px_auto]",
        isDragging && "relative z-10 shadow-[0_20px_40px_-12px_rgba(0,0,0,0.5)]",
        !part.isVisible && "opacity-60",
      )}
      onClick={onEdit}
    >
      <button
        type="button"
        className="cursor-grab touch-none text-faint hover:text-text active:cursor-grabbing"
        aria-label={t("parts.dragHandle", { name: part.name })}
        onClick={(e) => e.stopPropagation()}
        {...attributes}
        {...listeners}
      >
        <GripVertical className="size-4" />
      </button>
      <span className="grid size-9 place-items-center rounded-[11px]" style={{ background: alpha(color, 0.16), color }}>
        <Icon className="size-4" />
      </span>
      <div className="min-w-0">
        <div className="flex items-center gap-2 font-semibold">
          <span className="truncate" title={part.name}>{part.name}</span>
          <CurrencyTag>{part.currency}</CurrencyTag>
          {!part.isVisible && <EyeOff className="size-3.5 shrink-0 text-faint" aria-label={t("parts.hidden")} />}
        </div>
        <div className="mt-0.5 text-[12px] text-faint">
          {total && value ? `${fmtNumber((value.base / total) * 100, 1)}% ${part.type === "asset" ? t("parts.shareAssets") : t("parts.shareLiabilities")}` : t("parts.noValue")}
        </div>
      </div>
      <div className="text-right">
        <div className="num font-semibold">{fmtMoney(value?.value ?? 0, part.currency)}</div>
        {part.currency !== currency && value && <div className="num text-[12px] text-faint">{fmtMoney(value.base, currency)}</div>}
      </div>
      <div className="hidden sm:block">
        <MiniSpark values={model.entries.slice(-12).map((e) => e.pv[part.id]?.base ?? 0)} color={color} width={110} />
      </div>
      <RowMenu>
        <MenuItem onSelect={onEdit} data-cy="edit">
          <Pencil />
          {t("common.edit")}
        </MenuItem>
        <MenuItem
          danger
          data-cy="delete"
          onSelect={async () => {
            if (await confirm({ title: t("parts.deleteTitle", { name: part.name }), description: t("parts.deleteText") })) remove.mutate(part.id);
          }}
        >
          <Trash2 />
          {t("common.delete")}
        </MenuItem>
      </RowMenu>
    </div>
  );
}
