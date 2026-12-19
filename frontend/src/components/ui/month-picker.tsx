import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { monthNames, ymLong } from "@/lib/format";
import { monthOf, yearOf } from "@/lib/months";
import { cn } from "@/lib/utils";
import { PopoverContent, PopoverRoot, PopoverTrigger } from "./menu";

export function MonthPicker({
  value,
  onChange,
  disabled,
  min,
  max,
  taken,
  invalid,
  id,
}: {
  value: number;
  onChange: (ym: number) => void;
  disabled?: boolean;
  min?: number;
  max?: number;
  /** Months that already have data; still selectable but marked. */
  taken?: Set<number>;
  invalid?: boolean;
  id?: string;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [year, setYear] = useState(yearOf(value));
  const months = monthNames("short");
  const minYear = min !== undefined ? yearOf(min) : 1990;
  const maxYear = max !== undefined ? yearOf(max) : 2099;

  return (
    <PopoverRoot
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (o) setYear(yearOf(value));
      }}
    >
      <PopoverTrigger asChild disabled={disabled}>
        <button id={id} type="button" className="field-control w-full justify-between text-left text-text disabled:text-muted" data-invalid={invalid || undefined}>
          <span className="first-letter:uppercase">{ymLong(value)}</span>
          <CalendarDays className="text-faint" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-[280px] p-3">
        <div className="mb-2 flex items-center justify-between">
          <button type="button" className="grid size-8 place-items-center rounded-lg text-muted hover:bg-panel-2 disabled:opacity-30" onClick={() => setYear(year - 1)} disabled={year <= minYear} aria-label={t("common.previous")}>
            <ChevronLeft className="size-4" />
          </button>
          <span className="num font-semibold">{year}</span>
          <button type="button" className="grid size-8 place-items-center rounded-lg text-muted hover:bg-panel-2 disabled:opacity-30" onClick={() => setYear(year + 1)} disabled={year >= maxYear} aria-label={t("common.next")}>
            <ChevronRight className="size-4" />
          </button>
        </div>
        <div className="grid grid-cols-3 gap-1">
          {months.map((name, m) => {
            const ym = year * 12 + m;
            const outOfRange = (min !== undefined && ym < min) || (max !== undefined && ym > max);
            const selected = ym === value;
            return (
              <button
                key={m}
                type="button"
                disabled={outOfRange}
                onClick={() => {
                  onChange(ym);
                  setOpen(false);
                }}
                className={cn(
                  "relative rounded-[10px] py-2 text-[13px] capitalize transition disabled:opacity-30",
                  selected ? "bg-accent font-semibold text-white" : "text-text hover:bg-panel-2",
                )}
              >
                {name}
                {taken?.has(ym) && !selected && <span className="absolute top-1.5 right-2 size-1.5 rounded-full bg-accent" />}
              </button>
            );
          })}
        </div>
        {taken && taken.size > 0 && <p className="mt-2 flex items-center gap-1.5 text-[11.5px] text-faint"><span className="size-1.5 rounded-full bg-accent" />{t("common.monthHasEntry")}</p>}
      </PopoverContent>
    </PopoverRoot>
  );
}

export const isSameMonth = (a: number, b: number) => yearOf(a) === yearOf(b) && monthOf(a) === monthOf(b);
