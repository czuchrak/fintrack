import {
  Baby, Banknote, Bike, Bitcoin, Briefcase, Building2, Car, ChartLine, ChartPie, Coins, CreditCard, Gamepad2, Gem, Gift,
  GraduationCap, HandCoins, HeartPulse, House, Landmark, Laptop, Music, Palette, PiggyBank, Plane, Receipt, Sailboat, Shield,
  Smartphone, Trees, Umbrella, Vault, Wallet, Warehouse, Watch, Wrench, type LucideIcon,
} from "lucide-react";
import type { NetWorthPart } from "@/api/types";

/**
 * Icons a user can pick for an account. The keys are stored in the backend (NetWorthPart.Icon), so never rename
 * or remove one — unknown keys fall back to the automatic icon. Labels live in i18n under `icons.<key>`.
 */
export const PART_ICONS = {
  wallet: Wallet,
  banknote: Banknote,
  "piggy-bank": PiggyBank,
  vault: Vault,
  landmark: Landmark,
  "credit-card": CreditCard,
  "hand-coins": HandCoins,
  coins: Coins,
  "chart-line": ChartLine,
  "chart-pie": ChartPie,
  bitcoin: Bitcoin,
  gem: Gem,
  house: House,
  building: Building2,
  warehouse: Warehouse,
  trees: Trees,
  car: Car,
  bike: Bike,
  sailboat: Sailboat,
  plane: Plane,
  briefcase: Briefcase,
  "graduation-cap": GraduationCap,
  "heart-pulse": HeartPulse,
  shield: Shield,
  umbrella: Umbrella,
  gift: Gift,
  baby: Baby,
  laptop: Laptop,
  smartphone: Smartphone,
  gamepad: Gamepad2,
  palette: Palette,
  watch: Watch,
  music: Music,
  receipt: Receipt,
  wrench: Wrench,
} satisfies Record<string, LucideIcon>;

export type PartIconKey = keyof typeof PART_ICONS;
export const PART_ICON_KEYS = Object.keys(PART_ICONS) as PartIconKey[];
export const isPartIconKey = (key: string | null | undefined): key is PartIconKey => !!key && Object.hasOwn(PART_ICONS, key);

type IconSource = Pick<NetWorthPart, "name" | "type" | "currency">;

/** Guesses an icon from the account name (Polish and English keywords); used until the user picks one. */
export function autoPartIconKey(p: IconSource, baseCurrency = "PLN"): PartIconKey {
  const n = p.name.toLowerCase();
  const has = (...words: string[]) => words.some((w) => n.includes(w));
  if (p.type === "liability") return has("kart", "card") ? "credit-card" : has("hipot", "mortgage", "kredyt", "loan") ? "landmark" : "hand-coins";
  if (has("dom", "house", "home")) return "house";
  if (has("mieszk", "flat", "apartment")) return "building";
  if (has("samoch", "auto", "car", "motor")) return "car";
  if (has("inwest", "invest", "akcj", "etf", "fund", "stock")) return "chart-line";
  if (has("krypto", "crypto", "bitcoin")) return "bitcoin";
  if (has("emery", "ike", "ikze", "ppk", "pension", "retire")) return "umbrella";
  if (has("oszcz", "saving", "lokat", "deposit")) return "piggy-bank";
  if (has("got", "cash")) return "banknote";
  if (p.currency !== baseCurrency) return "coins";
  return "wallet";
}

/** The account's chosen icon, or the automatic one if none was chosen (or the stored key is unknown). */
export function partIconKey(p: IconSource & { icon?: string | null }, baseCurrency = "PLN"): PartIconKey {
  return isPartIconKey(p.icon) ? p.icon : autoPartIconKey(p, baseCurrency);
}

export const partIcon = (p: IconSource & { icon?: string | null }, baseCurrency = "PLN"): LucideIcon => PART_ICONS[partIconKey(p, baseCurrency)];
