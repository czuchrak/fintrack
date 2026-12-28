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

  it("creates, shows and edits a FIRE goal", () => {
    cy.intercept("POST", "/api/networthgoal").as("create");
    cy.intercept("PUT", "/api/networthgoal").as("update");
    cy.login(user);
    cy.visit("/networth/goals");

    cy.byCy("addGoal").first().click();
    cy.get("[data-cy=sheet] [data-value=fire]").click();
    cy.byCy("fireGuide").click();
    cy.byCy("fireGuideContent").should("contain", pl.fire.guide.title).and("contain", pl.fire.descriptions.barista);
    cy.byCy("fireGuide").click();
    cy.byCy("fireGuideContent").should("not.exist");
    cy.byCy("save").click();
    cy.contains("[data-cy=sheet] [role=alert]", pl.validation.required).should("be.visible");
    cy.get("@create.all").should("have.length", 0);

    cy.get("#fire-name").type("Freedom");
    partCheckbox("Savings").check();
    cy.get("#fire-need").type("10000");
    cy.get("#fire-deposit").type("5000");
    cy.byCy("firePreview").scrollIntoView().should("be.visible");
    cy.get("#fire-mainTarget").select("barista");
    cy.byCy("save").click();
    cy.contains("[data-cy=sheet] [role=alert]", pl.validation.required).should("be.visible");
    cy.get("#fire-mainTarget").select("classic");
    cy.byCy("save").click();
    cy.wait("@create").then(({ request, response }) => {
      expect(response?.statusCode).to.eq(200);
      expect(request.body.fire).to.include({ monthlyNeed: 10_000, monthlyDeposit: 5000, withdrawalRate: 3.5, lastsUntilYear: null, partTimeIncome: null, mainTarget: "classic" });
    });
    cy.byCy("sheet").should("not.exist");

    cy.contains("[data-cy=goalCard]", "Freedom").find("[data-cy=fireYear]").should("contain", pl.fire.when.classic).click();
    cy.byCy("fire-coast").scrollIntoView().should("contain", pl.fire.addRetirementYear);
    cy.byCy("fireTable").scrollIntoView().should("contain", pl.fire.targets.classic).and("not.contain", pl.fire.withdrawal);

    cy.byCy("editFire").click();
    cy.get("[data-cy=sheet] [data-value=year]").click();
    cy.get("#fire-lastsUntilYear").type("2120");
    cy.get("#fire-retirementYear").type("2070");
    cy.get("#fire-partTimeIncome").type("9000");
    cy.get("#fire-partTimeUntilYear").type("2105");
    cy.byCy("save").click();
    cy.wait("@update").then(({ request, response }) => {
      expect(response?.statusCode).to.eq(200);
      expect(request.body.fire).to.include({ withdrawalRate: null, lastsUntilYear: 2120, retirementReturnRate: 2, retirementYear: 2070 });
    });
    cy.byCy("sheet").should("not.exist");
    cy.contains("[data-cy=goalCard]", "Freedom").find("[data-cy=fireToday]").click();
    cy.byCy("fire-coast").scrollIntoView().should("not.contain", pl.fire.addRetirementYear);
    cy.get("[data-cy=fire-coast] [data-cy=coastOutcome]").should("contain", "2070");
    cy.get("[data-cy=fire-barista] [data-cy=baristaOutcome]").should("contain", "2105").find("[data-cy=baristaTradeOff]").should("contain", "Classic");
    cy.byCy("fireTable").scrollIntoView().should("contain", pl.fire.withdrawal).and("contain", pl.fire.baristaRetirement).and("contain", pl.fire.coastRetirement).and("contain", pl.fire.coastCapital);
  });

  it("shows a goal whose value passed the target as reached", () => {
    cy.api(user, "POST", "networthgoal", { id: null, name: "Emergency fund", parts: [id("Savings")], deadline: "2040-01-01T00:00:00", value: 8000, returnRate: 0 });
    cy.login(user);
    cy.visit("/networth/goals");
    cy.contains("[data-cy=goalCard]", "Emergency fund").should("contain", pl.goals.reached).and("contain", "100%");
  });

  it("opens the edit form without focusing a field", () => {
    cy.api(user, "POST", "networthgoal", { id: null, name: "Holiday", parts: [id("Savings")], deadline: "2035-06-01T00:00:00", value: 20_000, returnRate: 0 });
    cy.login(user);
    cy.visit("/networth/goals");
    cy.contains("[data-cy=goalCard]", "Holiday").rowAction("edit");
    cy.focused().should("have.attr", "data-cy", "sheet");
    cy.visit("/networth/parts");
    cy.contains("[data-cy=partRow]", "Savings").rowAction("edit");
    cy.focused().should("have.attr", "data-cy", "sheet");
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
