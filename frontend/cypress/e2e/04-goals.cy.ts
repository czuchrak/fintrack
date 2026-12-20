import { pl } from "../../src/i18n/pl";
import type { TestUser } from "../plugins/emulator";
import { currentMonthDate, seedEntry, seedParts, type SeededPart } from "../support/seed";
import { tr } from "../support/utils";

interface Goal {
  id: string;
  name: string;
  parts: string[];
  value: number;
  returnRate: number;
  deadline: string;
}

const goals = (user: TestUser) => cy.api<{ goals: Goal[] }>(user, "GET", "networth").then((res) => res.body.goals);
const partCheckbox = (name: string) => cy.contains("[data-cy=sheet] label", name).find("input[type=checkbox]");

describe("Net worth goals", () => {
  let user: TestUser;
  let parts: SeededPart[];
  const id = (name: string) => parts.find((p) => p.name === name)!.id;

  beforeEach(() => {
    cy.createUser().then((u) => {
      user = u;
      seedParts(user, [{ name: "Savings" }, { name: "Stocks", currency: "USD" }, { name: "Mortgage", type: "liability" }]).then((p) => {
        parts = p;
        seedEntry(user, parts, currentMonthDate(1), { Savings: 10_000, Stocks: 500, Mortgage: 200_000 });
      });
    });
  });

  it("asks for parts and entries before a goal can be added", () => {
    cy.createUser().then((fresh) => {
      cy.login(fresh);
      cy.visit("/networth/goals");
      cy.contains(pl.goals.needData.title).should("be.visible");
      cy.byCy("addGoal").should("not.exist");
    });
  });

  it("validates and creates a goal", () => {
    cy.intercept("POST", "/api/networthgoal").as("create");
    cy.login(user);
    cy.visit("/networth/goals");

    cy.byCy("addGoal").first().click();
    cy.get("#goal-rate").clear().type("150");
    cy.byCy("save").click();
    cy.contains("[data-cy=sheet] [role=alert]", pl.validation.required).should("be.visible");
    cy.contains("[data-cy=sheet] [role=alert]", tr(pl.validation.maxPercent, { max: 99.99 })).should("be.visible");
    cy.get("@create.all").should("have.length", 0);

    cy.get("#goal-name").type("Pay off the house");
    partCheckbox("Mortgage").check();
    cy.get("#goal-value").clear().type("0");
    cy.get("#goal-rate").clear().type("2,5");
    cy.byCy("save").click();
    cy.wait("@create").then(({ request, response }) => {
      expect(response?.statusCode).to.eq(200);
      expect(request.body).to.include({ name: "Pay off the house", value: 0, returnRate: 2.5 });
      expect(request.body.parts).to.deep.equal([id("Mortgage")]);
    });
    cy.byCy("sheet").should("not.exist");
    cy.contains("[data-cy=goalCard]", "Pay off the house").should("be.visible");
    goals(user).should("have.length", 1);
  });

  it("edits a goal but keeps its parts locked", () => {
    cy.intercept("PUT", "/api/networthgoal").as("update");
    cy.api(user, "POST", "networthgoal", { id: null, name: "Retirement", parts: [id("Savings"), id("Stocks")], deadline: "2040-12-01T00:00:00", value: 1_000_000, returnRate: 5 });
    cy.login(user);
    cy.visit("/networth/goals");

    cy.contains("[data-cy=goalCard]", "Retirement").rowAction("edit");
    partCheckbox("Savings").should("be.checked").and("be.disabled");
    cy.get("#goal-name").clear().type("Early retirement");
    cy.get("#goal-value").clear().type("2000000");
    cy.byCy("save").click();
    cy.wait("@update").then(({ request, response }) => {
      expect(response?.statusCode).to.eq(200);
      expect(request.body).to.include({ name: "Early retirement", value: 2_000_000, returnRate: 5 });
      expect(request.body.parts).to.have.members([id("Savings"), id("Stocks")]);
    });
    cy.contains("[data-cy=goalCard]", "Early retirement").should("be.visible");
    goals(user).its("0").should("include", { name: "Early retirement", value: 2_000_000 });
  });

  it("deletes a goal after confirmation", () => {
    cy.intercept("DELETE", "/api/networthgoal*").as("delete");
    cy.api(user, "POST", "networthgoal", { id: null, name: "Holiday", parts: [id("Savings")], deadline: "2035-06-01T00:00:00", value: 20_000, returnRate: 0 });
    cy.login(user);
    cy.visit("/networth/goals");

    cy.contains("[data-cy=goalCard]", "Holiday").rowAction("delete");
    cy.contains("[data-cy=modal]", tr(pl.goals.deleteTitle, { name: "Holiday" })).should("be.visible");
    cy.confirm();
    cy.expectStatus("@delete");
    cy.byCy("goalCard").should("not.exist");
    goals(user).should("have.length", 0);
  });
});
