/**
 * Runs last in `cypress run`: every API endpoint must have been called successfully by the UI in the earlier specs.
 * It only makes sense for a full run, so it is skipped in `cypress open` and fails if run on its own.
 */
describe("API endpoint coverage", () => {
  it("exercised every API endpoint through the UI", function () {
    if (Cypress.config("isInteractive")) this.skip();
    cy.task<string[]>("coverage:missing").then((missing) => {
      expect(missing, "endpoints never called successfully by the UI").to.deep.equal([]);
    });
  });
});
