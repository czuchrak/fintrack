import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/config/firebase", () => ({ getAppCheckHeaders: async () => ({}) }));
vi.stubGlobal("window", { location: { origin: "http://localhost:3000" } });

const { http, ApiError } = await import("./client");

const respond = (body: string, contentType: string) =>
  vi.stubGlobal("fetch", vi.fn(async () => new Response(body, { status: 200, headers: { "content-type": contentType } })));

afterEach(() => vi.unstubAllGlobals());

describe("http client", () => {
  it("parses JSON responses", async () => {
    vi.stubGlobal("window", { location: { origin: "http://localhost:3000" } });
    respond('{"userSettings":{"newMonthEmailEnabled":true}}', "application/json");
    await expect(http.get("user")).resolves.toEqual({ userSettings: { newMonthEmailEnabled: true } });
  });

  it("rejects an HTML page returned instead of API data", async () => {
    vi.stubGlobal("window", { location: { origin: "http://localhost:3000" } });
    respond("<!doctype html><html><body><div id=root></div></body></html>", "text/html");
    const error = await http.get("user").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 0, message: "network" });
  });

  it("returns undefined for empty bodies", async () => {
    vi.stubGlobal("window", { location: { origin: "http://localhost:3000" } });
    respond("", "text/plain");
    await expect(http.post("user/settings")).resolves.toBeUndefined();
  });
});
