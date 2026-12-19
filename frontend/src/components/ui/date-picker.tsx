import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { useMemo, useRef, useState, type KeyboardEvent } from "react";
import { useTranslation } from "react-i18next";
import { getLocale, monthLong } from "@/lib/format";
import { todayIso } from "@/lib/months";
import { cn } from "@/lib/utils";
import { PopoverContent, PopoverRoot, PopoverTrigger } from "./menu";

/* Dates are plain "YYYY-MM-DD" strings; all arithmetic happens in UTC so time zones and DST never shift a day. */
const pad = (n: number) => String(n).padStart(2, "0");
const isIsoDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s);
const toUtc = (iso: string) => new Date(`${iso}T00:00:00Z`);
const fromUtc = (d: Date) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
const addDays = (iso: string, n: number) => {
  const d = toUtc(iso);
  d.setUTCDate(d.getUTCDate() + n);
  return fromUtc(d);
};
const addMonths = (iso: string, n: number) => {
  const d = toUtc(iso);
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + n);
  const daysInMonth = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, daysInMonth));
  return fromUtc(d);
};
/** 0 = Monday … 6 = Sunday (European week). */
const weekdayIndex = (iso: string) => (toUtc(iso).getUTCDay() + 6) % 7;
const monthKey = (iso: string) => iso.slice(0, 7);
const clamp = (iso: string, min?: string, max?: string) => (min && iso < min ? min : max && iso > max ? max : iso);

/** Formats a "YYYY-MM-DD" date the way the app language writes it: 19.12.2026 (pl) or 19/12/2026 (en-GB). */
export const fmtIsoDate = (iso: string) =>
  new Intl.DateTimeFormat(getLocale(), { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "UTC" }).format(toUtc(iso));

function weekdayNames() {
  const fmt = new Intl.DateTimeFormat(getLocale(), { weekday: "short", timeZone: "UTC" });
  // 2024-01-01 was a Monday.
  return Array.from({ length: 7 }, (_, i) => fmt.format(new Date(Date.UTC(2024, 0, 1 + i))).replace(/\.$/, ""));
}

export function DatePicker({
  value,
  onChange,
  id,
  invalid,
  disabled,
  min,
  max,
  className,
}: {
  /** "YYYY-MM-DD" or "" when empty. */
  value: string;
  onChange: (iso: string) => void;
  id?: string;
  invalid?: boolean;
  disabled?: boolean;
  min?: string;
  max?: string;
  className?: string;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const today = todayIso();
  const [focused, setFocused] = useState(() => clamp(isIsoDate(value) ? value : today, min, max));
  const gridRef = useRef<HTMLDivElement>(null);
  const weekdays = useMemo(weekdayNames, [t]); // re-computed when the language changes

  const firstOfMonth = `${monthKey(focused)}-01`;
  const gridStart = addDays(firstOfMonth, -weekdayIndex(firstOfMonth));
  const days = Array.from({ length: 42 }, (_, i) => addDays(gridStart, i));
  const outOfRange = (iso: string) => (!!min && iso < min) || (!!max && iso > max);
  const [y, m] = focused.split("-").map(Number);

  const focusDay = (iso: string) => {
    const next = clamp(iso, min, max);
    setFocused(next);
    requestAnimationFrame(() => gridRef.current?.querySelector<HTMLButtonElement>(`[data-day="${next}"]`)?.focus());
  };

  const select = (iso: string) => {
    if (outOfRange(iso)) return;
    onChange(iso);
    setOpen(false);
  };

  const onGridKey = (e: KeyboardEvent) => {
    const moves: Record<string, () => string> = {
      ArrowLeft: () => addDays(focused, -1),
      ArrowRight: () => addDays(focused, 1),
      ArrowUp: () => addDays(focused, -7),
      ArrowDown: () => addDays(focused, 7),
      Home: () => addDays(focused, -weekdayIndex(focused)),
      End: () => addDays(focused, 6 - weekdayIndex(focused)),
      PageUp: () => (e.shiftKey ? addMonths(focused, -12) : addMonths(focused, -1)),
      PageDown: () => (e.shiftKey ? addMonths(focused, 12) : addMonths(focused, 1)),
    };
    const move = moves[e.key];
    if (move) {
      e.preventDefault();
      focusDay(move());
    }
  };

  const navButton = "grid size-8 place-items-center rounded-lg text-muted hover:bg-panel-2 disabled:opacity-30";

  return (
    <PopoverRoot
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (o) setFocused(clamp(isIsoDate(value) ? value : today, min, max));
      }}
    >
      <PopoverTrigger asChild disabled={disabled}>
        <button
          id={id}
          type="button"
          className={cn("field-control w-full justify-between text-left text-text disabled:text-muted", className)}
          data-invalid={invalid || undefined}
          aria-invalid={invalid || undefined}
        >
          {isIsoDate(value) ? (
            <span className="num">
              {fmtIsoDate(value)}
              <span className="ml-2 text-faint">{weekdays[weekdayIndex(value)]}</span>
            </span>
          ) : (
            <span className="text-faint">{t("datePicker.placeholder")}</span>
          )}
          <CalendarDays className="text-faint" />
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="w-[300px] p-3"
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          gridRef.current?.querySelector<HTMLButtonElement>(`[data-day="${focused}"]`)?.focus();
        }}
      >
        <div className="mb-2 flex items-center justify-between">
          <button type="button" className={navButton} onClick={() => focusDay(addMonths(focused, -1))} disabled={!!min && monthKey(focused) <= monthKey(min)} aria-label={t("datePicker.previousMonth")}>
            <ChevronLeft className="size-4" />
          </button>
          <span className="font-semibold first-letter:uppercase" aria-live="polite">
            {monthLong(m - 1)} <span className="num">{y}</span>
          </span>
          <button type="button" className={navButton} onClick={() => focusDay(addMonths(focused, 1))} disabled={!!max && monthKey(focused) >= monthKey(max)} aria-label={t("datePicker.nextMonth")}>
            <ChevronRight className="size-4" />
          </button>
        </div>

        <div className="grid grid-cols-7 pb-1 text-center text-[11px] font-medium text-faint uppercase">
          {weekdays.map((w, i) => (
            <span key={i} className={cn(i >= 5 && "text-neg/70")}>
              {w}
            </span>
          ))}
        </div>

        <div ref={gridRef} role="grid" aria-label={`${monthLong(m - 1)} ${y}`} className="grid grid-cols-7 gap-0.5" onKeyDown={onGridKey}>
          {days.map((iso) => {
            const inMonth = monthKey(iso) === monthKey(focused);
            const selected = iso === value;
            const isToday = iso === today;
            const disabledDay = outOfRange(iso);
            return (
              <button
                key={iso}
                type="button"
                role="gridcell"
                data-day={iso}
                tabIndex={iso === focused ? 0 : -1}
                disabled={disabledDay}
                aria-selected={selected}
                aria-current={isToday ? "date" : undefined}
                aria-label={fmtIsoDate(iso)}
                onClick={() => select(iso)}
                onFocus={() => setFocused(iso)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    select(iso);
                  }
                }}
                className={cn(
                  "num relative grid h-9 place-items-center rounded-[10px] text-[13px] transition outline-none disabled:opacity-25",
                  "focus-visible:ring-2 focus-visible:ring-accent/60",
                  selected ? "bg-accent font-semibold text-white" : "hover:bg-panel-2",
                  !selected && (inMonth ? "text-text" : "text-faint/60"),
                  isToday && !selected && "font-semibold text-accent ring-1 ring-accent/40 ring-inset",
                )}
              >
                {Number(iso.slice(8))}
              </button>
            );
          })}
        </div>

        <div className="mt-2 flex items-center justify-between border-t border-border pt-2">
          <span className="text-[11.5px] text-faint">{t("datePicker.keyboardHint")}</span>
          <button type="button" className="rounded-lg px-2.5 py-1 text-[12.5px] font-medium text-accent hover:bg-panel-2 disabled:opacity-30" disabled={outOfRange(today)} onClick={() => select(today)}>
            {t("datePicker.today")}
          </button>
        </div>
      </PopoverContent>
    </PopoverRoot>
  );
}

