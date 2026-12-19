import { Layers, LayoutDashboard, Settings2, Mail, Settings, ShieldUser, Table2, Target, type LucideIcon } from "lucide-react";

export interface NavItem {
  to: string;
  labelKey: string;
  icon: LucideIcon;
}

export const MAIN_NAV: NavItem[] = [
  { to: "/networth/dashboard", labelKey: "nav.dashboard", icon: LayoutDashboard },
  { to: "/networth/data", labelKey: "nav.values", icon: Table2 },
  { to: "/networth/parts", labelKey: "nav.parts", icon: Layers },
  { to: "/networth/goals", labelKey: "nav.goals", icon: Target },
];

export const OTHER_NAV: NavItem[] = [
  { to: "/settings", labelKey: "nav.settings", icon: Settings },
  { to: "/contact", labelKey: "nav.contact", icon: Mail },
];

export const ADMIN_NAV: NavItem = { to: "/admin", labelKey: "nav.admin", icon: ShieldUser };
export const PROPERTIES_NAV: NavItem = { to: "/property/settings", labelKey: "nav.manageProperties", icon: Settings2 };
