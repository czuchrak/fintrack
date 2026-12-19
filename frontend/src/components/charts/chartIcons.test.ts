import { Car, Gem } from "lucide-react";
import { describe, expect, it, vi } from "vitest";
import type { ChartTokens } from "@/lib/theme";

vi.mock("./options", () => ({
  legend: () => ({ top: 0 }),
  tooltip: (_t: unknown, _c: unknown, extra: object) => ({ trigger: "axis", ...extra }),
}));
const { escapeHtml, iconAxisTooltip, iconDataUrl, iconLegend, iconNode, iconTileSvg } = await import("./chartIcons");

const tk = { faint: "#999" } as ChartTokens;

describe("chart icons", () => {
  it("reads the raw SVG nodes of a lucide icon", () => {
    const node = iconNode(Car)!;
    expect(node.map(([tag]) => tag)).toEqual(["path", "circle", "path", "circle"]);
  });

  it("builds a tinted tile SVG without React keys and with the color escaped", () => {
    const svg = iconTileSvg(Car, "#22c55e")!;
    expect(svg).toContain('<rect width="24" height="24" rx="6" fill="#22c55e" fill-opacity="0.16"/>');
    expect(svg).toContain('stroke="#22c55e"');
    expect(svg).toContain("<circle");
    expect(svg).not.toContain("key=");
    expect(iconTileSvg(Car, '"><script>')).not.toContain("<script>");
    expect(iconDataUrl(Gem, "#000")).toMatch(/^data:image\/svg\+xml;charset=utf-8,%3Csvg/);
  });

  it("returns null for something that is not a lucide icon", () => {
    const notAnIcon = { render: () => ({ props: {} }) } as unknown as typeof Car;
    expect(iconNode(notAnIcon)).toBeNull();
    expect(iconDataUrl(notAnIcon, "#000")).toBeNull();
  });

  it("uses icons as legend symbols", () => {
    const l = iconLegend(tk, [{ name: "Dom", Icon: Car, color: "#f00" }]) as { data: { name: string; icon?: string }[] };
    expect(l.data[0].name).toBe("Dom");
    expect(l.data[0].icon).toMatch(/^image:\/\/data:image\/svg\+xml/);
  });

  it("renders tooltip rows with icon, escaped name and formatted value", () => {
    const tt = iconAxisTooltip(tk, "PLN", [{ name: "<b>Dom</b>", Icon: Car, color: "#f00" }], (v) => `${v} zł`) as unknown as {
      formatter: (p: unknown) => string;
    };
    const html = tt.formatter([{ axisValueLabel: "sty 2026", seriesName: "<b>Dom</b>", marker: "•", color: "#f00", value: 1200 }]);
    expect(html).toContain("sty 2026");
    expect(html).toContain("&lt;b&gt;Dom&lt;/b&gt;");
    expect(html).toContain("<img src=\"data:image/svg+xml");
    expect(html).toContain("1200 zł");
    expect(escapeHtml(`a&"'`)).toBe("a&amp;&quot;&#39;");
  });
});
