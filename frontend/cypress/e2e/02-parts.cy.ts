import { pl } from "../../src/i18n/pl";
import type { TestUser } from "../plugins/emulator";
import { seedEntry, seedParts, currentMonthDate } from "../support/seed";
import { tr } from "../support/utils";

/** dnd-kit's keyboard sensor only reacts to real KeyboardEvent instances, which `cy.trigger` does not create. */
const press = (code: string, key: string) =>
  cy.focused().then(($el) => {
    const win = $el[0].ownerDocument.defaultView!;
    $el[0].dispatchEvent(new win.KeyboardEvent("keydown", { code, key, bubbles: true, cancelable: true }));
  });

const rowNames = () => cy.get("[data-cy=partRow]").then(($rows) => [...$rows].map((r) => r.querySelector("[title]")?.getAttribute("title")));

describe("Net worth parts", () => {
  let user: TestUser;

  beforeEach(() => {
    cy.createUser().then((u) => (user = u));
  });

  it("validates and creates assets and liabilities", () => {
    cy.intercept("POST", "/api/networthpart").as("create");
    cy.login(user);
    cy.visit("/networth/parts");

    cy.byCy("addAsset").click();
    cy.byCy("save").click();
    cy.contains("[data-cy=sheet] [role=alert]", pl.validation.required).should("be.visible");
    cy.get("@create.all").should("have.length", 0);

    cy.get("#part-name").type("Savings account");
    cy.byCy("partCurrency").select("USD");
    cy.get("[data-cy=sheet] [role=radiogroup] [role=radio]").eq(3).click().should("have.attr", "aria-checked", "true");
    cy.byCy("save").click();
    cy.wait("@create").then(({ request, response }) => {
      expect(response?.statusCode).to.eq(200);
      expect(request.body).to.include({ name: "Savings account", type: "asset", currency: "USD", isVisible: true });
      expect(request.body.icon).to.be.a("string");
    });
    cy.byCy("sheet").should("not.exist");
    cy.contains("[data-cy=partRow]", "Savings account").should("contain", "USD");

    cy.byCy("addPart").click();
    cy.get("#part-name").type("Mortgage");
    cy.get("[data-cy=sheet] button[data-value=liability]").click();
    cy.byCy("save").click();
    cy.wait("@create").then(({ request, response }) => {
      expect(response?.statusCode).to.eq(200);
      expect(request.body).to.include({ name: "Mortgage", type: "liability", currency: "PLN" });
    });
    cy.contains("[data-cy=partRow]", "Mortgage").should("exist");

    cy.reload();
    cy.get("[data-cy=partRow]").should("have.length", 2);
  });

  it("edits a part from the row menu and by clicking the row", () => {
    cy.intercept("PUT", "/api/networthpart").as("update");
    seedParts(user, [{ name: "Cash", currency: "EUR" }]);
    cy.login(user);
    cy.visit("/networth/parts");

    cy.contains("[data-cy=partRow]", "Cash").rowAction("edit");
    cy.byCy("partCurrency").should("be.disabled").and("have.value", "EUR");
    cy.get("#part-name").clear().type("Cash at home");
    cy.get("[data-cy=sheet] input[name=isVisible]").uncheck();
    cy.byCy("save").click();
    cy.wait("@update").then(({ request, response }) => {
      expect(response?.statusCode).to.eq(200);
      expect(request.body).to.include({ name: "Cash at home", isVisible: false, currency: "EUR" });
    });
    cy.contains("[data-cy=partRow]", "Cash at home").find(`[aria-label="${pl.parts.hidden}"]`).should("exist");

    cy.contains("[data-cy=partRow]", "Cash at home").click();
    cy.get("[data-cy=sheet] button[data-value=liability]").click();
    cy.byCy("save").click();
    cy.expectStatus("@update");
    cy.contains("[data-cy=partRow]", "Cash at home").should("exist");
    cy.api<{ parts: { name: string; type: string }[] }>(user, "GET", "networth")
      .its("body.parts.0")
      .should("include", { name: "Cash at home", type: "liability" });
  });

  it("reorders parts with the keyboard drag handle", () => {
    cy.intercept("POST", "/api/networthpart/order").as("order");
    seedParts(user, [{ name: "Alpha" }, { name: "Beta" }, { name: "Gamma" }]).then((parts) => {
      cy.login(user);
      cy.visit("/networth/parts");
      rowNames().should("deep.equal", ["Alpha", "Beta", "Gamma"]);

      cy.get(`[aria-label="${tr(pl.parts.dragHandle, { name: "Gamma" })}"]`).focus();
      press("Space", " ");
      cy.focused().should("have.attr", "aria-pressed", "true");
      // dnd-kit measures the drop targets and animates the move after each key press.
      cy.wait(300);
      press("ArrowUp", "ArrowUp");
      cy.wait(300);
      press("Space", " ");

      cy.wait("@order").then(({ request, response }) => {
        expect(response?.statusCode).to.eq(200);
        const id = (name: string) => parts.find((p) => p.name === name)!.id;
        expect(request.body).to.deep.equal([id("Alpha"), id("Gamma"), id("Beta")]);
      });
      cy.reload();
      rowNames().should("deep.equal", ["Alpha", "Gamma", "Beta"]);
    });
  });

  it("deletes a part after confirmation", () => {
    cy.intercept("DELETE", "/api/networthpart*").as("delete");
    seedParts(user, [{ name: "Keep" }, { name: "Remove me", type: "liability" }]).then((parts) => {
      seedEntry(user, parts, currentMonthDate(), { Keep: 100, "Remove me": 50 });
      cy.login(user);
      cy.visit("/networth/parts");

      cy.contains("[data-cy=partRow]", "Remove me").rowAction("delete");
      cy.contains("[data-cy=modal]", tr(pl.parts.deleteTitle, { name: "Remove me" })).should("be.visible");
      cy.confirm();
      cy.wait("@delete").then(({ request, response }) => {
        expect(response?.statusCode).to.eq(200);
        expect(request.url).to.contain(`id=${parts.find((p) => p.name === "Remove me")!.id}`);
      });
      cy.contains("[data-cy=partRow]", "Remove me").should("not.exist");
      cy.get("[data-cy=partRow]").should("have.length", 1);
    });
  });

  it("keeps the part when deletion is cancelled", () => {
    cy.intercept("DELETE", "/api/networthpart*").as("delete");
    seedParts(user, [{ name: "Stay" }]);
    cy.login(user);
    cy.visit("/networth/parts");

    cy.contains("[data-cy=partRow]", "Stay").rowAction("delete");
    cy.contains("[data-cy=modal] button", pl.common.cancel).click();
    cy.byCy("modal").should("not.exist");
    cy.get("@delete.all").should("have.length", 0);
    cy.contains("[data-cy=partRow]", "Stay").should("exist");
  });
});
