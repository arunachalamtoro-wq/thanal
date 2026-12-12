import { desc, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";
import {
  archivedCards,
  carePassports,
  InsertUser,
  routines,
  sharedPassports,
  triggerLogs,
  users,
} from "../drizzle/schema";
import {
  CarePassportData,
  DEFAULT_PASSPORT,
  INITIAL_TRIGGER_LOGS,
  PRESET_ROUTINES,
  RoutineContext,
  RoutineItem,
  RoutineStep,
  TriggerLogItem,
} from "../shared/sahachariData";
import { ENV } from "./_core/env";

const IDLE_TIMEOUT_MS = 240_000;
const CONNECTION_LOST_CODES = new Set(["PROTOCOL_CONNECTION_LOST", "ECONNRESET", "EPIPE"]);

function isConnectionLost(error: unknown): boolean {
  const code = (error as { code?: unknown } | null)?.code;
  return typeof code === "string" && CONNECTION_LOST_CODES.has(code);
}

function isReadStatement(query: unknown): boolean {
  const sql = typeof query === "string" ? query : (query as { sql?: unknown } | null)?.sql;
  return typeof sql === "string" && /^\s*(select|show)\b/i.test(sql);
}

function createDb(uri: string) {
  const pool = mysql.createPool({
    uri,
    connectionLimit: 10,
    maxIdle: 5,
    idleTimeout: IDLE_TIMEOUT_MS,
  });

  for (const method of ["query", "execute"] as const) {
    const run = pool[method].bind(pool) as (...args: unknown[]) => Promise<unknown>;
    const runWithRetry = async (...args: unknown[]) => {
      try {
        return await run(...args);
      } catch (error) {
        if (!isReadStatement(args[0]) || !isConnectionLost(error)) throw error;
        return run(...args);
      }
    };
    Object.assign(pool, { [method]: runWithRetry });
  }

  return drizzle(pool);
}

let _db: ReturnType<typeof createDb> | null = null;

export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = createDb(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) {
    throw new Error("User openId is required for upsert");
  }
  const db = await getDb();
  if (!db) throw new Error("Database is not available");

  const values: InsertUser = { openId: user.openId };
  const updateSet: Record<string, unknown> = {};
  const textFields = ["name", "email", "loginMethod"] as const;

  textFields.forEach(field => {
    const value = user[field];
    if (value === undefined) return;
    const normalized = value ?? null;
    values[field] = normalized;
    updateSet[field] = normalized;
  });

  if (user.lastSignedIn !== undefined) {
    values.lastSignedIn = user.lastSignedIn;
    updateSet.lastSignedIn = user.lastSignedIn;
  }
  if (user.role !== undefined) {
    values.role = user.role;
    updateSet.role = user.role;
  } else if (user.openId === ENV.ownerOpenId) {
    values.role = "admin";
    updateSet.role = "admin";
  }
  if (!values.lastSignedIn) values.lastSignedIn = new Date();
  if (Object.keys(updateSet).length === 0) updateSet.lastSignedIn = new Date();

  await db.insert(users).values(values).onDuplicateKeyUpdate({ set: updateSet });
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

export async function listRoutines(): Promise<RoutineItem[]> {
  const db = await getDb();
  if (!db) return PRESET_ROUTINES;

  const rows = await db.select().from(routines).orderBy(desc(routines.id));
  if (rows.length === 0) {
    for (const preset of PRESET_ROUTINES) {
      await db
        .insert(routines)
        .values({
          slug: preset.slug,
          nameEn: preset.nameEn,
          nameMl: preset.nameMl,
          context: preset.context,
          stepsJson: JSON.stringify(preset.steps),
          createdBy: preset.createdBy,
        })
        .onDuplicateKeyUpdate({ set: { nameEn: preset.nameEn } });
    }
    return PRESET_ROUTINES;
  }

  return rows.map(row => ({
    id: row.id,
    slug: row.slug,
    nameEn: row.nameEn,
    nameMl: row.nameMl,
    context: row.context as RoutineContext,
    steps: JSON.parse(row.stepsJson) as RoutineStep[],
    createdBy: row.createdBy,
    createdAt: row.createdAt.toISOString(),
  }));
}

export async function createRoutine(input: {
  slug: string;
  nameEn: string;
  nameMl: string;
  context: RoutineContext;
  steps: RoutineStep[];
  createdBy: string;
}): Promise<RoutineItem> {
  const db = await getDb();
  if (!db) {
    return { ...input, createdAt: new Date().toISOString() };
  }

  await db.insert(routines).values({
    slug: input.slug,
    nameEn: input.nameEn,
    nameMl: input.nameMl,
    context: input.context,
    stepsJson: JSON.stringify(input.steps),
    createdBy: input.createdBy,
  });

  const [created] = await db.select().from(routines).where(eq(routines.slug, input.slug)).limit(1);
  return {
    id: created?.id,
    slug: input.slug,
    nameEn: input.nameEn,
    nameMl: input.nameMl,
    context: input.context,
    steps: input.steps,
    createdBy: input.createdBy,
    createdAt: created?.createdAt.toISOString() ?? new Date().toISOString(),
  };
}

export async function deleteRoutineBySlug(slug: string): Promise<boolean> {
  const db = await getDb();
  if (!db) return true;
  await db.delete(routines).where(eq(routines.slug, slug));
  return true;
}

export async function listTriggerLogs(profileKey = "default"): Promise<TriggerLogItem[]> {
  const db = await getDb();
  if (!db) return INITIAL_TRIGGER_LOGS;

  const rows = await db
    .select()
    .from(triggerLogs)
    .where(eq(triggerLogs.profileKey, profileKey))
    .orderBy(desc(triggerLogs.id))
    .limit(50);

  if (rows.length === 0) {
    for (const seed of INITIAL_TRIGGER_LOGS) {
      await db.insert(triggerLogs).values({
        profileKey,
        triggerTag: seed.triggerTag,
        calmerTag: seed.calmerTag,
        effectiveness: seed.effectiveness,
        context: seed.context,
        loggedBy: seed.loggedBy,
        note: seed.note,
      });
    }
    const seeded = await db
      .select()
      .from(triggerLogs)
      .where(eq(triggerLogs.profileKey, profileKey))
      .orderBy(desc(triggerLogs.id))
      .limit(50);
    return seeded.map(r => ({
      id: r.id,
      triggerTag: r.triggerTag,
      calmerTag: r.calmerTag,
      effectiveness: (r.effectiveness === 1 || r.effectiveness === 2 ? r.effectiveness : 3) as 1 | 2 | 3,
      context: r.context as RoutineContext,
      loggedBy: r.loggedBy,
      note: r.note ?? "",
      createdAt: r.createdAt.toISOString(),
    }));
  }

  return rows.map(r => ({
    id: r.id,
    triggerTag: r.triggerTag,
    calmerTag: r.calmerTag,
    effectiveness: (r.effectiveness === 1 || r.effectiveness === 2 ? r.effectiveness : 3) as 1 | 2 | 3,
    context: r.context as RoutineContext,
    loggedBy: r.loggedBy,
    note: r.note ?? "",
    createdAt: r.createdAt.toISOString(),
  }));
}

export async function addTriggerLog(input: {
  profileKey?: string;
  triggerTag: string;
  calmerTag: string;
  effectiveness: 1 | 2 | 3;
  context: RoutineContext;
  loggedBy: string;
  note?: string;
}): Promise<TriggerLogItem> {
  const db = await getDb();
  const profileKey = input.profileKey ?? "default";
  if (!db) {
    return {
      triggerTag: input.triggerTag,
      calmerTag: input.calmerTag,
      effectiveness: input.effectiveness,
      context: input.context,
      loggedBy: input.loggedBy,
      note: input.note ?? "",
      createdAt: new Date().toISOString(),
    };
  }

  await db.insert(triggerLogs).values({
    profileKey,
    triggerTag: input.triggerTag,
    calmerTag: input.calmerTag,
    effectiveness: input.effectiveness,
    context: input.context,
    loggedBy: input.loggedBy,
    note: input.note ?? "",
  });

  const [latest] = await db
    .select()
    .from(triggerLogs)
    .where(eq(triggerLogs.profileKey, profileKey))
    .orderBy(desc(triggerLogs.id))
    .limit(1);

  return {
    id: latest?.id,
    triggerTag: input.triggerTag,
    calmerTag: input.calmerTag,
    effectiveness: input.effectiveness,
    context: input.context,
    loggedBy: input.loggedBy,
    note: input.note ?? "",
    createdAt: latest?.createdAt.toISOString() ?? new Date().toISOString(),
  };
}

export async function getCarePassport(profileKey = "default"): Promise<CarePassportData> {
  const db = await getDb();
  if (!db) return DEFAULT_PASSPORT;

  const [row] = await db
    .select()
    .from(carePassports)
    .where(eq(carePassports.profileKey, profileKey))
    .limit(1);

  if (!row) {
    await db
      .insert(carePassports)
      .values({
        profileKey: DEFAULT_PASSPORT.profileKey,
        displayName: DEFAULT_PASSPORT.displayName,
        preferredLanguage: DEFAULT_PASSPORT.preferredLanguage,
        communicationStyleEn: DEFAULT_PASSPORT.communicationStyleEn,
        communicationStyleMl: DEFAULT_PASSPORT.communicationStyleMl,
        emergencyContact: DEFAULT_PASSPORT.emergencyContact,
      })
      .onDuplicateKeyUpdate({ set: { displayName: DEFAULT_PASSPORT.displayName } });
    return DEFAULT_PASSPORT;
  }

  return {
    profileKey: row.profileKey,
    displayName: row.displayName,
    preferredLanguage: row.preferredLanguage === "en" ? "en" : "ml",
    communicationStyleEn: row.communicationStyleEn,
    communicationStyleMl: row.communicationStyleMl,
    emergencyContact: row.emergencyContact,
  };
}

export async function saveCarePassport(data: CarePassportData): Promise<CarePassportData> {
  const db = await getDb();
  if (!db) return data;

  await db
    .insert(carePassports)
    .values({
      profileKey: data.profileKey || "default",
      displayName: data.displayName,
      preferredLanguage: data.preferredLanguage,
      communicationStyleEn: data.communicationStyleEn,
      communicationStyleMl: data.communicationStyleMl,
      emergencyContact: data.emergencyContact,
    })
    .onDuplicateKeyUpdate({
      set: {
        displayName: data.displayName,
        preferredLanguage: data.preferredLanguage,
        communicationStyleEn: data.communicationStyleEn,
        communicationStyleMl: data.communicationStyleMl,
        emergencyContact: data.emergencyContact,
      },
    });

  return data;
}

export async function listArchivedCards() {
  const db = await getDb();
  if (!db) return [];
  const rows = await db.select().from(archivedCards).orderBy(desc(archivedCards.id)).limit(30);
  return rows.map(r => ({
    id: r.id,
    titleEn: r.titleEn,
    titleMl: r.titleMl,
    routineSlug: r.routineSlug,
    cardType: r.cardType,
    storageKey: r.storageKey,
    publicUrl: r.publicUrl,
    createdAt: r.createdAt.toISOString(),
  }));
}

export async function saveArchivedCard(input: {
  titleEn: string;
  titleMl: string;
  routineSlug: string;
  cardType: string;
  storageKey: string;
  publicUrl: string;
}) {
  const db = await getDb();
  if (!db) {
    return { id: Date.now(), ...input, createdAt: new Date().toISOString() };
  }
  await db.insert(archivedCards).values(input);
  const [latest] = await db.select().from(archivedCards).orderBy(desc(archivedCards.id)).limit(1);
  return {
    id: latest?.id ?? Date.now(),
    ...input,
    createdAt: latest?.createdAt.toISOString() ?? new Date().toISOString(),
  };
}

export interface SharedPassportSummary {
  id: number;
  token: string;
  displayName: string;
  includeEmergencyContact: boolean;
  pinProtected: boolean;
  expiresAt: string;
  revoked: boolean;
  scanCount: number;
  createdAt: string;
}

export async function createSharedPassport(input: {
  token: string;
  displayName: string;
  communicationStyleEn: string;
  communicationStyleMl: string;
  triggers: string[];
  calmers: string[];
  emergencyContact?: string;
  includeEmergencyContact: boolean;
  accessPin?: string;
  expiresAt: Date;
}): Promise<SharedPassportSummary> {
  const db = await getDb();
  if (!db) {
    return {
      id: Date.now(),
      token: input.token,
      displayName: input.displayName,
      includeEmergencyContact: input.includeEmergencyContact,
      pinProtected: Boolean(input.accessPin),
      expiresAt: input.expiresAt.toISOString(),
      revoked: false,
      scanCount: 0,
      createdAt: new Date().toISOString(),
    };
  }

  await db.insert(sharedPassports).values({
    token: input.token,
    displayName: input.displayName,
    communicationStyleEn: input.communicationStyleEn,
    communicationStyleMl: input.communicationStyleMl,
    triggersJson: JSON.stringify(input.triggers),
    calmersJson: JSON.stringify(input.calmers),
    emergencyContact: input.includeEmergencyContact ? input.emergencyContact ?? null : null,
    includeEmergencyContact: input.includeEmergencyContact,
    accessPin: input.accessPin || null,
    expiresAt: input.expiresAt,
    revoked: false,
    scanCount: 0,
  });

  const [row] = await db
    .select()
    .from(sharedPassports)
    .where(eq(sharedPassports.token, input.token))
    .limit(1);

  return {
    id: row?.id ?? Date.now(),
    token: input.token,
    displayName: input.displayName,
    includeEmergencyContact: input.includeEmergencyContact,
    pinProtected: Boolean(input.accessPin),
    expiresAt: (row?.expiresAt ?? input.expiresAt).toISOString(),
    revoked: false,
    scanCount: row?.scanCount ?? 0,
    createdAt: (row?.createdAt ?? new Date()).toISOString(),
  };
}

export async function listSharedPassports(): Promise<SharedPassportSummary[]> {
  const db = await getDb();
  if (!db) return [];
  const rows = await db.select().from(sharedPassports).orderBy(desc(sharedPassports.id)).limit(20);
  return rows.map(r => ({
    id: r.id,
    token: r.token,
    displayName: r.displayName,
    includeEmergencyContact: r.includeEmergencyContact,
    pinProtected: Boolean(r.accessPin),
    expiresAt: r.expiresAt.toISOString(),
    revoked: r.revoked,
    scanCount: r.scanCount,
    createdAt: r.createdAt.toISOString(),
  }));
}

export async function revokeSharedPassport(token: string): Promise<boolean> {
  const db = await getDb();
  if (!db) return true;
  await db.update(sharedPassports).set({ revoked: true }).where(eq(sharedPassports.token, token));
  return true;
}

export async function viewSharedPassport(token: string, pin?: string) {
  const db = await getDb();
  if (!db) return { status: "not_found" as const };

  const [row] = await db
    .select()
    .from(sharedPassports)
    .where(eq(sharedPassports.token, token))
    .limit(1);

  if (!row) return { status: "not_found" as const };
  if (row.revoked) return { status: "revoked" as const };
  if (row.expiresAt.getTime() < Date.now()) return { status: "expired" as const };

  if (row.accessPin && row.accessPin !== (pin ?? "").trim()) {
    return {
      status: "pin_required" as const,
      wrongPin: Boolean(pin && pin.trim().length > 0),
      displayName: row.displayName,
    };
  }

  const nextCount = row.scanCount + 1;
  await db
    .update(sharedPassports)
    .set({ scanCount: nextCount })
    .where(eq(sharedPassports.id, row.id));

  return {
    status: "ok" as const,
    passport: {
      token: row.token,
      displayName: row.displayName,
      communicationStyleEn: row.communicationStyleEn,
      communicationStyleMl: row.communicationStyleMl,
      triggers: JSON.parse(row.triggersJson) as string[],
      calmers: JSON.parse(row.calmersJson) as string[],
      emergencyContact: row.includeEmergencyContact ? row.emergencyContact : null,
      includeEmergencyContact: row.includeEmergencyContact,
      expiresAt: row.expiresAt.toISOString(),
      scanCount: nextCount,
    },
  };
}
