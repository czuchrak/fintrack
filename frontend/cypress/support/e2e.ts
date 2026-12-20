import "./commands";

const apiCalls: string[] = [];
let freshBrowser = true;

// Firebase keeps the signed-in user in IndexedDB, which Cypress does not clear between tests.
// Drop it before the app boots on the first page load of every test so each test starts signed out.
Cypress.on("window:before:load", (win) => {
  if (!freshBrowser) return;
  freshBrowser = false;
  win.indexedDB.deleteDatabase("firebaseLocalStorageDb");
});

beforeEach(() => {
  freshBrowser = true;
  cy.intercept({ pathname: /^\/api\// }, (req) => {
    req.on("response", (res) => {
      if (res.statusCode < 400) apiCalls.push(`${req.method} ${new URL(req.url).pathname}`);
    });
  });
});

afterEach(() => {
  cy.task("coverage:record", apiCalls.splice(0), { log: false });
});
