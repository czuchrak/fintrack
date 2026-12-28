import { useTranslation } from "react-i18next";
import { Checkbox } from "@/components/ui/field";
import { PartIconTile } from "@/components/ui/part-icon-tile";
import type { NetWorthModel } from "@/domain/netWorth";

export function PartsPicker({ model, value, onChange, currency, disabled }: { model: NetWorthModel; value: string[]; onChange: (ids: string[]) => void; currency: string; disabled?: boolean }) {
  const { t } = useTranslation();
  return (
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
                    <PartIconTile part={p} color={model.partColor[p.id]} currency={currency} />
                    {p.name}
                  </span>
                }
                checked={value.includes(p.id)}
                disabled={disabled}
                onChange={(e) => onChange(e.target.checked ? [...value, p.id] : value.filter((id) => id !== p.id))}
              />
            ))}
          </div>
        );
      })}
    </div>
  );
}
