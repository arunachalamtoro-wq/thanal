import { boolean, int, mysqlEnum, mysqlTable, text, timestamp, varchar } from "drizzle-orm/mysql-core";

export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

export const routines = mysqlTable("routines", {
  id: int("id").autoincrement().primaryKey(),
  slug: varchar("slug", { length: 96 }).notNull().unique(),
  nameEn: varchar("nameEn", { length: 200 }).notNull(),
  nameMl: varchar("nameMl", { length: 200 }).notNull(),
  context: mysqlEnum("context", ["home", "school", "transit", "hospital"]).default("home").notNull(),
  stepsJson: text("stepsJson").notNull(),
  createdBy: varchar("createdBy", { length: 64 }).default("caregiver").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type RoutineRow = typeof routines.$inferSelect;
export type InsertRoutineRow = typeof routines.$inferInsert;

export const triggerLogs = mysqlTable("triggerLogs", {
  id: int("id").autoincrement().primaryKey(),
  profileKey: varchar("profileKey", { length: 64 }).default("default").notNull(),
  triggerTag: varchar("triggerTag", { length: 160 }).notNull(),
  calmerTag: varchar("calmerTag", { length: 160 }).notNull(),
  effectiveness: int("effectiveness").default(3).notNull(),
  context: mysqlEnum("context", ["home", "school", "transit", "hospital"]).default("home").notNull(),
  loggedBy: varchar("loggedBy", { length: 64 }).default("Caregiver").notNull(),
  note: text("note"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type TriggerLogRow = typeof triggerLogs.$inferSelect;

export const carePassports = mysqlTable("carePassports", {
  id: int("id").autoincrement().primaryKey(),
  profileKey: varchar("profileKey", { length: 64 }).notNull().unique(),
  displayName: varchar("displayName", { length: 120 }).notNull(),
  preferredLanguage: varchar("preferredLanguage", { length: 8 }).default("ml").notNull(),
  communicationStyleEn: text("communicationStyleEn").notNull(),
  communicationStyleMl: text("communicationStyleMl").notNull(),
  emergencyContact: varchar("emergencyContact", { length: 160 }).notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export const archivedCards = mysqlTable("archivedCards", {
  id: int("id").autoincrement().primaryKey(),
  titleEn: varchar("titleEn", { length: 200 }).notNull(),
  titleMl: varchar("titleMl", { length: 200 }).notNull(),
  routineSlug: varchar("routineSlug", { length: 96 }).notNull(),
  cardType: varchar("cardType", { length: 32 }).default("routine-a4").notNull(),
  storageKey: varchar("storageKey", { length: 255 }).notNull(),
  publicUrl: varchar("publicUrl", { length: 512 }).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type ArchivedCardRow = typeof archivedCards.$inferSelect;

export const sharedPassports = mysqlTable("sharedPassports", {
  id: int("id").autoincrement().primaryKey(),
  token: varchar("token", { length: 32 }).notNull().unique(),
  displayName: varchar("displayName", { length: 120 }).notNull(),
  communicationStyleEn: text("communicationStyleEn").notNull(),
  communicationStyleMl: text("communicationStyleMl").notNull(),
  triggersJson: text("triggersJson").notNull(),
  calmersJson: text("calmersJson").notNull(),
  emergencyContact: varchar("emergencyContact", { length: 160 }),
  includeEmergencyContact: boolean("includeEmergencyContact").default(false).notNull(),
  accessPin: varchar("accessPin", { length: 16 }),
  expiresAt: timestamp("expiresAt").notNull(),
  revoked: boolean("revoked").default(false).notNull(),
  scanCount: int("scanCount").default(0).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type SharedPassportRow = typeof sharedPassports.$inferSelect;
