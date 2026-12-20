import { pl } from "../../src/i18n/pl";
import type { TestUser } from "../plugins/emulator";
import { waitForLog } from "../support/seed";
import { unique } from "../support/utils";

interface AdminNotification {
  id: string;
  message: string;
}

const adminNotifications = () =>
  cy.task<TestUser>("auth:ensureAdmin", undefined, { log: false }).then((admin) =>
    cy.api<AdminNotification[]>(admin, "GET", "admin/notifications").then((res) => res.body),
  );

describe("Admin panel", () => {
  it("is hidden from regular users", () => {
    cy.signIn();
    cy.byCy("profile").click();
    cy.byCy("adminLink").should("not.exist");
    cy.get("body").type("{esc}");
    for (const path of ["/admin", "/admin/users", "/admin/logs"]) {
      cy.visit(path);
      cy.location("pathname").should("eq", "/networth/dashboard");
    }
  });

  it("lists users", () => {
    cy.intercept("GET", "/api/admin/users").as("users");
    cy.createUser().then((user) => {
      cy.signInAsAdmin();
      cy.byCy("profile").click();
      cy.byCy("adminLink").click();
      cy.location("pathname").should("eq", "/admin");
      cy.get("a[href='/admin/users']").click();
      cy.expectStatus("@users");
      cy.contains("[data-cy=tableRow]", user.email.split("@")[0]).should("be.visible");
    });
  });

  it("shows and refreshes exchange rates", () => {
    cy.intercept("GET", "/api/admin/rates").as("rates");
    cy.intercept("POST", "/api/admin/rates").as("refresh");
    cy.signInAsAdmin();
    cy.visit("/admin/exchangeRates");
    cy.expectStatus("@rates");
    cy.get("[data-cy=tableRow]").should("have.length.at.least", 1);

    cy.byCy("refreshRates").click();
    cy.expectStatus("@refresh");
    cy.contains(pl.admin.rates.refreshed).should("be.visible");
    cy.expectStatus("@rates");
    cy.get("[data-cy=tableRow]").should("have.length.at.least", 4);
  });

  it("clears the logs", () => {
    const topic = unique("Log to clear");
    cy.intercept("GET", "/api/admin/logs").as("logs");
    cy.intercept("DELETE", "/api/admin/logs").as("clear");
    cy.createUser().then((user) => cy.api(user, "POST", "user/message", { email: user.email, topic, message: "x" }));
    waitForLog(topic);

    cy.signInAsAdmin();
    cy.visit("/admin/logs");
    cy.expectStatus("@logs");
    cy.contains("[data-cy=tableRow]", topic).should("be.visible");
    cy.byCy("clearLogs").click();
    cy.contains("[data-cy=modal]", pl.admin.logs.clearTitle).should("be.visible");
    cy.confirm();
    cy.expectStatus("@clear");
    cy.contains(pl.admin.logs.cleared).should("be.visible");
    cy.contains("[data-cy=tableRow]", topic).should("not.exist");
  });

  it("adds and edits property categories", () => {
    const name = unique("Insurance");
    const type = `e2e${Date.now().toString(36)}`;
    cy.intercept("GET", "/api/admin/PropertyCategory").as("categories");
    cy.intercept("POST", "/api/admin/PropertyCategory").as("create");
    cy.intercept("PUT", "/api/admin/PropertyCategory").as("update");
    cy.signInAsAdmin();
    cy.visit("/admin/propertyCategories");
    cy.expectStatus("@categories");

    cy.byCy("add").click();
    cy.byCy("save").click();
    cy.get("[data-cy=sheet] [role=alert]").should("have.length", 2);
    cy.get("#c-name").type(name);
    cy.get("#c-type").type(type);
    cy.get("[data-cy=sheet] input[name=isCost]").check();
    cy.byCy("save").click();
    cy.wait("@create").then(({ request, response }) => {
      expect(response?.statusCode).to.eq(200);
      expect(request.body).to.include({ name, type, isCost: true });
    });
    cy.contains("[data-cy=tableRow]", name).should("contain", pl.admin.categories.cost);

    cy.contains("[data-cy=tableRow]", name).find("[data-cy=edit]").click();
    cy.get("#c-name").should("have.value", name).clear().type(`${name} v2`);
    cy.get("[data-cy=sheet] input[name=isCost]").uncheck();
    cy.byCy("save").click();
    cy.wait("@update").then(({ request, response }) => {
      expect(response?.statusCode).to.eq(200);
      expect(request.body).to.include({ name: `${name} v2`, type, isCost: false });
    });
    cy.contains("[data-cy=tableRow]", `${name} v2`).should("contain", pl.admin.categories.income);
  });

  it("manages notifications that users can read", () => {
    const message = unique("Scheduled maintenance");
    cy.intercept("GET", "/api/admin/notifications").as("notifications");
    cy.intercept("POST", "/api/admin/notifications").as("create");
    cy.intercept("POST", "/api/admin/notifications/duplicate*").as("duplicate");
    cy.intercept("PUT", "/api/admin/notifications").as("update");
    cy.intercept("DELETE", "/api/admin/notifications*").as("delete");
    cy.signInAsAdmin();
    cy.visit("/admin/notifications");
    cy.expectStatus("@notifications");

    cy.byCy("add").click();
    cy.byCy("notificationType").select("update");
    cy.get("#n-message").type(message);
    cy.byCy("notificationUrl").select("/networth/data");
    cy.get("#n-from").click();
    cy.focused().type("{leftarrow}");
    cy.focused().type("{enter}");
    cy.get("#n-until").click();
    cy.focused().type("{pagedown}");
    cy.focused().type("{enter}");
    cy.get("[data-cy=sheet] input[name=isActive]").check();
    cy.byCy("save").click();
    cy.wait("@create").then(({ request, response }) => {
      expect(response?.statusCode).to.eq(200);
      expect(request.body).to.include({ type: "update", message, url: "/networth/data", isActive: true });
      expect(request.body.validFrom < request.body.validUntil).to.eq(true);
    });
    cy.contains("[data-cy=tableRow]", message).should("contain", pl.common.yes);

    cy.contains("[data-cy=tableRow]", message).rowAction("duplicate");
    cy.expectStatus("@duplicate");
    cy.get("[data-cy=tableRow]").filter(`:contains("${message}")`).should("have.length", 2);

    cy.get("[data-cy=tableRow]").filter(`:contains("${message}")`).filter(`:contains("${pl.common.no}")`).rowAction("edit");
    cy.get("#n-message").clear().type(`${message} (copy)`);
    cy.byCy("save").click();
    cy.wait("@update").its("request.body").should("include", { message: `${message} (copy)`, isActive: false });
    cy.contains("[data-cy=tableRow]", `${message} (copy)`).rowAction("delete");
    cy.confirm();
    cy.expectStatus("@delete");
    cy.contains("[data-cy=tableRow]", `${message} (copy)`).should("not.exist");

    // A user sees the active notification, opens it and it is marked as read.
    cy.intercept("POST", "/api/user/notifications/markAsRead*").as("markAsRead");
    cy.logout();
    cy.signIn();
    cy.byCy("notifications").click();
    cy.contains("[data-cy=notification]", message).click();
    cy.expectStatus("@markAsRead");
    cy.location("pathname").should("eq", "/networth/data");
    cy.byCy("notifications").click();
    cy.contains("[data-cy=notification]", message).should("exist");

    adminNotifications().then((list) => {
      const created = list.find((n) => n.message === message)!;
      cy.task<TestUser>("auth:ensureAdmin").then((admin) => cy.api(admin, "DELETE", `admin/notifications?id=${created.id}`));
    });
  });
});
