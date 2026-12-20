import { pl } from "../../src/i18n/pl";
import type { TestUser } from "../plugins/emulator";
import { currentMonthDate, seedEntry, seedParts, type SeededPart } from "../support/seed";

interface NetWorthDto {
  entries: { id: string; date: string; partValues: Record<string, number> }[];
}

const entries = (user: TestUser) => cy.api<NetWorthDto>(user, "GET", "networth").then((res) => res.body.entries);

describe("Net worth entries", () => {
  let user: TestUser;
  let parts: SeededPart[];
  const id = (name: string) => parts.find((p) => p.name === name)!.id;

  beforeEach(() => {
    cy.createUser().then((u) => {
      user = u;
      seedParts(user, [{ name: "Cash" }, { name: "Dollars", currency: "USD" }, { name: "Loan", type: "liability" }]).then((p) => (parts = p));
    });
  });

  it("adds the first entry for the current month and validates the values", () => {
    cy.intercept("POST", "/api/networthentry").as("create");
    cy.login(user);
    cy.visit("/networth/data");

    cy.byCy("newEntry").first().click();
    cy.sheetField("Cash").type("abc");
    cy.byCy("save").click();
    cy.contains("[data-cy=sheet] [role=alert]", pl.validation.number).should("be.visible");
    cy.get("@create.all").should("have.length", 0);

    cy.sheetField("Cash").clear().type("1234,56");
    cy.sheetField("Dollars").type("100");
    cy.sheetField("Loan").type("500");
    cy.byCy("save").click();
    cy.wait("@create").then(({ request, response }) => {
      expect(response?.statusCode).to.eq(200);
      expect(request.body.date).to.eq(currentMonthDate());
      expect(request.body.partValues).to.deep.equal({ [id("Cash")]: 1234.56, [id("Dollars")]: 100, [id("Loan")]: 500 });
    });
    cy.byCy("sheet").should("not.exist");
    cy.get("[data-cy=entryRow]").should("have.length", 1);

    entries(user).then((list) => {
      expect(list).to.have.length(1);
      expect(list[0].partValues).to.deep.equal({ [id("Cash")]: 1234.56, [id("Dollars")]: 100, [id("Loan")]: 500 });
    });
  });

  it("pre-fills a new entry from the previous one and edits an existing entry", () => {
    cy.intercept("POST", "/api/networthentry").as("create");
    cy.intercept("PUT", "/api/networthentry").as("update");
    seedEntry(user, parts, currentMonthDate(1), { Cash: 300, Loan: 50 });
    cy.login(user);
    cy.visit("/networth/data");

    cy.get("[data-cy=entryRow]").should("have.length", 1).first().click();
    cy.get("[data-cy=sheet] button.field-control").first().should("be.disabled");
    cy.sheetField("Cash").should("have.value", "300").clear().type("450");
    cy.byCy("save").click();
    cy.wait("@update").then(({ request, response }) => {
      expect(response?.statusCode).to.eq(200);
      expect(request.body.partValues[id("Cash")]).to.eq(450);
    });
    entries(user).its("0.partValues").should("deep.equal", { [id("Cash")]: 450, [id("Loan")]: 50 });

    cy.byCy("newEntry").first().click();
    cy.sheetField("Cash").should("have.value", "450");
    cy.sheetField("Loan").should("have.value", "50");
    cy.byCy("save").click();
    cy.wait("@create").its("request.body.date").should("eq", currentMonthDate());
    cy.get("[data-cy=entryRow]").should("have.length", 2);
  });

  it("deletes entries from the row menu and from the edit sheet", () => {
    cy.intercept("DELETE", "/api/networthentry*").as("delete");
    seedEntry(user, parts, currentMonthDate(2), { Cash: 1 });
    seedEntry(user, parts, currentMonthDate(1), { Cash: 2 });
    cy.login(user);
    cy.visit("/networth/data");
    cy.get("[data-cy=entryRow]").should("have.length", 2);

    cy.get("[data-cy=entryRow]").first().rowAction("delete");
    cy.confirm();
    cy.expectStatus("@delete");
    cy.get("[data-cy=entryRow]").should("have.length", 1);

    cy.get("[data-cy=entryRow]").first().click();
    cy.get("[data-cy=sheet] [data-cy=delete]").click();
    cy.confirm();
    cy.expectStatus("@delete");
    cy.byCy("sheet").should("not.exist");
    cy.get("[data-cy=entryRow]").should("not.exist");
    entries(user).should("have.length", 0);
  });

  it("shows the dashboard for a user with data", () => {
    cy.intercept("GET", "/api/networth").as("netWorth");
    seedEntry(user, parts, currentMonthDate(1), { Cash: 1000, Dollars: 10, Loan: 200 });
    seedEntry(user, parts, currentMonthDate(), { Cash: 1500, Dollars: 20, Loan: 150 });
    cy.login(user);
    cy.visit("/networth/dashboard");
    cy.expectStatus("@netWorth");
    cy.get("main").should("not.contain", pl.dashboard.emptyParts.title).and("not.contain", pl.errors.generic);
  });
});
