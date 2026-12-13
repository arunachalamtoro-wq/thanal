import { relations } from "drizzle-orm";
import {
  archivedCards,
  carePassports,
  passportAuditLogs,
  routines,
  sharedPassports,
  triggerLogs,
  users,
} from "./schema";

export const usersRelations = relations(users, ({ many, one }) => ({
  routines: many(routines),
  triggerLogs: many(triggerLogs),
  carePassport: one(carePassports, {
    fields: [users.id],
    references: [carePassports.ownerId],
  }),
  archivedCards: many(archivedCards),
  sharedPassports: many(sharedPassports),
}));

export const routinesRelations = relations(routines, ({ one }) => ({
  owner: one(users, {
    fields: [routines.ownerId],
    references: [users.id],
  }),
}));

export const triggerLogsRelations = relations(triggerLogs, ({ one }) => ({
  owner: one(users, {
    fields: [triggerLogs.ownerId],
    references: [users.id],
  }),
}));

export const carePassportsRelations = relations(carePassports, ({ one }) => ({
  owner: one(users, {
    fields: [carePassports.ownerId],
    references: [users.id],
  }),
}));

export const archivedCardsRelations = relations(archivedCards, ({ one }) => ({
  owner: one(users, {
    fields: [archivedCards.ownerId],
    references: [users.id],
  }),
}));

export const sharedPassportsRelations = relations(sharedPassports, ({ one, many }) => ({
  owner: one(users, {
    fields: [sharedPassports.ownerId],
    references: [users.id],
  }),
  auditLogs: many(passportAuditLogs),
}));

export const passportAuditLogsRelations = relations(passportAuditLogs, ({ one }) => ({
  share: one(sharedPassports, {
    fields: [passportAuditLogs.shareId],
    references: [sharedPassports.id],
  }),
}));
