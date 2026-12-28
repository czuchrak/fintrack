import { Info } from "lucide-react";
import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { PopoverContent, PopoverRoot, PopoverTrigger } from "@/components/ui/menu";
import { FIRE_TARGETS } from "@/domain/fire";
import { fmtMoney, fmtNumber } from "@/lib/format";
import { FIRE_ICONS } from "./FireCard";

const EXAMPLE_NEED = 6000;
const EXAMPLE_RATE = 3.5;
const CLOSE_DELAY = 250;

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-3.5">
      <h4 className="font-semibold">{title}</h4>
      <div className="mt-1 text-muted">{children}</div>
    </section>
  );
}

/** FIRE basics for beginners. Opens on hover with a mouse; a click or tap keeps it open. */
export function FireGuide({ currency }: { currency: string }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const pinned = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const change = (value: boolean, pin: boolean) => {
    clearTimeout(timer.current);
    pinned.current = pin;
    setOpen(value);
  };
  const hover = {
    onPointerEnter: (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      clearTimeout(timer.current);
      setOpen(true);
    },
    onPointerLeave: (e: PointerEvent) => {
      if (e.pointerType === "mouse" && !pinned.current) timer.current = setTimeout(() => setOpen(false), CLOSE_DELAY);
    },
  };

  return (
    <PopoverRoot open={open} onOpenChange={(o) => !o && change(false, false)}>
      <PopoverTrigger asChild>
        <button
          type="button"
          data-cy="fireGuide"
          className="mb-4 inline-flex items-center gap-2 text-[13px] font-medium text-accent hover:underline"
          {...hover}
          onClick={(e) => {
            // Replaces the default toggle, which would close a guide that hovering has just opened.
            e.preventDefault();
            change(!pinned.current, !pinned.current);
          }}
        >
          <Info className="size-4" />
          {t("fire.guide.button")}
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        collisionPadding={12}
        aria-label={t("fire.guide.button")}
        data-cy="fireGuideContent"
        className="max-h-[min(560px,var(--radix-popover-content-available-height))] w-[min(400px,calc(100vw-24px))] overflow-y-auto overscroll-contain p-4 text-[13px] leading-relaxed"
        onOpenAutoFocus={(e) => !pinned.current && e.preventDefault()}
        {...hover}
      >
        <h3 className="text-[15px] font-semibold">{t("fire.guide.title")}</h3>
        <p className="mt-1 text-muted">{t("fire.guide.intro")}</p>
        <Section title={t("fire.guide.numberTitle")}>
          <p>{t("fire.guide.number")}</p>
          <p className="num mt-2 rounded-lg bg-panel-2 px-3 py-2 text-text">
            {fmtMoney(EXAMPLE_NEED, currency)} × 12 ÷ {fmtNumber(EXAMPLE_RATE, 1)}% ≈ <b>{fmtMoney((EXAMPLE_NEED * 12 * 100) / EXAMPLE_RATE, currency)}</b>
          </p>
        </Section>
        <Section title={t("fire.guide.rateTitle")}>{t("fire.guide.rate")}</Section>
        <Section title={t("fire.guide.typesTitle")}>
          <ul className="mt-1.5 flex flex-col gap-1.5">
            {FIRE_TARGETS.map((target) => {
              const Icon = FIRE_ICONS[target];
              return (
                <li key={target} className="flex gap-2">
                  <Icon className="mt-[3px] size-3.5 shrink-0 text-accent" />
                  <span>
                    <b className="text-text">{t(`fire.targets.${target}`)}</b>: {t(`fire.descriptions.${target}`)}
                  </span>
                </li>
              );
            })}
          </ul>
        </Section>
        <Section title={t("fire.guide.startTitle")}>{t("fire.guide.start")}</Section>
        <Section title={t("fire.guide.cautionTitle")}>{t("fire.guide.caution")}</Section>
      </PopoverContent>
    </PopoverRoot>
  );
}
