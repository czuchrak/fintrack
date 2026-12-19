import { describe, expect, it } from "vitest";
import { autoPartIconKey, isPartIconKey, PART_ICON_KEYS, partIconKey } from "./part-icons";

const part = (name: string, extra: Partial<{ type: "asset" | "liability"; currency: string; icon: string | null }> = {}) => ({
  name,
  type: extra.type ?? ("asset" as const),
  currency: extra.currency ?? "PLN",
  icon: extra.icon,
});

describe("part icons", () => {
  it("uses the chosen icon and falls back to the automatic one for missing or unknown keys", () => {
    expect(partIconKey(part("MINI", { icon: "car" }))).toBe("car");
    expect(partIconKey(part("MINI"))).toBe("wallet");
    expect(partIconKey(part("MINI", { icon: null }))).toBe("wallet");
    expect(partIconKey(part("Dom", { icon: "removed-icon" }))).toBe("house");
    expect(partIconKey(part("Dom", { icon: "toString" }))).toBe("house");
  });

  it("guesses from Polish and English names", () => {
    expect(autoPartIconKey(part("Mieszkanie"))).toBe("building");
    expect(autoPartIconKey(part("Konto oszczędnościowe"))).toBe("piggy-bank");
    expect(autoPartIconKey(part("IKE"))).toBe("umbrella");
    expect(autoPartIconKey(part("Euro", { currency: "EUR" }))).toBe("coins");
    expect(autoPartIconKey(part("Hipoteka", { type: "liability" }))).toBe("landmark");
    expect(autoPartIconKey(part("Credit card", { type: "liability" }))).toBe("credit-card");
  });

  it("only exposes keys the backend accepts", () => {
    for (const key of PART_ICON_KEYS) {
      expect(key).toMatch(/^[a-z][a-z0-9-]{0,29}$/);
      expect(isPartIconKey(key)).toBe(true);
    }
  });
});
