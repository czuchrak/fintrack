import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import { pl } from "./pl";
import { en } from "./en";

export const LANGUAGES = {
  pl: { label: "Polski", locale: "pl-PL" },
  en: { label: "English", locale: "en-GB" },
} as const;
export type Lang = keyof typeof LANGUAGES;

const LANG_KEY = "ft-lang";

function readStoredLanguage(): Lang {
  try {
    return globalThis.localStorage?.getItem(LANG_KEY) === "en" ? "en" : "pl";
  } catch {
    return "pl";
  }
}

void i18n.use(initReactI18next).init({
  resources: { pl: { translation: pl }, en: { translation: en } },
  lng: readStoredLanguage(),
  fallbackLng: "pl",
  interpolation: { escapeValue: false },
});

export const currentLang = (): Lang => (i18n.language === "en" ? "en" : "pl");

export async function setLanguage(lang: Lang) {
  try {
    localStorage.setItem(LANG_KEY, lang);
  } catch {
    /* storage unavailable */
  }
  document.documentElement.lang = lang;
  await i18n.changeLanguage(lang);
}

export default i18n;
