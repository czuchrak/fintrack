import type { PropertyCategory } from "@/api/types";
import i18n, { currentLang } from "@/i18n";

/** Category names come from the backend in Polish; other languages translate them by their stable `type`. */
export function categoryName(c: Pick<PropertyCategory, "name" | "type">) {
  if (currentLang() === "pl") return c.name;
  const key = `categories.${c.type}`;
  return i18n.exists(key) ? i18n.t(key) : c.name;
}
