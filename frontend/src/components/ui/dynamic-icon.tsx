import {
  BadgeDollarSign, Banknote, Briefcase, Building, Car, ChartLine, CirclePlus, ClipboardCheck, Coins, CreditCard, Droplets,
  FileText, Flame, HandCoins, House, KeyRound, Landmark, PaintRoller, PiggyBank, Receipt, ScrollText, Shield, ShieldCheck,
  Sofa, Thermometer, Trash2, Trees, Cylinder, Wallet, Wifi, Wrench, Zap, type LucideIcon,
} from "lucide-react";
import { categoryIconName } from "@/domain/property";

const ICONS: Record<string, LucideIcon> = {
  BadgeDollarSign, Banknote, Briefcase, Building, Car, ChartLine, CirclePlus, ClipboardCheck, Coins, CreditCard, Droplets,
  FileText, Flame, HandCoins, House, KeyRound, Landmark, PaintRoller, PiggyBank, Receipt, ScrollText, Shield, ShieldCheck,
  Sofa, Thermometer, Trash2, Trees, Cylinder, Wallet, Wifi, Wrench, Zap,
};

export const categoryIcon = (type: string): LucideIcon => ICONS[categoryIconName(type)] ?? Receipt;

export { partIcon } from "./part-icons";
