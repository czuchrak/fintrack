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

export interface NetWorthGoal {
  id: string;
  parts: string[];
  deadline: string;
  value: number;
  returnRate: number;
  name: string;
}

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
