import { describe, expect, it, vi } from "vitest";
import type { Profile } from "@/api/types";

vi.mock("@/api/endpoints", () => ({ queryKeys: {}, userApi: {} }));
vi.mock("@/api/hooks", () => ({ useProfile: () => ({}) }));
vi.mock("@/lib/errors", () => ({ notifyError: () => {} }));
const { languageChangeHandler } = await import("./useLanguageSync");

const profile = { language: "pl" } as Profile;

function setup(opts: { loaded?: boolean; profile?: Profile; fail?: boolean } = {}) {
  let current = "profile" in opts ? opts.profile : profile;
  const deps = {
    isLoaded: () => opts.loaded ?? true,
    getProfile: () => current,
    setProfile: vi.fn((p: Profile) => (current = p)),
    save: vi.fn(() => (opts.fail ? Promise.reject(new Error("x")) : Promise.resolve())),
    onError: vi.fn(),
  };
  return { deps, handle: languageChangeHandler(deps), current: () => current };
}

describe("languageChangeHandler", () => {
  it("saves a switch to another language and updates the cached profile", () => {
    const s = setup();
    s.handle("en");
    expect(s.deps.save).toHaveBeenCalledWith("en");
    expect(s.current()?.language).toBe("en");
  });

  it("ignores a switch to the already saved language", () => {
    const s = setup();
    s.handle("pl");
    expect(s.deps.save).not.toHaveBeenCalled();
  });

  it("ignores switches before the saved language was applied or without a profile", () => {
    for (const s of [setup({ loaded: false }), setup({ profile: undefined })]) {
      s.handle("en");
      expect(s.deps.save).not.toHaveBeenCalled();
      expect(s.deps.setProfile).not.toHaveBeenCalled();
    }
  });

  it("reports a failed save", async () => {
    const s = setup({ fail: true });
    s.handle("en");
    await Promise.resolve();
    await Promise.resolve();
    expect(s.deps.onError).toHaveBeenCalled();
  });
});
