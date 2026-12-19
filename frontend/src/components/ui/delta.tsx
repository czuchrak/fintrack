import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { fmtNumber, fmtPct, fmtSigned } from "@/lib/format";
import { cn } from "@/lib/utils";

export const toneClass = (v: number, invert = false) =>
  Math.abs(v) < 0.005 ? "text-muted" : (invert ? v < 0 : v > 0) ? "text-pos" : "text-neg";

export function Delta({
  value,
  invert = false,
  mode = "money",
  currency = "PLN",
  className,
}: {
  value: number;
  invert?: boolean;
  mode?: "money" | "pct" | "pp";
  currency?: string;
  className?: string;
}) {
  const { t } = useTranslation();
  const flat = Math.abs(value) < 0.005 || (mode !== "money" && Math.abs(value) < 0.00005);
  const good = invert ? value < 0 : value > 0;
  const Icon = flat ? Minus : value > 0 ? ArrowUpRight : ArrowDownRight;
  const text =
    mode === "pct"
      ? fmtPct(value)
      : mode === "pp"
        ? `${value > 0 ? "+" : value < 0 ? "−" : ""}${fmtNumber(Math.abs(value * 100), 1)}${t("common.pp")}`
        : fmtSigned(value, currency);
  return (
    <span
      className={cn(
        "inline-flex items-center gap-0.5 whitespace-nowrap rounded-full py-[3px] pr-2 pl-1.5 text-[12.5px] font-semibold",
        flat
          ? "bg-panel-2 text-muted"
          : good
            ? "bg-[color-mix(in_srgb,var(--pos)_13%,transparent)] text-pos"
            : "bg-[color-mix(in_srgb,var(--neg)_13%,transparent)] text-neg",
        className,
      )}
    >
      <Icon className="size-3.5" strokeWidth={2.2} />
      <span className="num">{text}</span>
    </span>
  );
}
