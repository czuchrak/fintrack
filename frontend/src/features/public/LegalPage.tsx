import { Info } from "lucide-react";
import { Fragment } from "react";
import { useTranslation } from "react-i18next";
import { currentLang } from "@/i18n";
import { useDocumentTitle } from "@/lib/useDocumentTitle";
import { LEGAL } from "./legal";
import { PublicLayout } from "./PublicLayout";

const withBrand = (text: string) =>
  text.split(/(fintrack\.app)/g).map((part, i) => (part === "fintrack.app" ? <strong key={i}>fintrack.app</strong> : <Fragment key={i}>{part}</Fragment>));

export default function LegalPage({ doc }: { doc: "terms" | "privacy" }) {
  const { t } = useTranslation();
  const content = LEGAL[doc][currentLang()];
  useDocumentTitle(content.title);
  return (
    <PublicLayout>
      <article className="prose-legal mx-auto max-w-[760px] px-4 py-12 sm:px-6">
        <h1 className="mb-2 text-[34px] font-[650]">{content.title}</h1>
        {currentLang() !== "pl" && (
          <p className="!mb-6 flex items-start gap-2 rounded-xl bg-panel-2 px-3.5 py-2.5 text-[13px]">
            <Info className="mt-0.5 size-4 shrink-0" />
            {t("legal.translationNote")}
          </p>
        )}
        {content.sections.map((s) => (
          <section key={s.title}>
            <h2>{s.title}</h2>
            {s.paragraphs.map((p, i) => (
              <p key={i}>{withBrand(p)}</p>
            ))}
          </section>
        ))}
      </article>
    </PublicLayout>
  );
}
