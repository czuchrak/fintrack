/**
 * Tracks which API endpoints the UI called successfully during a `cypress run`.
 * The last spec (`99-endpoint-coverage.cy.ts`) fails if an endpoint was never exercised.
 */
export const API_ENDPOINTS = [
  "GET networth",
  "POST networthpart",
  "PUT networthpart",
  "DELETE networthpart",
  "POST networthpart/order",
  "POST networthentry",
  "PUT networthentry",
  "DELETE networthentry",
  "POST networthgoal",
  "PUT networthgoal",
  "DELETE networthgoal",
  "GET property",
  "POST property",
  "PUT property",
  "DELETE property",
  "GET property/details",
  "POST propertytransaction",
  "PUT propertytransaction",
  "DELETE propertytransaction",
  "GET user",
  "DELETE user",
  "POST user/message",
  "POST user/notifications/markasread",
  "POST user/settings",
  "POST user/language",
  "POST user/mailverificationsent",
  "GET user/export",
  "POST user/import",
  "GET admin/users",
  "GET admin/logs",
  "DELETE admin/logs",
  "GET admin/rates",
  "POST admin/rates",
  "GET admin/propertycategory",
  "POST admin/propertycategory",
  "PUT admin/propertycategory",
  "GET admin/notifications",
  "POST admin/notifications",
  "PUT admin/notifications",
  "DELETE admin/notifications",
  "POST admin/notifications/duplicate",
];

/** "POST /api/NetWorthPart/order" -> "POST networthpart/order" */
export const normalizeCall = (call: string) => {
  const [method, path] = call.split(" ");
  return `${method.toUpperCase()} ${path.replace(/^\/api\//i, "").replace(/\/$/, "").toLowerCase()}`;
};

export function coverageTasks() {
  const seen = new Set<string>();
  return {
    "coverage:record"(calls: string[]) {
      calls.forEach((call) => seen.add(normalizeCall(call)));
      return null;
    },
    "coverage:missing"() {
      return API_ENDPOINTS.filter((endpoint) => !seen.has(endpoint));
    },
  };
}
