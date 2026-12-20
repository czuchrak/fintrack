import { pl } from "../../src/i18n/pl";
import type { TestUser } from "../plugins/emulator";
import { seedProperty } from "../support/seed";
import { tr } from "../support/utils";

interface Details {
  id: string;
  name: string;
  isActive: boolean;
  transactions: { id: string; categoryId: string; value: number; details: string | null; date: string }[];
  categories: { id: string; type: string; isCost: boolean }[];
}

const details = (user: TestUser, id: string) => cy.api<Details>(user, "GET", `property/details?id=${id}`).then((res) => res.body);
const todayIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

describe("Properties", () => {
  let user: TestUser;

  beforeEach(() => {
    cy.createUser().then((u) => (user = u));
  });

  it("validates and creates a property", () => {
    cy.intercept("POST", "/api/property").as("create");
    cy.intercept("GET", "/api/property").as("list");
    cy.login(user);
    cy.visit("/property/settings");
    cy.expectStatus("@list");

    cy.byCy("addProperty").first().click();
    cy.byCy("save").click();
    cy.contains("[data-cy=sheet] [role=alert]", pl.validation.required).should("be.visible");
    cy.get("@create.all").should("have.length", 0);

    cy.get("#property-name").type("Flat in Warsaw");
    cy.byCy("save").click();
    cy.wait("@create").then(({ request, response }) => {
      expect(response?.statusCode).to.eq(200);
      expect(request.body).to.include({ name: "Flat in Warsaw", isActive: true });
    });
    cy.contains("[data-cy=propertyCard]", "Flat in Warsaw").should("contain", pl.properties.statusActive);
    cy.get("aside").contains("a", "Flat in Warsaw").should("have.attr", "href").and("match", /^\/property\/[0-9a-f-]+$/);
  });

  it("edits and deletes a property from its card", () => {
    cy.intercept("PUT", "/api/property").as("update");
    cy.intercept("DELETE", "/api/property*").as("delete");
    seedProperty(user, "Cottage");
    cy.login(user);
    cy.visit("/property/settings");

    cy.contains("[data-cy=propertyCard]", "Cottage").rowAction("edit");
    cy.get("#property-name").should("have.value", "Cottage").clear().type("Summer cottage");
    cy.get("[data-cy=sheet] input[name=isActive]").uncheck();
    cy.byCy("save").click();
    cy.wait("@update").then(({ request, response }) => {
      expect(response?.statusCode).to.eq(200);
      expect(request.body).to.include({ name: "Summer cottage", isActive: false });
    });
    cy.contains("[data-cy=propertyCard]", "Summer cottage").should("contain", pl.properties.statusInactive);
    cy.get("aside").should("not.contain", "Summer cottage");

    cy.contains("[data-cy=propertyCard]", "Summer cottage").rowAction("delete");
    cy.contains("[data-cy=modal]", tr(pl.properties.deleteTitle, { name: "Summer cottage" })).should("be.visible");
    cy.confirm();
    cy.expectStatus("@delete");
    cy.byCy("propertyCard").should("not.exist");
    cy.api<unknown[]>(user, "GET", "property").its("body").should("have.length", 0);
  });

  it("adds, edits and deletes transactions of a property", () => {
    cy.intercept("GET", "/api/property/details*").as("details");
    cy.intercept("POST", "/api/propertytransaction").as("create");
    cy.intercept("PUT", "/api/propertytransaction").as("update");
    cy.intercept("DELETE", "/api/propertytransaction*").as("delete");

    seedProperty(user, "Flat").then((property) => {
      details(user, property.id).then(({ categories }) => {
        const rent = categories.find((c) => c.type === "rent")!;
        const income = categories.find((c) => c.type === "rentalIncome")!;

        cy.login(user);
        cy.visit("/property/settings");
        cy.contains("[data-cy=propertyCard]", "Flat").click();
        cy.location("pathname").should("eq", `/property/${property.id}`);
        cy.expectStatus("@details");

        cy.byCy("addTransaction").first().click();
        cy.byCy("save").click();
        cy.get("[data-cy=sheet] [role=alert]").should("have.length", 2);
        cy.get("@create.all").should("have.length", 0);

        cy.get("#tx-category").select(income.id);
        cy.get("#tx-value").type("2500,50");
        cy.get("#tx-details").type("January rent");
        cy.byCy("save").click();
        cy.wait("@create").then(({ request, response }) => {
          expect(response?.statusCode).to.eq(200);
          expect(request.body).to.include({ propertyId: property.id, categoryId: income.id, value: 2500.5, details: "January rent", date: `${todayIso()}T00:00:00` });
        });
        cy.contains("[data-cy=transactionRow]", "January rent").should("be.visible");

        cy.contains("[data-cy=transactionRow]", "January rent").click();
        cy.get("#tx-category").select(rent.id);
        cy.get("#tx-value").clear().type("800");
        cy.get("#tx-details").clear().type("Administration fee");
        cy.byCy("save").click();
        cy.wait("@update").then(({ request, response }) => {
          expect(response?.statusCode).to.eq(200);
          expect(request.body).to.include({ categoryId: rent.id, value: 800, details: "Administration fee" });
        });
        cy.contains("[data-cy=transactionRow]", "Administration fee").should("be.visible");
        details(user, property.id).its("transactions").should("have.length", 1).its("0").should("include", { value: 800, categoryId: rent.id });

        cy.contains("[data-cy=transactionRow]", "Administration fee").click();
        cy.get("[data-cy=sheet] [data-cy=delete]").click();
        cy.confirm();
        cy.wait("@delete").its("request.url").should("contain", `propertyId=${property.id}`);
        cy.byCy("transactionRow").should("not.exist");
        details(user, property.id).its("transactions").should("have.length", 0);
      });
    });
  });

  it("does not show another user's property", () => {
    cy.createUser().then((owner) => {
      seedProperty(owner, "Private flat").then((property) => {
        cy.login(user);
        cy.visit(`/property/${property.id}`);
        cy.contains("Private flat").should("not.exist");
        cy.visit("/property/settings");
        cy.byCy("propertyCard").should("not.exist");
      });
    });
  });
});
