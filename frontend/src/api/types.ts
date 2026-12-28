export type PartType = "asset" | "liability";

export interface NetWorthPart {
  id: string;
  name: string;
  type: PartType;
  isVisible: boolean;
  order: number;
  currency: string;
  /** Icon key from PART_ICONS; null/undefined = picked automatically from the name. */
  icon?: string | null;
}

export interface NetWorthEntryDto {
  id: string;
  date: string;
  partValues: Record<string, number>;
  exchangeRateDate: string;
}

interface GoalBase {
  id: string;
  parts: string[];
  /** Yearly return in %; for FIRE goals above inflation. */
  returnRate: number;
  name: string;
}

export interface StandardGoal extends GoalBase {
  deadline: string;
  value: number;
  fire?: null;
}

export type FireTarget = "coast" | "lean" | "barista" | "classic" | "fat";

/** Amounts are monthly, in today's money. */
export interface FirePlan {
  monthlyNeed: number;
  monthlyDeposit: number;
  /** Yearly withdrawal in %; null when the capital should last until `lastsUntilYear`. */
  withdrawalRate: number | null;
  lastsUntilYear: number | null;
  retirementReturnRate: number | null;
  leanPercent: number;
  fatPercent: number;
  partTimeIncome: number | null;
  partTimeUntilYear: number | null;
  retirementYear: number | null;
  mainTarget: FireTarget;
}

export interface FireGoal extends GoalBase {
  fire: FirePlan;
}

export type NetWorthGoal = StandardGoal | FireGoal;

export interface ExchangeRate {
  currency: string;
  date: string;
  rate: number;
}

export interface NetWorthDto {
  parts: NetWorthPart[];
  entries: NetWorthEntryDto[];
  goals: NetWorthGoal[];
  rates: ExchangeRate[];
}

export interface UserNotification {
  id: string;
  type: string;
  message: string;
  url: string | null;
  isRead: boolean;
  date: string;
}

export interface PropertySummary {
  id: string;
  name: string;
  isActive: boolean;
}

export interface Profile {
  isAdmin: boolean;
  mailVerificationSent: boolean;
  notifications: UserNotification[];
  userSettings: { newMonthEmailEnabled: boolean; newsEmailEnabled: boolean };
  properties: PropertySummary[];
  currencies: string[];
  currency: string;
  language: "pl" | "en";
}

export interface PropertyCategory {
  id: string;
  name: string;
  type: string;
  isCost: boolean;
  count?: number;
}

export interface PropertyTransaction {
  id: string;
  propertyId: string;
  categoryId: string;
  date: string;
  value: number;
  details: string | null;
}

export interface PropertyDetails {
  id: string;
  name: string;
  isActive: boolean;
  transactions: PropertyTransaction[];
  categories: PropertyCategory[];
}

export interface ImportResult {
  partsAdded: number;
  entriesAdded: number;
  propertiesAdded: number;
  propertyTransactionsAdded: number;
  errors: string[];
}

export interface LogItem {
  id: number;
  level: string;
  message: string | null;
  timestamp: string;
  exception: string | null;
}

export interface AdminUser {
  id: string;
  name: string;
  lastActivity: string;
  creationDate: string;
  newMonthEmailEnabled: boolean;
  newsEmailEnabled: boolean;
  partsCount: number;
  entriesCount: number;
  propertiesCount: number;
  goalsCount: number;
}

export interface AdminNotification {
  id: string;
  type: string;
  message: string;
  url: string | null;
  validFrom: string;
  validUntil: string;
  isActive: boolean;
  readCount: number;
  usersCount: number;
}

export type Upsert<T extends { id: string }> = Omit<T, "id"> & { id?: string | null };
