import { en } from "../../src/i18n/en";
import { pl } from "../../src/i18n/pl";
import type { TestUser } from "../plugins/emulator";
import { currentMonthDate, seedEntry, seedParts } from "../support/seed";
import { localStamp } from "../support/utils";

interface Profile {
  language: string;
  userSettings: { newMonthEmailEnabled: boolean; newsEmailEnabled: boolean };
}

const profile = (user: TestUser) => cy.api<Profile>(user, "GET", "user").then((res) => res.body);

describe("Settings", () => {
  let user: TestUser;

  beforeEach(() => {
    cy.createUser().then((u) => (user = u));
  });

  it("toggles e-mail notifications", () => {
    cy.intercept("POST", "/api/user/settings*").as("setting");
    cy.login(user);
    cy.visit("/settings");

    cy.get("#NewMonthEmailEnabled").should("be.checked").uncheck();
    cy.wait("@setting").then(({ request, response }) => {
      expect(response?.statusCode).to.eq(200);
      expect(request.url).to.contain("name=NewMonthEmailEnabled").and.contain("value=false");
    });
    cy.get("#NewsEmailEnabled").should("be.checked").uncheck();
    cy.wait("@setting").its("request.url").should("contain", "name=NewsEmailEnabled");
    profile(user).its("userSettings").should("deep.equal", { newMonthEmailEnabled: false, newsEmailEnabled: false });

    cy.reload();
    cy.get("#NewMonthEmailEnabled").should("not.be.checked");
    cy.get("#NewsEmailEnabled").should("not.be.checked").check();
    cy.expectStatus("@setting");
    profile(user).its("userSettings.newsEmailEnabled").should("eq", true);
  });

  it("switches the language and keeps it in the profile", () => {
    cy.intercept("POST", "/api/user/language*").as("language");
    cy.login(user);
    cy.visit("/settings");
    cy.contains("h1", pl.settings.title).should("be.visible");

    cy.get("[role=radio][lang=en]").click();
    cy.wait("@language").then(({ request, response }) => {
      expect(response?.statusCode).to.eq(200);
      expect(request.url).to.contain("value=en");
    });
    cy.contains("h1", en.settings.title).should("be.visible");
    cy.get("html").should("have.attr", "lang", "en");
    profile(user).its("language").should("eq", "en");

    // A new browser (no stored UI language) picks the language up from the profile.
    cy.window().then((win) => win.localStorage.removeItem("ft-lang"));
    cy.reload();
    cy.contains("h1", en.settings.title).should("be.visible");

    cy.get("[role=radio][lang=pl]").click();
    cy.wait("@language").its("request.url").should("contain", "value=pl");
    cy.contains("h1", pl.settings.title).should("be.visible");
  });

  it("exports the data as CSV", () => {
    cy.intercept("GET", "/api/user/export").as("export");
    seedParts(user, [{ name: "Exported cash" }]).then((parts) => seedEntry(user, parts, "2024-03-01", { "Exported cash": 321 }));
    cy.login(user);
    cy.visit("/settings");

    cy.byCy("export").click();
    cy.wait("@export").then(({ response }) => {
      expect(response?.statusCode).to.eq(200);
      expect(response?.headers["content-type"]).to.contain("text/csv");
    });
    cy.readFile(`cypress/downloads/fintrack_export_${localStamp()}.csv`)
      .should("contain", "## Net Worth")
      .and("contain", "Exported cash (PLN|asset)")
      .and("contain", "2024-03-01,321");
  });

  it("imports data from a CSV file and replaces the current data", () => {
    cy.intercept("POST", "/api/user/import").as("import");
    seedParts(user, [{ name: "Old part" }]);
    cy.login(user);
    cy.visit("/settings");

    cy.byCy("importFile").selectFile("cypress/fixtures/import.csv", { force: true });
    cy.contains("[data-cy=modal]", pl.settings.importConfirmTitle).should("be.visible");
    cy.confirm();
    cy.wait("@import").then(({ response }) => {
      expect(response?.statusCode).to.eq(200);
      expect(response?.body).to.include({ partsAdded: 2, entriesAdded: 2, propertiesAdded: 1, propertyTransactionsAdded: 1 });
    });
    cy.contains("[data-cy=modal]", pl.settings.importDone).should("be.visible");
    cy.byCy("importDone").click();

    cy.visit("/networth/parts");
    cy.get("[data-cy=partRow]").should("have.length", 2);
    cy.contains("[data-cy=partRow]", "Imported cash").should("exist");
    cy.contains("[data-cy=partRow]", "Old part").should("not.exist");
    cy.visit("/property/settings");
    cy.contains("[data-cy=propertyCard]", "Imported flat").should("exist");
  });

  it("reports import errors and keeps the data", () => {
    cy.intercept("POST", "/api/user/import").as("import");
    seedParts(user, [{ name: "Untouched" }]);
    cy.login(user);
    cy.visit("/settings");

    cy.byCy("importFile").selectFile("cypress/fixtures/import-invalid.csv", { force: true });
    cy.confirm();
    cy.wait("@import").its("response.body.errors").should("have.length.at.least", 1);
    cy.contains("[data-cy=modal]", pl.settings.importErrors).should("be.visible");
    cy.byCy("importDone").click();
    cy.api<{ parts: { name: string }[] }>(user, "GET", "networth").its("body.parts").should("have.length", 1).its("0.name").should("eq", "Untouched");
  });

  it("changes the password", () => {
    cy.login(user);
    cy.visit("/settings");

    cy.get("#oldPassword").type("Wrong-password-1");
    cy.get("#newPassword").type("Another-password-1");
    cy.get("#newPassword2").type("Another-password-1");
    cy.byCy("changePassword").click();
    cy.contains("[role=alert]", pl.auth.wrongPassword).should("be.visible");

    cy.get("#oldPassword").clear().type(user.password);
    cy.byCy("changePassword").click();
    cy.contains("[role=status]", pl.settings.passwordChanged).should("be.visible");

    cy.byCy("profile").click();
    cy.byCy("logout").click();
    cy.location("pathname").should("eq", "/login");
    cy.get("#email").type(user.email);
    cy.get("#password").type(user.password);
    cy.get("form button[type=submit]").click();
    cy.get("[role=alert]").should("be.visible");
    cy.login({ email: user.email, password: "Another-password-1" });
    cy.byCy("profile").should("be.visible");
  });

  it("deletes the account with all data", () => {
    cy.intercept("DELETE", "/api/user").as("deleteUser");
    seedParts(user, [{ name: "Gone" }]);
    cy.login(user);
    cy.visit("/settings");

    cy.byCy("deleteAccount").should("be.disabled");
    cy.byCy("deleteConfirm").check();
    cy.get("#delete-password").type(user.password);
    cy.byCy("deleteAccount").click();
    cy.expectStatus("@deleteUser");
    cy.location("pathname").should("eq", "/login");

    cy.get("#email").type(user.email);
    cy.get("#password").type(user.password);
    cy.get("form button[type=submit]").click();
    cy.get("[role=alert]").should("be.visible");
    cy.location("pathname").should("eq", "/login");
  });
});
