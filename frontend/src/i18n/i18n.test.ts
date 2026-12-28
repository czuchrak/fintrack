import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { pl } from "./pl";
import { en } from "./en";

type Tree = { [k: string]: string | Tree };
const flatten = (tree: Tree, prefix = ""): Record<string, string> =>
  Object.entries(tree).reduce<Record<string, string>>((acc, [k, v]) => {
    const key = prefix ? `${prefix}.${k}` : k;
    return typeof v === "string" ? { ...acc, [key]: v } : { ...acc, ...flatten(v, key) };
  }, {});
const normalize = (key: string) => key.replace(/_(zero|one|two|few|many|other)$/, "");
const plKeys = flatten(pl as Tree);
const enKeys = flatten(en as Tree);
const has = (keys: Record<string, string>, key: string) => Object.keys(keys).some((k) => normalize(k) === key);

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return name === "i18n" ? [] : sourceFiles(path);
    return /\.tsx?$/.test(name) && !name.endsWith(".test.ts") ? [path] : [];
  });
}

const usedKeys = new Set<string>();
for (const file of sourceFiles(join(process.cwd(), "src"))) {
  const text = readFileSync(file, "utf8");
  for (const m of text.matchAll(/(?:\bt\(|i18n\.t\(|i18nKey=\{?|labelKey: )\s*"([a-zA-Z0-9_.-]+)"/g)) usedKeys.add(m[1]);
  for (const m of text.matchAll(/\?\s*"((?:dashboard|errors)\.[a-zA-Z0-9_.]+)"\s*:\s*"((?:dashboard|errors)\.[a-zA-Z0-9_.]+)"/g)) {
    usedKeys.add(m[1]);
    usedKeys.add(m[2]);
  }
}

const dynamicKeys = [
  ...["maintenance", "update", "networthdata", "contact", "propertySettings", "default"].map((t) => `notifications.types.${t}`),
  ...["parts", "values", "goals", "overview"].flatMap((k) => [`home.how.${k}.title`, `home.how.${k}.text`]),
  ...[0, 1, 2].map((i) => `home.hero.points.${i}`),
  ...["logs", "notifications", "users", "categories", "rates"].flatMap((k) => [`admin.${k}.title`, `admin.${k}.description`]),
  ...["partsAdded", "entriesAdded", "propertiesAdded", "propertyTransactionsAdded"].map((k) => `settings.import.${k}`),
  ...["coast", "lean", "barista", "classic", "fat"].flatMap((k) => [`fire.targets.${k}`, `fire.descriptions.${k}`, `fire.when.${k}`]),
  "auth.errors.invalid-email",
  "auth.errors.too-many-requests",
];

describe("dictionaries", () => {
  it("have the same keys in Polish and English (ignoring plural forms and category names)", () => {
    const set = (keys: Record<string, string>) => new Set(Object.keys(keys).map(normalize).filter((k) => !k.startsWith("categories.")));
    expect([...set(enKeys)].filter((k) => !set(plKeys).has(k))).toEqual([]);
    expect([...set(plKeys)].filter((k) => !set(enKeys).has(k))).toEqual([]);
  });

  it("contain every key used in the source code", () => {
    expect(usedKeys.size).toBeGreaterThan(300);
    const missing = [...usedKeys, ...dynamicKeys].filter((k) => !has(plKeys, k) || !has(enKeys, k));
    expect(missing).toEqual([]);
  });

  it("translate every property category type used by the backend seed", () => {
    const types = ["buy", "sell", "rent", "mortgage", "electricity", "gas", "water", "heat", "internetTv", "garbage", "insurance", "propertyTax", "tax", "rentalIncome", "otherIncome", "otherCost", "management", "service", "renovation", "equipment", "formalities", "garage", "security", "reviews"];
    expect(types.filter((t) => !enKeys[`categories.${t}`])).toEqual([]);
  });

  it("keep the Polish texts the Cypress E2E suite relies on", () => {
    const values = new Set(Object.values(plKeys));
    for (const text of [
      "Zaloguj się", "Utwórz konto", "Regulamin", "Polityka prywatności", "Zarejestruj się", "Utwórz je teraz", "Wyloguj", "Logowanie",
      "Zresetuj hasło", "Wróć na stronę logowania", "Ustawienia", "Zapisz", "Kontakt", "Wyślij", "Chcę usunąć konto", "Usuń konto", "Administracja",
      "Adres e-mail jest wymagany", "Nieprawidłowy adres e-mail", "Hasło jest wymagane", "Niepoprawne hasło", "Użytkownik nie istnieje",
      "To pole jest wymagane", "Hasła nie są identyczne", "Hasło zostało zmienione", "Wiadomość została wysłana.",
    ]) expect(values, text).toContain(text);
    expect(plKeys["auth.passwordTooShort"]).toContain("Hasło jest za krótkie");
    expect(plKeys["auth.emailInUse"]).toContain("Konto z tym adresem email");
    expect(plKeys["auth.resetSent"]).toContain("Link do zresetowania hasła");
    expect(plKeys["auth.acceptTerms"]).toContain("Politykę");
  });
});
