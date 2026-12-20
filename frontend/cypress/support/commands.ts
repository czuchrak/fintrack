import type { TestUser } from "../plugins/emulator";
import { unique } from "./utils";

type Credentials = Pick<TestUser, "email" | "password">;

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Cypress {
    interface Chainable {
      /** `[data-cy=name]` */
      byCy(name: string): Chainable<JQuery<HTMLElement>>;
      /** Creates an emulator account (verified by default) and its backend profile. */
      createUser(options?: { verified?: boolean }): Chainable<TestUser>;
      /** Signs in through the login form. */
      login(user: Credentials): Chainable<void>;
      /** Signs out through the account menu. */
      logout(): Chainable<void>;
      /** `createUser` + `login`. */
      signIn(options?: { verified?: boolean }): Chainable<TestUser>;
      signInAsAdmin(): Chainable<TestUser>;
      /** Calls the API directly as the user; used to prepare data, so it is not counted as UI coverage. */
      api<T = unknown>(user: Credentials, method: string, path: string, body?: RequestBody): Chainable<Response<T>>;
      /** Opens the "…" menu of the subject row and picks an action. */
      rowAction(action: "edit" | "delete" | "duplicate"): Chainable<void>;
      /** Accepts the confirmation dialog. */
      confirm(): Chainable<void>;
      /** Input of the open sheet whose label contains the text. */
      sheetField(label: string): Chainable<JQuery<HTMLElement>>;
      /** Waits for an aliased request and asserts its status code. */
      expectStatus(alias: `@${string}`, status?: number): Chainable<void>;
    }
  }
}

const uniqueEmail = () => `${unique("user").replace(" ", "-")}@e2e.test`;

Cypress.Commands.add("byCy", (name: string) => cy.get(`[data-cy="${name}"]`));

Cypress.Commands.add("createUser", ({ verified = true }: { verified?: boolean } = {}) => {
  const user = { email: uniqueEmail(), password: "Password-123", emailVerified: verified };
  return cy.task<string>("auth:createUser", user, { log: false }).then((uid) => {
    const created: TestUser = { uid, email: user.email, password: user.password };
    cy.api(created, "GET", "user");
    return cy.wrap(created, { log: false });
  });
});

Cypress.Commands.add("login", ({ email, password }: Credentials) => {
  cy.visit("/login");
  cy.get("#email").type(email);
  cy.get("#password").type(password, { log: false });
  cy.get("form button[type=submit]").click();
  cy.location("pathname", { timeout: 20_000 }).should("not.eq", "/login");
});

Cypress.Commands.add("logout", () => {
  cy.byCy("profile").click();
  cy.byCy("logout").click();
  cy.location("pathname").should("eq", "/login");
});

Cypress.Commands.add("signIn", (options?: { verified?: boolean }) =>
  cy.createUser(options).then((user) => {
    cy.login(user);
    return cy.wrap(user, { log: false });
  }),
);

Cypress.Commands.add("signInAsAdmin", () =>
  cy.task<TestUser>("auth:ensureAdmin", undefined, { log: false }).then((admin) => {
    cy.login(admin);
    return cy.wrap(admin, { log: false });
  }),
);

Cypress.Commands.add("api", (user: Credentials, method: string, path: string, body?: Cypress.RequestBody) =>
  cy.task<string>("auth:idToken", user, { log: false }).then((token) =>
    cy.request({ method, url: `/api/${path}`, headers: { Authorization: `Bearer ${token}` }, body }),
  ),
);

Cypress.Commands.add("rowAction", { prevSubject: "element" }, (subject: JQuery<HTMLElement>, action: string) => {
  cy.wrap(subject).find("[data-cy=moreMenu]").click();
  cy.get(`[role=menu] [data-cy="${action}"]`).click();
});

Cypress.Commands.add("confirm", () => {
  cy.byCy("confirmAction").click();
});

Cypress.Commands.add("sheetField", (label: string) =>
  cy
    .contains("[data-cy=sheet] label", label)
    .invoke("attr", "for")
    .then((id) => cy.get(`[id="${id}"]`)),
);

Cypress.Commands.add("expectStatus", (alias: `@${string}`, status = 200) => {
  cy.wait(alias).its("response.statusCode").should("eq", status);
});

export {};
