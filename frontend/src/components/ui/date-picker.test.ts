import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/format", () => ({ getLocale: () => "pl-PL", monthLong: () => "" }));
const { fmtIsoDate, parseTime } = await import("./date-picker");

describe("parseTime", () => {
  it("normalises 24-hour input", () => {
    expect(parseTime("9")).toBe("09:00");
    expect(parseTime("930")).toBe("09:30");
    expect(parseTime("0930")).toBe("09:30");
    expect(parseTime("9:30")).toBe("09:30");
    expect(parseTime("09.30")).toBe("09:30");
    expect(parseTime("21:")).toBe("21:00");
    expect(parseTime(" 23:59 ")).toBe("23:59");
    expect(parseTime("0")).toBe("00:00");
  });

  it("rejects invalid times", () => {
    for (const bad of ["", "24:00", "12:60", "2400", "ab", "9:30pm", "12345", "1:2:3"]) expect(parseTime(bad)).toBeNull();
  });
});

describe("fmtIsoDate", () => {
  it("formats day-first in the app locale without time-zone shifts", () => {
    expect(fmtIsoDate("2026-12-19")).toBe("19.12.2026");
    expect(fmtIsoDate("2027-01-01")).toBe("01.01.2027");
  });
});
