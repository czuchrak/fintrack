import type { TestUser } from "../plugins/emulator";

/** Data preparation through the API (not counted as UI coverage). */

export interface SeededPart {
  id: string;
  name: string;
  type: "asset" | "liability";
  currency: string;
}

type PartInput = { name: string; type?: "asset" | "liability"; currency?: string; isVisible?: boolean };

export const seedParts = (user: TestUser, parts: PartInput[]) => {
  for (const p of parts)
    cy.api(user, "POST", "networthpart", { name: p.name, type: p.type ?? "asset", currency: p.currency ?? "PLN", isVisible: p.isVisible ?? true, order: 0, icon: null });
  return cy.api<{ parts: SeededPart[] }>(user, "GET", "networth").then((res) => res.body.parts);
};

/** Adds an entry for "YYYY-MM-DD" with values keyed by part name. */
export const seedEntry = (user: TestUser, parts: SeededPart[], date: string, values: Record<string, number>) =>
  cy.api(user, "POST", "networthentry", {
    id: null,
    date,
    partValues: Object.fromEntries(parts.map((p) => [p.id, values[p.name] ?? 0])),
  });

export const seedProperty = (user: TestUser, name: string, isActive = true) => {
  cy.api(user, "POST", "property", { id: null, name, isActive });
  return cy.api<{ id: string; name: string }[]>(user, "GET", "property").then((res) => res.body.find((p) => p.name === name)!);
};

/** First day of the current month, "YYYY-MM-01" (local time, as the app computes months). */
export const currentMonthDate = (monthsBack = 0) => {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() - monthsBack);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`;
};

/** Serilog writes to the Logs table in batches, so poll the admin API until a message shows up. */
export function waitForLog(text: string, attempts = 20): void {
  cy.task<TestUser>("auth:ensureAdmin", undefined, { log: false }).then((admin) => {
    cy.api<{ message: string | null }[]>(admin, "GET", "admin/logs").then((res) => {
      if (res.body.some((log) => log.message?.includes(text))) return;
      if (attempts <= 1) throw new Error(`Log containing "${text}" did not appear`);
      cy.wait(1000, { log: false });
      waitForLog(text, attempts - 1);
    });
  });
}
