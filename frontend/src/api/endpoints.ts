import { env } from "@/config/env";
import { DemoModeError, http } from "./client";
import type {
  AdminNotification,
  AdminUser,
  ExchangeRate,
  ImportResult,
  LogItem,
  NetWorthDto,
  NetWorthGoal,
  NetWorthPart,
  Profile,
  PropertyCategory,
  PropertyDetails,
  PropertySummary,
  PropertyTransaction,
  Upsert,
} from "./types";
import { netWorthMock } from "./demo/NetWorthMock";
import { notificationsMock } from "./demo/NotificationsMock";
import { propertiesMock } from "./demo/PropertiesMock";
import { propertyDetails as propertyDetailsMock } from "./demo/PropertyDetails";

const demo = env.demo;
const clone = <T>(v: T): T => structuredClone(v);
const mutate = <T>(fn: () => Promise<T>) => (demo ? Promise.reject(new DemoModeError()) : fn());

const demoProfile: Profile = {
  isAdmin: false,
  mailVerificationSent: false,
  notifications: notificationsMock,
  userSettings: { newMonthEmailEnabled: true, newsEmailEnabled: false },
  properties: propertiesMock,
  currencies: ["PLN", "USD", "EUR", "GBP", "CHF"],
  currency: "PLN",
  language: "pl",
};

/** The entry and goal endpoints take dates as plain strings so no timezone shift happens on the way. */
export type EntryInput = { id?: string; date: string; partValues: Record<string, number> };
export type GoalInput = Upsert<NetWorthGoal>;
export type TransactionInput = Upsert<PropertyTransaction>;

export const netWorthApi = {
  get: () => (demo ? Promise.resolve(clone(netWorthMock) as unknown as NetWorthDto) : http.get<NetWorthDto>("networth")),
  saveEntry: (m: EntryInput) => mutate(() => (m.id ? http.put("networthentry", m) : http.post("networthentry", { ...m, id: null }))),
  deleteEntry: (id: string) => mutate(() => http.delete("networthentry", { id })),
  savePart: (m: Upsert<NetWorthPart>) => mutate(() => (m.id ? http.put("networthpart", m) : http.post("networthpart", { ...m, id: null }))),
  deletePart: (id: string) => mutate(() => http.delete("networthpart", { id })),
  reorderParts: (ids: string[]) => mutate(() => http.post("networthpart/order", ids)),
  saveGoal: (m: GoalInput) => mutate(() => (m.id ? http.put("networthgoal", m) : http.post("networthgoal", { ...m, id: null }))),
  deleteGoal: (id: string) => mutate(() => http.delete("networthgoal", { id })),
};

export const propertyApi = {
  list: () => (demo ? Promise.resolve(clone(propertiesMock) as PropertySummary[]) : http.get<PropertySummary[]>("property")),
  details: (id: string) => {
    if (!demo) return http.get<PropertyDetails>("property/details", { id });
    const details = propertyDetailsMock(id);
    return details ? Promise.resolve(clone(details) as unknown as PropertyDetails) : Promise.reject(new Error("not found"));
  },
  save: (m: Upsert<PropertySummary>) => mutate(() => (m.id ? http.put("property", m) : http.post("property", { ...m, id: null }))),
  delete: (id: string) => mutate(() => http.delete("property", { id })),
  saveTransaction: (m: TransactionInput) =>
    mutate(() => (m.id ? http.put("propertytransaction", m) : http.post("propertytransaction", { ...m, id: null }))),
  deleteTransaction: (propertyId: string, transactionId: string) =>
    mutate(() => http.delete("propertytransaction", { propertyId, transactionId })),
};

export const userApi = {
  get: () => (demo ? Promise.resolve(clone(demoProfile)) : http.get<Profile>("user")),
  delete: () => mutate(() => http.delete("user")),
  sendMessage: (m: { email: string; topic: string; message: string }) => mutate(() => http.post("user/message", m)),
  markNotificationAsRead: (notificationId: string) => mutate(() => http.post("user/notifications/markAsRead", undefined, { notificationId })),
  setSetting: (name: "NewMonthEmailEnabled" | "NewsEmailEnabled", value: boolean) =>
    mutate(() => http.post("user/settings", undefined, { name, value })),
  setLanguage: (language: "pl" | "en") => mutate(() => http.post("user/language", undefined, { value: language })),
  setMailVerificationSent: () => mutate(() => http.post("user/mailVerificationSent")),
  exportData: () => mutate(() => http.blob("user/export")),
  importData: (file: File) => {
    const form = new FormData();
    form.append("file", file);
    return mutate(() => http.post<ImportResult>("user/import", form));
  },
};

export const adminApi = {
  logs: () => http.get<LogItem[]>("admin/logs"),
  deleteLogs: () => http.delete("admin/logs"),
  users: () => http.get<AdminUser[]>("admin/users"),
  notifications: () => http.get<AdminNotification[]>("admin/notifications"),
  saveNotification: (m: Upsert<Omit<AdminNotification, "readCount" | "usersCount">>) =>
    m.id ? http.put("admin/notifications", m) : http.post("admin/notifications", { ...m, id: null }),
  duplicateNotification: (id: string) => http.post("admin/notifications/duplicate", undefined, { id }),
  deleteNotification: (id: string) => http.delete("admin/notifications", { id }),
  categories: () => http.get<PropertyCategory[]>("admin/PropertyCategory"),
  saveCategory: (m: Upsert<Omit<PropertyCategory, "count">>) =>
    m.id ? http.put("admin/PropertyCategory", m) : http.post("admin/PropertyCategory", { ...m, id: null }),
  rates: () => http.get<ExchangeRate[]>("admin/rates"),
  fillRates: () => http.post("admin/rates"),
};

export const queryKeys = {
  profile: ["profile"] as const,
  netWorth: ["networth"] as const,
  properties: ["properties"] as const,
  property: (id: string) => ["property", id] as const,
  admin: {
    logs: ["admin", "logs"] as const,
    users: ["admin", "users"] as const,
    notifications: ["admin", "notifications"] as const,
    categories: ["admin", "categories"] as const,
    rates: ["admin", "rates"] as const,
  },
};