/** Parses typed 24-hour time ("9", "930", "0930", "9:30", "09.30") to "HH:MM"; null if it isn't a valid time. */
export function parseTime(input: string): string | null {
  const s = input.trim();
  let h: number, mm: number;
  if (/^\d{1,2}[:.]\d{0,2}$/.test(s)) [h, mm] = s.split(/[:.]/).map((x) => Number(x || 0));
  else if (/^\d{1,2}$/.test(s)) [h, mm] = [Number(s), 0];
  else if (/^\d{3,4}$/.test(s)) [h, mm] = [Number(s.slice(0, -2)), Number(s.slice(-2))];
  else return null;
  return h <= 23 && mm <= 59 ? `${pad(h)}:${pad(mm)}` : null;
}

/** 24-hour "HH:MM" text field; normalises what was typed on blur / Enter and reverts invalid input. */
function TimeInput({ value, onChange, invalid, disabled, ariaLabel }: { value: string; onChange: (hhmm: string) => void; invalid?: boolean; disabled?: boolean; ariaLabel: string }) {
  const [draft, setDraft] = useState<string | null>(null);
  const commit = () => {
    if (draft === null) return;
    const parsed = parseTime(draft);
    if (parsed) onChange(parsed);
    setDraft(null);
  };
  return (
    <input
      type="text"
      inputMode="numeric"
      autoComplete="off"
      aria-label={ariaLabel}
      disabled={disabled}
      className="field-control num w-[88px] text-center"
      data-invalid={invalid || undefined}
      value={draft ?? value}
      placeholder="00:00"
      maxLength={5}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), commit())}
    />
  );
}

/** Date + 24-hour time; value is "YYYY-MM-DDTHH:MM" (local time, like `datetime-local`). */
export function DateTimePicker({ value, onChange, id, invalid, disabled }: { value: string; onChange: (v: string) => void; id?: string; invalid?: boolean; disabled?: boolean }) {
  const { t } = useTranslation();
  const date = value.slice(0, 10);
  const time = value.slice(11, 16) || "00:00";
  return (
    <div className="flex gap-2">
      <DatePicker id={id} value={date} onChange={(d) => onChange(`${d}T${time}`)} invalid={invalid} disabled={disabled} />
      <TimeInput value={time} onChange={(hhmm) => onChange(`${date || todayIso()}T${hhmm}`)} invalid={invalid} disabled={disabled} ariaLabel={t("datePicker.time")} />
    </div>
  );
}
