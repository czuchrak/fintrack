import type { LucideIcon } from "lucide-react";
import type { ReactElement } from "react";
import type { ChartTokens } from "@/lib/theme";
import { legend, tooltip } from "./options";

/* ECharts draws on canvas, so React icons can't be used there. These helpers turn a lucide icon into SVG markup /
 * data URLs (a tinted tile like the app's IconTile) for legends, axis labels and tooltips. */

type IconNode = [string, Record<string, string | number>][];
const nodeCache = new WeakMap<object, IconNode | null>();

/** Raw SVG children of a lucide-react icon (the icon component forwards them as `icon.node` without rendering). */
export function iconNode(Icon: LucideIcon): IconNode | null {
  if (nodeCache.has(Icon)) return nodeCache.get(Icon)!;
  let node: IconNode | null;
  try {
    const render = (Icon as unknown as { render?: (props: object, ref: null) => ReactElement<{ icon?: { node?: IconNode } }> }).render;
    const n = render?.({}, null)?.props?.icon?.node;
    node = Array.isArray(n) ? n : null;
  } catch {
    node = null;
  }
  nodeCache.set(Icon, node);
  return node;
}

export const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

const attrs = (o: Record<string, string | number>) =>
  Object.entries(o)
    .filter(([k]) => k !== "key")
    .map(([k, v]) => ` ${k.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}="${escapeHtml(String(v))}"`)
    .join("");

/** SVG of the icon drawn in `color` on a rounded tile tinted with the same color. */
export function iconTileSvg(Icon: LucideIcon, color: string, size = 16): string | null {
  const node = iconNode(Icon);
  if (!node) return null;
  const c = escapeHtml(color);
  const children = node.map(([tag, a]) => `<${tag}${attrs(a)}/>`).join("");
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24">` +
    `<rect width="24" height="24" rx="6" fill="${c}" fill-opacity="0.16"/>` +
    `<g transform="translate(5 5) scale(0.5833)" fill="none" stroke="${c}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${children}</g>` +
    `</svg>`
  );
}

export function iconDataUrl(Icon: LucideIcon, color: string, size = 16): string | null {
  const svg = iconTileSvg(Icon, color, size);
  return svg ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}` : null;
}

/** Inline icon for tooltip HTML (falls back to ECharts' color dot marker). */
export function tooltipIcon(Icon: LucideIcon | undefined, color: string, fallback = "") {
  const url = Icon && iconDataUrl(Icon, color, 16);
  return url ? `<img src="${url}" width="16" height="16" alt="" style="display:inline-block;vertical-align:-3px;margin-right:7px;flex:none"/>` : fallback;
}

export interface ChartSeriesIcon {
  name: string;
  Icon: LucideIcon;
  color: string;
}

/** Legend whose symbols are the series' icons instead of colored squares. */
export function iconLegend(t: ChartTokens, items: ChartSeriesIcon[]) {
  return {
    ...legend(t),
    itemWidth: 16,
    itemHeight: 16,
    itemGap: 14,
    inactiveColor: t.faint,
    data: items.map((i) => {
      const url = iconDataUrl(i.Icon, i.color, 32);
      return url ? { name: i.name, icon: `image://${url}` } : { name: i.name };
    }),
  };
}

interface AxisParam {
  axisValueLabel?: string;
  seriesName: string;
  marker: string;
  color: string;
  value: unknown;
}

/** Axis tooltip that lists each series with its icon, name and formatted value. */
export function iconAxisTooltip(t: ChartTokens, currency: string, items: ChartSeriesIcon[], format: (v: number) => string, title?: (ps: AxisParam[]) => string) {
  const byName = new Map(items.map((i) => [i.name, i]));
  return tooltip(t, currency, {
    formatter: (raw: AxisParam | AxisParam[]) => {
      const ps = Array.isArray(raw) ? raw : [raw];
      const head = title ? title(ps) : escapeHtml(ps[0]?.axisValueLabel ?? "");
      const rows = ps.map((p) => {
        const i = byName.get(p.seriesName);
        const v = Array.isArray(p.value) ? p.value[p.value.length - 1] : p.value;
        return (
          `<div style="display:flex;align-items:center;gap:16px;justify-content:space-between">` +
          `<span style="display:inline-flex;align-items:center;white-space:nowrap">${tooltipIcon(i?.Icon, i?.color ?? p.color, p.marker)}${escapeHtml(p.seriesName)}</span>` +
          `<b style="font-variant-numeric:tabular-nums">${typeof v === "number" ? format(v) : "—"}</b></div>`
        );
      });
      return `<div style="font-weight:600;margin-bottom:6px">${head}</div>${rows.join("")}`;
    },
  });
}
