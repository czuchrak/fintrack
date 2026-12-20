import { pl } from "../../src/i18n/pl";
import { unique } from "../support/utils";

const submit = () => cy.get("form button[type=submit]").click();
const newEmail = (prefix: string) => `${unique(prefix).replace(" ", "-")}@e2e.test`;

describe("Public pages", () => {
  it("renders the home and legal pages", () => {
    cy.visit("/");
    cy.get("a[href='/register']").should("exist");
    cy.visit("/terms");
    cy.get("h1").should("be.visible");
    cy.visit("/privacy");
    cy.get("h1").should("be.visible");
  });

  it("sends guests from private pages to the login page", () => {
    for (const path of ["/networth/dashboard", "/networth/parts", "/property/settings", "/settings", "/admin"]) {
      cy.visit(path);
      cy.location("pathname").should("eq", "/login");
    }
  });
});

describe("Registration and e-mail verification", () => {
  it("validates the form, registers, verifies the e-mail and opens the dashboard", () => {
    const email = newEmail("register");
    cy.intercept("GET", "/api/user").as("profile");
    cy.intercept("POST", "/api/user/mailVerificationSent").as("verificationSent");

    cy.visit("/register");
    submit();
    cy.contains("[role=alert]", pl.auth.emailRequired).should("be.visible");
    cy.get("#email").type("not-an-email");
    cy.get("#password").type("short");
    submit();
    cy.contains("[role=alert]", pl.auth.emailInvalid).should("be.visible");
    cy.contains("[role=alert]", pl.auth.passwordTooShort).should("be.visible");

    cy.get("#email").clear().type(email);
    cy.get("#password").clear().type("Password-123");
    submit();

    cy.location("pathname").should("eq", "/onboarding/mailverification");
    cy.expectStatus("@profile");
    cy.contains(email).should("be.visible");
    cy.byCy("verifyEmail").click();
    cy.expectStatus("@verificationSent");
    cy.contains(pl.auth.verificationSent).should("be.visible");

    cy.task<string | null>("auth:oobCode", { email, requestType: "VERIFY_EMAIL" }).then((code) => {
      expect(code, "verification code").to.be.a("string");
      cy.visit(`/auth?mode=verifyEmail&oobCode=${code}`);
    });
    cy.contains(pl.auth.emailVerified).should("be.visible");

    cy.intercept("GET", "/api/networth").as("netWorth");
    cy.visit("/networth/dashboard");
    cy.expectStatus("@netWorth");
    cy.location("pathname").should("eq", "/networth/dashboard");
  });

  it("lets a user confirm the verification from the onboarding page", () => {
    cy.signIn({ verified: false }).then((user) => {
      cy.location("pathname").should("eq", "/onboarding/mailverification");
      cy.byCy("iVerified").click();
      cy.contains(pl.auth.notVerifiedYet).should("be.visible");
      cy.location("pathname").should("eq", "/onboarding/mailverification");

      cy.byCy("verifyEmail").click();
      cy.task<string | null>("auth:oobCode", { email: user.email, requestType: "VERIFY_EMAIL" }).then((code) => {
        cy.request("POST", "http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:update?key=demo-api-key", { oobCode: code });
      });
      cy.intercept("GET", "/api/networth").as("netWorth");
      cy.byCy("iVerified").click();
      cy.location("pathname").should("eq", "/networth/dashboard");
      cy.expectStatus("@netWorth");
    });
  });

  it("keeps unverified users away from financial pages", () => {
    cy.signIn({ verified: false });
    cy.location("pathname").should("eq", "/onboarding/mailverification");
    for (const path of ["/networth/parts", "/networth/data", "/property/settings"]) {
      cy.visit(path);
      cy.location("pathname").should("eq", "/onboarding/mailverification");
    }
  });

  it("rejects an e-mail that is already registered", () => {
    cy.createUser().then((user) => {
      cy.visit("/register");
      cy.get("#email").type(user.email);
      cy.get("#password").type("Password-456");
      submit();
      cy.contains("[role=alert]", pl.auth.emailInUse).should("be.visible");
      cy.location("pathname").should("eq", "/register");
    });
  });
});

describe("Login", () => {
  it("shows errors for wrong credentials", () => {
    cy.createUser().then((user) => {
      cy.visit("/login");
      cy.get("#email").type(user.email);
      cy.get("#password").type("Wrong-password-1");
      submit();
      cy.get("[role=alert]").should("be.visible");
      cy.location("pathname").should("eq", "/login");

      cy.get("#email").clear().type(newEmail("nobody"));
      submit();
      cy.get("[role=alert]").should("be.visible");
      cy.location("pathname").should("eq", "/login");
    });
  });

  it("logs in, returns to the requested page and logs out", () => {
    cy.createUser().then((user) => {
      cy.visit("/settings");
      cy.location("pathname").should("eq", "/login");
      cy.get("#email").type(user.email);
      cy.get("#password").type(user.password);
      submit();
      cy.location("pathname").should("eq", "/settings");

      cy.byCy("profile").click();
      cy.byCy("logout").click();
      cy.location("pathname").should("eq", "/login");
      cy.visit("/networth/dashboard");
      cy.location("pathname").should("eq", "/login");
    });
  });

  it("resets a forgotten password through the e-mail link", () => {
    cy.createUser().then((user) => {
      cy.visit("/login");
      cy.get("a[href='/resetpassword']").click();
      cy.get("#email").type(user.email);
      submit();
      cy.contains(pl.auth.resetSent).should("be.visible");

      cy.task<string | null>("auth:oobCode", { email: user.email, requestType: "PASSWORD_RESET" }).then((code) => {
        expect(code, "reset code").to.be.a("string");
        cy.visit(`/auth?mode=resetPassword&oobCode=${code}`);
      });
      cy.get("#password").type("Brand-new-password-1");
      submit();
      cy.contains(pl.auth.passwordSet).should("be.visible");

      cy.login({ email: user.email, password: "Brand-new-password-1" });
      cy.location("pathname").should("eq", "/networth/dashboard");
    });
  });

  it("rejects an invalid action link", () => {
    cy.visit("/auth?mode=verifyEmail&oobCode=invalid-code");
    cy.contains(pl.auth.invalidLink).should("be.visible");
  });
});
