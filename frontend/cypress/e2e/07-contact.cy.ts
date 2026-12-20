import { pl } from "../../src/i18n/pl";
import { waitForLog } from "../support/seed";
import { unique } from "../support/utils";

describe("Contact form", () => {
  it("validates the form", () => {
    cy.intercept("POST", "/api/user/message").as("message");
    cy.signIn();
    cy.visit("/contact");

    cy.byCy("send").click();
    cy.get("[role=alert]").should("have.length", 2).first().should("contain", pl.validation.required);
    cy.get("@message.all").should("have.length", 0);
  });

  it("sends a message that reaches the admin logs", () => {
    const topic = unique("E2E question");
    cy.intercept("POST", "/api/user/message").as("message");
    cy.signIn().then((user) => {
      cy.visit("/contact");
      cy.get("#contact-email").should("have.value", user.email).and("be.disabled");
      cy.get("#topic").type(topic);
      cy.get("#message").type("Hello from the Cypress suite.");
      cy.byCy("send").click();
      cy.wait("@message").then(({ request, response }) => {
        expect(response?.statusCode).to.eq(200);
        expect(request.body).to.include({ email: user.email, topic, message: "Hello from the Cypress suite." });
      });
      cy.contains("[role=status]", pl.contact.sent).should("be.visible");
      cy.get("#topic").should("have.value", "");

      // The E2E backend logs e-mails instead of sending them.
      waitForLog(topic);
      cy.intercept("GET", "/api/admin/logs").as("logs");
      cy.logout();
      cy.signInAsAdmin();
      cy.visit("/admin/logs");
      cy.expectStatus("@logs");
      cy.contains("[data-cy=tableRow]", topic).should("contain", user.email);
    });
  });
});
