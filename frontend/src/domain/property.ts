import type { PropertyCategory, PropertyDetails, PropertyTransaction } from "@/api/types";
import { ymOf, yearOf } from "@/lib/months";

export interface Tx extends PropertyTransaction {
  cat: PropertyCategory;
  ym: number;
}

export interface CategorySum {
  cat: PropertyCategory;
  sum: number;
  count: number;
}

export interface PropertyStats {
  tx: Tx[];
  cats: CategorySum[];
  costSum: number;
  incomeSum: number;
  buySum: number;
  opCost: number;
  /** Income / all costs (as in the original app); null when there is no purchase. */
  rate: number | null;
  rateYearly: number | null;
  monthly: { ym: number; income: number; cost: number }[];
  years: { year: number; costs: number; incomes: number; balance: number; rate: number }[];
}

const UNKNOWN: PropertyCategory = { id: "", name: "?", type: "otherCost", isCost: true };

export function propertyStats(p: PropertyDetails): PropertyStats {
  const byId = new Map(p.categories.map((c) => [c.id, c]));
  const tx: Tx[] = p.transactions
    .map((t) => ({ ...t, cat: byId.get(t.categoryId) ?? { ...UNKNOWN, id: t.categoryId }, ym: ymOf(t.date) }))
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));

  const sums = new Map<string, CategorySum>();
  for (const t of tx) {
    const s = sums.get(t.cat.id) ?? { cat: t.cat, sum: 0, count: 0 };
    s.sum += t.value;
    s.count += 1;
    sums.set(t.cat.id, s);
  }
  const cats = [...sums.values()].sort((a, b) => b.sum - a.sum);
  const costSum = cats.filter((c) => c.cat.isCost).reduce((s, c) => s + c.sum, 0);
  const incomeSum = cats.filter((c) => !c.cat.isCost).reduce((s, c) => s + c.sum, 0);
  const buyTx = tx.filter((t) => t.cat.type === "buy");
  const buySum = buyTx.reduce((s, t) => s + t.value, 0);

  let rate: number | null = null;
  let rateYearly: number | null = null;
  if (buyTx.length && costSum) {
    const days = (new Date(tx[0].date).getTime() - new Date(buyTx[buyTx.length - 1].date).getTime()) / 864e5;
    if (days > 0) {
      rate = incomeSum / costSum;
      rateYearly = (incomeSum / costSum / days) * 365.25;
    }
  }

  const monthly: PropertyStats["monthly"] = [];
  if (tx.length) {
    for (let ym = tx[tx.length - 1].ym; ym <= tx[0].ym; ym++) {
      const m = tx.filter((t) => t.ym === ym && t.cat.type !== "buy");
      monthly.push({
        ym,
        income: m.filter((t) => !t.cat.isCost).reduce((s, t) => s + t.value, 0),
        cost: m.filter((t) => t.cat.isCost).reduce((s, t) => s + t.value, 0),
      });
    }
  }

  const years = [...new Set(tx.map((t) => yearOf(t.ym)))]
    .sort((a, b) => a - b)
    .map((year) => {
      const m = tx.filter((t) => yearOf(t.ym) === year);
      const costs = m.filter((t) => t.cat.isCost && t.cat.type !== "buy").reduce((s, t) => s + t.value, 0);
      const incomes = m.filter((t) => !t.cat.isCost).reduce((s, t) => s + t.value, 0);
      return { year, costs, incomes, balance: incomes - costs, rate: buySum ? (incomes - costs) / buySum : 0 };
    });

  return { tx, cats, costSum, incomeSum, buySum, opCost: costSum - buySum, rate, rateYearly, monthly, years };
}

const CATEGORY_ICONS: Record<string, string> = {
  buy: "KeyRound", sell: "BadgeDollarSign", rent: "Building", mortgage: "Landmark", electricity: "Zap", gas: "Flame",
  water: "Droplets", heat: "Thermometer", internetTv: "Wifi", garbage: "Trash2", insurance: "ShieldCheck",
  propertyTax: "ScrollText", tax: "ScrollText", rentalIncome: "HandCoins", otherIncome: "CirclePlus", otherCost: "Receipt",
  management: "Briefcase", service: "Wrench", renovation: "PaintRoller", equipment: "Sofa", formalities: "FileText",
  garage: "Car", security: "Shield", reviews: "ClipboardCheck", garden: "Trees", shit: "Cylinder",
};
export const categoryIconName = (type: string) => CATEGORY_ICONS[type] ?? "Receipt";
