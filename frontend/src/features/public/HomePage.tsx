import {
  ArrowRight, BrainCircuit, CalendarDays, ChartArea, Eye, Gem, Info, Landmark, Layers, ShieldCheck, Sparkles, Table2, Target, Wallet, Zap, type LucideIcon,
} from "lucide-react";
import type { ReactNode } from "react";
import { Trans, useTranslation } from "react-i18next";
import { Link } from "react-router";
import { MiniSpark } from "@/components/charts/MiniSpark";
import { Button } from "@/components/ui/button";
import { IconTile } from "@/components/ui/card";
import { Delta } from "@/components/ui/delta";
import { GithubIcon } from "@/components/ui/logo";
import { Progress } from "@/components/ui/progress";
import { env } from "@/config/env";
import { fmtMoney, fmtNumber } from "@/lib/format";
import { useDocumentTitle } from "@/lib/useDocumentTitle";
import { PublicLayout } from "./PublicLayout";

const PREVIEW_SERIES = [92, 95, 94, 98, 101, 99, 104, 108, 107, 111, 115, 114, 118, 121, 125, 124, 129, 133, 131, 136, 139, 143, 146, 150].map((v) => v * 1000);

function RotatingWord() {
  const { t } = useTranslation();
  const words = [
    { text: t("home.hero.words.assets"), color: "var(--pos)" },
    { text: t("home.hero.words.liabilities"), color: "var(--neg)" },
    { text: t("home.hero.words.net"), color: "var(--accent)" },
  ];
  return (
    <span className="relative inline-flex h-[1.15em] overflow-hidden align-bottom">
      <span className="flex flex-col animate-[word_7.5s_var(--ease-out-soft)_infinite]">
        {words.map((w) => (
          <span key={w.text} className="h-[1.15em] leading-[1.15em]" style={{ color: w.color }}>
            {w.text}
          </span>
        ))}
      </span>
    </span>
  );
}

function ProductPreview() {
  const { t } = useTranslation();
  return (
    <div className="relative mx-auto w-full max-w-[520px]">
      <div className="pointer-events-none absolute -inset-10 bg-[radial-gradient(closest-side,color-mix(in_srgb,var(--accent)_25%,transparent),transparent)]" />
      <div className="card relative overflow-hidden p-5 animate-rise">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-2 text-[14px] font-semibold">
            <Gem className="size-4 text-muted" />
            {t("common.netWorth")}
          </span>
          <Delta value={4120} />
        </div>
        <div className="num mt-1 text-[40px] font-semibold tracking-[-0.05em]">
          {fmtNumber(150_240)}
          <span className="ml-1.5 text-[18px] text-muted">{t("common.currencyShort")}</span>
        </div>
        <div className="-mx-1 mt-1">
          <MiniSpark values={PREVIEW_SERIES} color="var(--accent)" width={470} height={90} />
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2">
          {[
            [t("common.monthsShort", { count: 1 }), "+4 120"],
            [t("common.monthsShort", { count: 12 }), "+38 900"],
            [t("common.monthsShort", { count: 24 }), "+58 300"],
          ].map(([label, value]) => (
            <div key={label} className="surface-2 rounded-xl px-3 py-2">
              <div className="text-[11px] text-muted">{label}</div>
              <div className="num text-[13px] font-semibold text-pos">{value}</div>
            </div>
          ))}
        </div>
      </div>
      <div className="card absolute -bottom-10 -left-4 hidden w-[230px] p-4 animate-rise [animation-delay:200ms] sm:block">
        <div className="flex items-center gap-2 text-[13px] font-semibold">
          <Target className="size-4 text-muted" />
          {t("home.preview.goal")}
        </div>
        <Progress value={0.62} color="var(--pos)" className="mt-3" />
        <div className="mt-1.5 flex justify-between text-[11.5px] text-muted">
          <span className="num">{fmtMoney(62_000)}</span>
          <span>62%</span>
        </div>
      </div>
      <div className="card absolute -top-6 -right-3 hidden w-[200px] p-3.5 animate-rise [animation-delay:350ms] md:block">
        <div className="text-[12px] text-muted">{t("dashboard.debtRatio")}</div>
        <div className="num text-[22px] font-semibold">22,5%</div>
        <Delta value={-0.034} mode="pp" invert />
      </div>
    </div>
  );
}

function Feature({ icon, color, title, children }: { icon: LucideIcon; color: string; title: string; children: ReactNode }) {
  return (
    <div className="card card-anim">
      <IconTile icon={icon} color={color} className="mb-4 size-10" />
      <h3 className="text-[17px] font-semibold">{title}</h3>
      <p className="mt-2 text-[13.5px] leading-relaxed text-muted">{children}</p>
    </div>
  );
}

export default function HomePage() {
  const { t } = useTranslation();
  useDocumentTitle(undefined);
  const steps: { icon: LucideIcon; key: string }[] = [
    { icon: Layers, key: "parts" },
    { icon: Table2, key: "values" },
    { icon: Target, key: "goals" },
    { icon: ChartArea, key: "overview" },
  ];

  return (
    <PublicLayout>
      {env.testApp && (
        <div className="border-b border-[color-mix(in_srgb,var(--info)_30%,transparent)] bg-[color-mix(in_srgb,var(--info)_10%,transparent)] px-4 py-2.5 text-center text-[13px]">
          <Info className="mr-1.5 inline size-4 align-[-3px] text-info" />
          <Trans i18nKey="home.testEnv" components={{ a: <a href={env.productionUrl} className="font-semibold underline" /> }} />
        </div>
      )}

      <section className="mx-auto grid max-w-[1200px] items-center gap-14 px-4 pt-14 pb-20 sm:px-6 lg:grid-cols-[1.05fr_1fr] lg:pt-20">
        <div className="animate-rise">
          <span className="inline-flex items-center gap-2 rounded-full border border-border bg-panel px-3 py-1 text-[12.5px] font-medium text-muted">
            <Sparkles className="size-3.5 text-accent" />
            {t("home.hero.badge")}
          </span>
          <h1 className="mt-5 text-[38px] leading-[1.1] font-[650] tracking-[-0.04em] sm:text-[54px]">
            {t("home.hero.title")} <RotatingWord />
          </h1>
          <p className="mt-4 max-w-xl text-[17px] leading-relaxed text-muted">{t("home.hero.subtitle")}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button variant="primary" size="lg" asChild>
              <Link to="/register">
                {t("home.createAccount")}
                <ArrowRight />
              </Link>
            </Button>
            <Button size="lg" asChild>
              <a href={env.demoUrl}>{t("home.seeDemo")}</a>
            </Button>
            <Button size="lg" variant="ghost" asChild>
              <a href={env.githubUrl} target="_blank" rel="noopener noreferrer">
                <GithubIcon />
                {t("home.github")}
              </a>
            </Button>
          </div>
          <div className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-[13px] text-muted">
            {[ShieldCheck, Zap, CalendarDays].map((Icon, i) => (
              <span key={i} className="flex items-center gap-2">
                <Icon className="size-4 text-pos" />
                {t(`home.hero.points.${i}`)}
              </span>
            ))}
          </div>
        </div>
        <ProductPreview />
      </section>

      <section className="mx-auto max-w-[1200px] px-4 py-16 sm:px-6">
        <h2 className="text-center text-[28px] font-[650] sm:text-[36px]">
          {t("common.netWorth")} = <span className="text-pos">{t("common.assets")}</span> − <span className="text-neg">{t("common.liabilities")}</span>
        </h2>
        <div className="mt-10 grid gap-4 md:grid-cols-3">
          <Feature icon={Gem} color="var(--accent)" title={t("common.netWorth")}>
            {t("home.explain.net")}
          </Feature>
          <Feature icon={Wallet} color="var(--pos)" title={t("common.assets")}>
            {t("home.explain.assets")}
          </Feature>
          <Feature icon={Landmark} color="var(--neg)" title={t("common.liabilities")}>
            {t("home.explain.liabilities")}
          </Feature>
        </div>
      </section>

      <section className="mx-auto max-w-[1200px] px-4 py-16 sm:px-6">
        <h2 className="text-center text-[28px] font-[650] sm:text-[36px]">{t("home.how.title")}</h2>
        <p className="mx-auto mt-3 max-w-2xl text-center text-muted">{t("home.how.subtitle")}</p>
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map(({ icon, key }, i) => (
            <div key={key} className="card card-anim relative" style={{ ["--i" as string]: i }}>
              <span className="num absolute top-5 right-5 text-[13px] font-semibold text-faint">0{i + 1}</span>
              <IconTile icon={icon} color="var(--accent)" className="mb-4 size-10" />
              <h3 className="text-[16px] font-semibold">{t(`home.how.${key}.title`)}</h3>
              <p className="mt-2 text-[13.5px] leading-relaxed text-muted">{t(`home.how.${key}.text`)}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-[1200px] px-4 py-16 sm:px-6">
        <h2 className="text-center text-[28px] font-[650] sm:text-[36px]">{t("home.why.title")}</h2>
        <div className="mt-10 grid gap-4 md:grid-cols-3">
          <Feature icon={BrainCircuit} color="var(--info)" title={t("home.why.knowledge.title")}>
            {t("home.why.knowledge.text")}
          </Feature>
          <Feature icon={Eye} color="var(--accent)" title={t("home.why.awareness.title")}>
            {t("home.why.awareness.text")}
          </Feature>
          <Feature icon={Zap} color="var(--warn)" title={t("home.why.reaction.title")}>
            {t("home.why.reaction.text")}
          </Feature>
        </div>
      </section>

      <section className="mx-auto max-w-[1200px] px-4 pt-8 pb-20 sm:px-6">
        <div className="card relative overflow-hidden px-6 py-12 text-center sm:px-12">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(600px_200px_at_50%_0%,color-mix(in_srgb,var(--accent)_20%,transparent),transparent)]" />
          <h2 className="relative text-[26px] font-[650] sm:text-[32px]">{t("home.cta.title")}</h2>
          <p className="relative mx-auto mt-3 max-w-xl text-muted">{t("home.cta.text")}</p>
          <div className="relative mt-7 flex flex-wrap justify-center gap-3">
            <Button size="lg" asChild>
              <a href={env.demoUrl}>{t("home.demo")}</a>
            </Button>
            <Button variant="primary" size="lg" asChild>
              <Link to="/register">{t("home.createAccount")}</Link>
            </Button>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
