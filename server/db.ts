import crypto from "node:crypto";
import { and, desc, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";
import {
  archivedCards,
  carePassports,
  InsertUser,
  passportAuditLogs,
  routines,
  sharedPassports,
  triggerLogs,
  users,
} from "../drizzle/schema";
import {
  CarePassportData,
  DEFAULT_PASSPORT,
  PRESET_ROUTINES,
  RoutineContext,
  RoutineItem,
  RoutineStep,
  TriggerLogItem,
} from "../shared/thanalData";
import { ENV } from "./_core/env";

const IDLE_TIMEOUT_MS = 240_000;
const CONNECTION_LOST_CODES = new Set(["PROTOCOL_CONNECTION_LOST", "ECONNRESET", "EPIPE"]);
const SCRYPT_KEYLEN = 64;
const SCRYPT_PARAMS = { N: 16384, r: 8, p: 1 } as const;
const MAX_FAILED_PIN_ATTEMPTS = 5;
const PIN_LOCKOUT_MS = 15 * 60 * 1000;

export const GENERIC_PASSPORT_UNAVAILABLE_MSG =
  "This Care Passport is unavailable, expired, or has been revoked.";
export const GENERIC_PASSPORT_DENIED_MSG =
  "Unable to unlock Care Passport. Please check your link and PIN.";
export const GENERIC_PASSPORT_LOCKED_MSG =
  "Too many incorrect attempts. Please try again later.";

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

function assertDbOrTestFallback(db: ReturnType<typeof createDb> | null): asserts db is null {
  if (!db && process.env.NODE_ENV === "production") {
    throw new Error("Database is not configured");
  }
}

/** Hash a user PIN using Node's scrypt with a random 16-byte salt. */
export function hashPin(pin: string): string {
  const normalized = pin.trim();
  const saltHex = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(normalized, saltHex, SCRYPT_KEYLEN, SCRYPT_PARAMS);
  return `scrypt$${saltHex}$${derived.toString("hex")}`;
}

/** Constant-time verification of a candidate PIN against a stored scrypt hash. */
export function verifyPin(pin: string, storedHash: string | null | undefined): boolean {
  if (!storedHash || !pin) return false;
  const parts = storedHash.split("$");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  const [, saltHex, hashHex] = parts;
  if (!saltHex || !hashHex || !/^[0-9a-f]+$/i.test(hashHex)) return false;

  const expected = Buffer.from(hashHex, "hex");
  const derived = crypto.scryptSync(pin.trim(), saltHex, expected.length, SCRYPT_PARAMS);
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

/** One-way fingerprint for audit logs so raw tokens and IPs are never stored in logs. */
export function hashIdentifier(value: string): string {
  return crypto.createHash("sha256").update(value).digest("hex").slice(0, 32);
}

export function deriveOwnerProfileKey(ownerId: number): string {
  return `user-${ownerId}`;
}

// Non-production in-memory fallback store so security & API tests run with zero live DB credentials.
interface MemRoutine {
  id: number;
  ownerId: number;
  slug: string;
  nameEn: string;
  nameMl: string;
  context: RoutineContext;
  steps: RoutineStep[];
  createdBy: string;
  createdAt: Date;
}

interface MemTriggerLog {
  id: number;
  ownerId: number;
  profileKey: string;
  clientSyncId: string | null;
  triggerTag: string;
  calmerTag: string;
  effectiveness: 1 | 2 | 3;
  context: RoutineContext;
  loggedBy: string;
  note: string;
  createdAt: Date;
}

interface MemArchivedCard {
  id: number;
  ownerId: number;
  titleEn: string;
  titleMl: string;
  routineSlug: string;
  cardType: string;
  storageKey: string;
  includeEmergencyContact: boolean;
  createdAt: Date;
}

interface MemSharedPassport {
  id: number;
  ownerId: number;
  token: string;
  displayName: string;
  communicationStyleEn: string;
  communicationStyleMl: string;
  triggersJson: string;
  calmersJson: string;
  emergencyContact: string | null;
  includeEmergencyContact: boolean;
  accessPin: string | null;
  failedPinAttempts: number;
  pinLockedUntil: Date | null;
  expiresAt: Date;
  revoked: boolean;
  scanCount: number;
  lastAccessedAt: Date | null;
  createdAt: Date;
}

export interface MemAuditLog {
  id: number;
  ownerId: number | null;
  shareId: number | null;
  tokenFingerprint: string;
  eventType: string;
  ipHash: string | null;
  success: boolean;
  reason: string | null;
  createdAt: Date;
}

let memSeq = 1;
const memRoutines: MemRoutine[] = [];
const memTriggerLogs: MemTriggerLog[] = [];
const memCarePassports = new Map<number, CarePassportData>();
const memArchivedCards: MemArchivedCard[] = [];
const memSharedPassports: MemSharedPassport[] = [];
const memAuditLogs: MemAuditLog[] = [];

export function __resetInMemoryDbForTests() {
  memSeq = 1;
  memRoutines.length = 0;
  memTriggerLogs.length = 0;
  memCarePassports.clear();
  memArchivedCards.length = 0;
  memSharedPassports.length = 0;
  memAuditLogs.length = 0;
}

export function __getAuditLogsForTests(): MemAuditLog[] {
  return [...memAuditLogs];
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

export async function listRoutines(ownerId: number): Promise<RoutineItem[]> {
  const db = await getDb();
  if (!db) {
    assertDbOrTestFallback(db);
    const owned = memRoutines
      .filter(r => r.ownerId === ownerId)
      .sort((a, b) => b.id - a.id)
      .map(r => ({
        id: r.id,
        slug: r.slug,
        nameEn: r.nameEn,
        nameMl: r.nameMl,
        context: r.context,
        steps: r.steps,
        createdBy: r.createdBy,
        createdAt: r.createdAt.toISOString(),
      }));
    return [...owned, ...PRESET_ROUTINES];
  }

  const rows = await db
    .select()
    .from(routines)
    .where(eq(routines.ownerId, ownerId))
    .orderBy(desc(routines.id));

  const owned: RoutineItem[] = rows.map(row => ({
    id: row.id,
    slug: row.slug,
    nameEn: row.nameEn,
    nameMl: row.nameMl,
    context: row.context as RoutineContext,
    steps: JSON.parse(row.stepsJson) as RoutineStep[],
    createdBy: row.createdBy,
    createdAt: row.createdAt.toISOString(),
  }));

  const seen = new Set(owned.map(r => r.slug));
  const combined = [...owned];
  for (const preset of PRESET_ROUTINES) {
    if (!seen.has(preset.slug)) {
      combined.push(preset);
    }
  }
  return combined;
}

export async function createRoutine(
  ownerId: number,
  input: {
    slug: string;
    nameEn: string;
    nameMl: string;
    context: RoutineContext;
    steps: RoutineStep[];
    createdBy: string;
  }
): Promise<RoutineItem> {
  const db = await getDb();
  if (!db) {
    assertDbOrTestFallback(db);
    const row: MemRoutine = {
      id: memSeq++,
      ownerId,
      slug: input.slug,
      nameEn: input.nameEn,
      nameMl: input.nameMl,
      context: input.context,
      steps: input.steps,
      createdBy: input.createdBy,
      createdAt: new Date(),
    };
    memRoutines.push(row);
    return {
      id: row.id,
      slug: row.slug,
      nameEn: row.nameEn,
      nameMl: row.nameMl,
      context: row.context,
      steps: row.steps,
      createdBy: row.createdBy,
      createdAt: row.createdAt.toISOString(),
    };
  }

  await db.insert(routines).values({
    ownerId,
    slug: input.slug,
    nameEn: input.nameEn,
    nameMl: input.nameMl,
    context: input.context,
    stepsJson: JSON.stringify(input.steps),
    createdBy: input.createdBy,
  });

  const [created] = await db
    .select()
    .from(routines)
    .where(and(eq(routines.slug, input.slug), eq(routines.ownerId, ownerId)))
    .limit(1);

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

export async function deleteRoutineBySlug(ownerId: number, slug: string): Promise<boolean> {
  const db = await getDb();
  if (!db) {
    assertDbOrTestFallback(db);
    const idx = memRoutines.findIndex(r => r.slug === slug && r.ownerId === ownerId);
    if (idx === -1) return false;
    memRoutines.splice(idx, 1);
    return true;
  }

  const [existing] = await db
    .select({ id: routines.id })
    .from(routines)
    .where(and(eq(routines.slug, slug), eq(routines.ownerId, ownerId)))
    .limit(1);

  if (!existing) return false;

  await db.delete(routines).where(and(eq(routines.id, existing.id), eq(routines.ownerId, ownerId)));
  return true;
}

export async function listTriggerLogs(ownerId: number): Promise<TriggerLogItem[]> {
  const db = await getDb();
  if (!db) {
    assertDbOrTestFallback(db);
    return memTriggerLogs
      .filter(r => r.ownerId === ownerId)
      .sort((a, b) => b.id - a.id)
      .slice(0, 50)
      .map(r => ({
        id: r.id,
        triggerTag: r.triggerTag,
        calmerTag: r.calmerTag,
        effectiveness: r.effectiveness,
        context: r.context,
        loggedBy: r.loggedBy,
        note: r.note,
        createdAt: r.createdAt.toISOString(),
      }));
  }

  const rows = await db
    .select()
    .from(triggerLogs)
    .where(eq(triggerLogs.ownerId, ownerId))
    .orderBy(desc(triggerLogs.id))
    .limit(50);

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

export async function addTriggerLog(
  ownerId: number,
  input: {
    triggerTag: string;
    calmerTag: string;
    effectiveness: 1 | 2 | 3;
    context: RoutineContext;
    loggedBy: string;
    note?: string;
    clientSyncId?: string;
  }
): Promise<TriggerLogItem> {
  const profileKey = deriveOwnerProfileKey(ownerId);
  const clientSyncId = input.clientSyncId?.trim() || null;
  const db = await getDb();

  if (!db) {
    assertDbOrTestFallback(db);
    if (clientSyncId) {
      const existing = memTriggerLogs.find(
        r => r.ownerId === ownerId && r.clientSyncId === clientSyncId
      );
      if (existing) {
        return {
          id: existing.id,
          triggerTag: existing.triggerTag,
          calmerTag: existing.calmerTag,
          effectiveness: existing.effectiveness,
          context: existing.context,
          loggedBy: existing.loggedBy,
          note: existing.note,
          createdAt: existing.createdAt.toISOString(),
        };
      }
    }

    const row: MemTriggerLog = {
      id: memSeq++,
      ownerId,
      profileKey,
      clientSyncId,
      triggerTag: input.triggerTag,
      calmerTag: input.calmerTag,
      effectiveness: input.effectiveness,
      context: input.context,
      loggedBy: input.loggedBy,
      note: input.note ?? "",
      createdAt: new Date(),
    };
    memTriggerLogs.push(row);
    return {
      id: row.id,
      triggerTag: row.triggerTag,
      calmerTag: row.calmerTag,
      effectiveness: row.effectiveness,
      context: row.context,
      loggedBy: row.loggedBy,
      note: row.note,
      createdAt: row.createdAt.toISOString(),
    };
  }

  if (clientSyncId) {
    const [existing] = await db
      .select()
      .from(triggerLogs)
      .where(and(eq(triggerLogs.ownerId, ownerId), eq(triggerLogs.clientSyncId, clientSyncId)))
      .limit(1);
    if (existing) {
      return {
        id: existing.id,
        triggerTag: existing.triggerTag,
        calmerTag: existing.calmerTag,
        effectiveness: (existing.effectiveness === 1 || existing.effectiveness === 2
          ? existing.effectiveness
          : 3) as 1 | 2 | 3,
        context: existing.context as RoutineContext,
        loggedBy: existing.loggedBy,
        note: existing.note ?? "",
        createdAt: existing.createdAt.toISOString(),
      };
    }
  }

  await db.insert(triggerLogs).values({
    ownerId,
    profileKey,
    clientSyncId,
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
    .where(eq(triggerLogs.ownerId, ownerId))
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

function createInitialOwnerPassport(ownerId: number): CarePassportData {
  return {
    profileKey: deriveOwnerProfileKey(ownerId),
    displayName: "Care Profile",
    preferredLanguage: DEFAULT_PASSPORT.preferredLanguage,
    communicationStyleEn: DEFAULT_PASSPORT.communicationStyleEn,
    communicationStyleMl: DEFAULT_PASSPORT.communicationStyleMl,
    emergencyContact: "",
  };
}

export async function getCarePassport(ownerId: number): Promise<CarePassportData> {
  const profileKey = deriveOwnerProfileKey(ownerId);
  const db = await getDb();

  if (!db) {
    assertDbOrTestFallback(db);
    return memCarePassports.get(ownerId) ?? createInitialOwnerPassport(ownerId);
  }

  const [row] = await db
    .select()
    .from(carePassports)
    .where(eq(carePassports.ownerId, ownerId))
    .limit(1);

  if (!row) {
    return createInitialOwnerPassport(ownerId);
  }

  return {
    profileKey,
    displayName: row.displayName,
    preferredLanguage: row.preferredLanguage === "en" ? "en" : "ml",
    communicationStyleEn: row.communicationStyleEn,
    communicationStyleMl: row.communicationStyleMl,
    emergencyContact: row.emergencyContact,
  };
}

export async function saveCarePassport(
  ownerId: number,
  data: Omit<CarePassportData, "profileKey">
): Promise<CarePassportData> {
  const profileKey = deriveOwnerProfileKey(ownerId);
  const next: CarePassportData = {
    profileKey,
    displayName: data.displayName,
    preferredLanguage: data.preferredLanguage,
    communicationStyleEn: data.communicationStyleEn,
    communicationStyleMl: data.communicationStyleMl,
    emergencyContact: data.emergencyContact,
  };

  const db = await getDb();
  if (!db) {
    assertDbOrTestFallback(db);
    memCarePassports.set(ownerId, next);
    return next;
  }

  await db
    .insert(carePassports)
    .values({
      ownerId,
      profileKey,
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

  return next;
}

export interface ArchivedCardRecord {
  id: number;
  titleEn: string;
  titleMl: string;
  routineSlug: string;
  cardType: string;
  storageKey: string;
  includeEmergencyContact: boolean;
  createdAt: string;
}

export async function listArchivedCards(ownerId: number): Promise<ArchivedCardRecord[]> {
  const db = await getDb();
  if (!db) {
    assertDbOrTestFallback(db);
    return memArchivedCards
      .filter(c => c.ownerId === ownerId)
      .sort((a, b) => b.id - a.id)
      .slice(0, 30)
      .map(r => ({
        id: r.id,
        titleEn: r.titleEn,
        titleMl: r.titleMl,
        routineSlug: r.routineSlug,
        cardType: r.cardType,
        storageKey: r.storageKey,
        includeEmergencyContact: r.includeEmergencyContact,
        createdAt: r.createdAt.toISOString(),
      }));
  }

  const rows = await db
    .select()
    .from(archivedCards)
    .where(eq(archivedCards.ownerId, ownerId))
    .orderBy(desc(archivedCards.id))
    .limit(30);

  return rows.map(r => ({
    id: r.id,
    titleEn: r.titleEn,
    titleMl: r.titleMl,
    routineSlug: r.routineSlug,
    cardType: r.cardType,
    storageKey: r.storageKey,
    includeEmergencyContact: r.includeEmergencyContact,
    createdAt: r.createdAt.toISOString(),
  }));
}

export async function saveArchivedCard(
  ownerId: number,
  input: {
    titleEn: string;
    titleMl: string;
    routineSlug: string;
    cardType: string;
    storageKey: string;
    includeEmergencyContact: boolean;
  }
): Promise<ArchivedCardRecord> {
  const db = await getDb();
  if (!db) {
    assertDbOrTestFallback(db);
    const row: MemArchivedCard = {
      id: memSeq++,
      ownerId,
      titleEn: input.titleEn,
      titleMl: input.titleMl,
      routineSlug: input.routineSlug,
      cardType: input.cardType,
      storageKey: input.storageKey,
      includeEmergencyContact: input.includeEmergencyContact,
      createdAt: new Date(),
    };
    memArchivedCards.push(row);
    return {
      id: row.id,
      titleEn: row.titleEn,
      titleMl: row.titleMl,
      routineSlug: row.routineSlug,
      cardType: row.cardType,
      storageKey: row.storageKey,
      includeEmergencyContact: row.includeEmergencyContact,
      createdAt: row.createdAt.toISOString(),
    };
  }

  await db.insert(archivedCards).values({
    ownerId,
    titleEn: input.titleEn,
    titleMl: input.titleMl,
    routineSlug: input.routineSlug,
    cardType: input.cardType,
    storageKey: input.storageKey,
    includeEmergencyContact: input.includeEmergencyContact,
  });

  const [latest] = await db
    .select()
    .from(archivedCards)
    .where(eq(archivedCards.ownerId, ownerId))
    .orderBy(desc(archivedCards.id))
    .limit(1);

  return {
    id: latest?.id ?? Date.now(),
    titleEn: input.titleEn,
    titleMl: input.titleMl,
    routineSlug: input.routineSlug,
    cardType: input.cardType,
    storageKey: input.storageKey,
    includeEmergencyContact: input.includeEmergencyContact,
    createdAt: latest?.createdAt.toISOString() ?? new Date().toISOString(),
  };
}

export async function getArchivedCardById(
  ownerId: number,
  cardId: number
): Promise<ArchivedCardRecord | null> {
  const db = await getDb();
  if (!db) {
    assertDbOrTestFallback(db);
    const row = memArchivedCards.find(c => c.id === cardId && c.ownerId === ownerId);
    if (!row) return null;
    return {
      id: row.id,
      titleEn: row.titleEn,
      titleMl: row.titleMl,
      routineSlug: row.routineSlug,
      cardType: row.cardType,
      storageKey: row.storageKey,
      includeEmergencyContact: row.includeEmergencyContact,
      createdAt: row.createdAt.toISOString(),
    };
  }

  const [row] = await db
    .select()
    .from(archivedCards)
    .where(and(eq(archivedCards.id, cardId), eq(archivedCards.ownerId, ownerId)))
    .limit(1);

  if (!row) return null;
  return {
    id: row.id,
    titleEn: row.titleEn,
    titleMl: row.titleMl,
    routineSlug: row.routineSlug,
    cardType: row.cardType,
    storageKey: row.storageKey,
    includeEmergencyContact: row.includeEmergencyContact,
    createdAt: row.createdAt.toISOString(),
  };
}

export async function deleteArchivedCard(ownerId: number, cardId: number): Promise<boolean> {
  const db = await getDb();
  if (!db) {
    assertDbOrTestFallback(db);
    const idx = memArchivedCards.findIndex(c => c.id === cardId && c.ownerId === ownerId);
    if (idx === -1) return false;
    memArchivedCards.splice(idx, 1);
    return true;
  }

  const [existing] = await db
    .select({ id: archivedCards.id })
    .from(archivedCards)
    .where(and(eq(archivedCards.id, cardId), eq(archivedCards.ownerId, ownerId)))
    .limit(1);

  if (!existing) return false;
  await db
    .delete(archivedCards)
    .where(and(eq(archivedCards.id, existing.id), eq(archivedCards.ownerId, ownerId)));
  return true;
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

export async function recordPassportAuditEvent(event: {
  ownerId: number | null;
  shareId: number | null;
  tokenFingerprint: string;
  eventType:
    | "create"
    | "view_ok"
    | "view_denied"
    | "pin_failed"
    | "pin_locked"
    | "rate_limited"
    | "revoke";
  ipHash: string | null;
  success: boolean;
  reason?: string;
}) {
  console.info(
    JSON.stringify({
      audit: "passport",
      eventType: event.eventType,
      shareId: event.shareId,
      tokenFingerprint: event.tokenFingerprint,
      ipHash: event.ipHash,
      success: event.success,
      reason: event.reason ?? null,
    })
  );

  const db = await getDb();
  if (!db) {
    if (process.env.NODE_ENV !== "production") {
      memAuditLogs.push({
        id: memSeq++,
        ownerId: event.ownerId,
        shareId: event.shareId,
        tokenFingerprint: event.tokenFingerprint,
        eventType: event.eventType,
        ipHash: event.ipHash,
        success: event.success,
        reason: event.reason ?? null,
        createdAt: new Date(),
      });
    }
    return;
  }

  try {
    await db.insert(passportAuditLogs).values({
      ownerId: event.ownerId,
      shareId: event.shareId,
      tokenFingerprint: event.tokenFingerprint,
      eventType: event.eventType,
      ipHash: event.ipHash,
      success: event.success,
      reason: event.reason ?? null,
    });
  } catch (err) {
    console.warn("[Audit] Failed to persist passport audit log:", err);
  }
}

export async function createSharedPassport(
  ownerId: number,
  input: {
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
    clientIp?: string;
  }
): Promise<SharedPassportSummary> {
  const normalizedPin = input.accessPin?.trim();
  const hashedPin = normalizedPin ? hashPin(normalizedPin) : null;
  const consentedEmergency = input.includeEmergencyContact
    ? input.emergencyContact?.trim() || null
    : null;
  const tokenFingerprint = hashIdentifier(input.token);
  const ipHash = input.clientIp ? hashIdentifier(input.clientIp) : null;

  const db = await getDb();
  if (!db) {
    assertDbOrTestFallback(db);
    const row: MemSharedPassport = {
      id: memSeq++,
      ownerId,
      token: input.token,
      displayName: input.displayName,
      communicationStyleEn: input.communicationStyleEn,
      communicationStyleMl: input.communicationStyleMl,
      triggersJson: JSON.stringify(input.triggers),
      calmersJson: JSON.stringify(input.calmers),
      emergencyContact: consentedEmergency,
      includeEmergencyContact: input.includeEmergencyContact,
      accessPin: hashedPin,
      failedPinAttempts: 0,
      pinLockedUntil: null,
      expiresAt: input.expiresAt,
      revoked: false,
      scanCount: 0,
      lastAccessedAt: null,
      createdAt: new Date(),
    };
    memSharedPassports.push(row);
    await recordPassportAuditEvent({
      ownerId,
      shareId: row.id,
      tokenFingerprint,
      eventType: "create",
      ipHash,
      success: true,
    });
    return {
      id: row.id,
      token: row.token,
      displayName: row.displayName,
      includeEmergencyContact: row.includeEmergencyContact,
      pinProtected: Boolean(hashedPin),
      expiresAt: row.expiresAt.toISOString(),
      revoked: false,
      scanCount: 0,
      createdAt: row.createdAt.toISOString(),
    };
  }

  await db.insert(sharedPassports).values({
    ownerId,
    token: input.token,
    displayName: input.displayName,
    communicationStyleEn: input.communicationStyleEn,
    communicationStyleMl: input.communicationStyleMl,
    triggersJson: JSON.stringify(input.triggers),
    calmersJson: JSON.stringify(input.calmers),
    emergencyContact: consentedEmergency,
    includeEmergencyContact: input.includeEmergencyContact,
    accessPin: hashedPin,
    failedPinAttempts: 0,
    pinLockedUntil: null,
    expiresAt: input.expiresAt,
    revoked: false,
    scanCount: 0,
  });

  const [row] = await db
    .select()
    .from(sharedPassports)
    .where(and(eq(sharedPassports.token, input.token), eq(sharedPassports.ownerId, ownerId)))
    .limit(1);

  await recordPassportAuditEvent({
    ownerId,
    shareId: row?.id ?? null,
    tokenFingerprint,
    eventType: "create",
    ipHash,
    success: true,
  });

  return {
    id: row?.id ?? Date.now(),
    token: input.token,
    displayName: input.displayName,
    includeEmergencyContact: input.includeEmergencyContact,
    pinProtected: Boolean(hashedPin),
    expiresAt: (row?.expiresAt ?? input.expiresAt).toISOString(),
    revoked: false,
    scanCount: row?.scanCount ?? 0,
    createdAt: (row?.createdAt ?? new Date()).toISOString(),
  };
}

export async function listSharedPassports(ownerId: number): Promise<SharedPassportSummary[]> {
  const db = await getDb();
  if (!db) {
    assertDbOrTestFallback(db);
    return memSharedPassports
      .filter(r => r.ownerId === ownerId)
      .sort((a, b) => b.id - a.id)
      .slice(0, 20)
      .map(r => ({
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

  const rows = await db
    .select()
    .from(sharedPassports)
    .where(eq(sharedPassports.ownerId, ownerId))
    .orderBy(desc(sharedPassports.id))
    .limit(20);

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

export async function revokeSharedPassport(
  ownerId: number,
  token: string,
  clientIp?: string
): Promise<boolean> {
  const tokenFingerprint = hashIdentifier(token);
  const ipHash = clientIp ? hashIdentifier(clientIp) : null;
  const db = await getDb();

  if (!db) {
    assertDbOrTestFallback(db);
    const row = memSharedPassports.find(r => r.token === token && r.ownerId === ownerId);
    if (!row) {
      await recordPassportAuditEvent({
        ownerId,
        shareId: null,
        tokenFingerprint,
        eventType: "revoke",
        ipHash,
        success: false,
        reason: "not_found_or_forbidden",
      });
      return false;
    }
    row.revoked = true;
    await recordPassportAuditEvent({
      ownerId,
      shareId: row.id,
      tokenFingerprint,
      eventType: "revoke",
      ipHash,
      success: true,
    });
    return true;
  }

  const [existing] = await db
    .select({ id: sharedPassports.id })
    .from(sharedPassports)
    .where(and(eq(sharedPassports.token, token), eq(sharedPassports.ownerId, ownerId)))
    .limit(1);

  if (!existing) {
    await recordPassportAuditEvent({
      ownerId,
      shareId: null,
      tokenFingerprint,
      eventType: "revoke",
      ipHash,
      success: false,
      reason: "not_found_or_forbidden",
    });
    return false;
  }

  await db
    .update(sharedPassports)
    .set({ revoked: true })
    .where(and(eq(sharedPassports.id, existing.id), eq(sharedPassports.ownerId, ownerId)));

  await recordPassportAuditEvent({
    ownerId,
    shareId: existing.id,
    tokenFingerprint,
    eventType: "revoke",
    ipHash,
    success: true,
  });
  return true;
}

export type ViewSharedPassportResult =
  | {
      status: "unavailable";
      message: string;
    }
  | {
      status: "pin_required";
      message: string;
    }
  | {
      status: "denied";
      message: string;
    }
  | {
      status: "locked";
      message: string;
    }
  | {
      status: "ok";
      passport: {
        displayName: string;
        communicationStyleEn: string;
        communicationStyleMl: string;
        triggers: string[];
        calmers: string[];
        emergencyContact: string | null;
        includeEmergencyContact: boolean;
        expiresAt: string;
      };
    };

export async function viewSharedPassport(
  token: string,
  pin?: string,
  clientIp = "unknown"
): Promise<ViewSharedPassportResult> {
  const tokenFingerprint = hashIdentifier(token);
  const ipHash = hashIdentifier(clientIp);
  const candidatePin = pin?.trim() ?? "";
  const hasCandidatePin = candidatePin.length > 0;
  const db = await getDb();

  let row:
    | {
        id: number;
        ownerId: number | null;
        displayName: string;
        communicationStyleEn: string;
        communicationStyleMl: string;
        triggersJson: string;
        calmersJson: string;
        emergencyContact: string | null;
        includeEmergencyContact: boolean;
        accessPin: string | null;
        failedPinAttempts: number;
        pinLockedUntil: Date | null;
        expiresAt: Date;
        revoked: boolean;
        scanCount: number;
      }
    | undefined;

  if (!db) {
    assertDbOrTestFallback(db);
    row = memSharedPassports.find(r => r.token === token);
  } else {
    const [found] = await db
      .select()
      .from(sharedPassports)
      .where(eq(sharedPassports.token, token))
      .limit(1);
    row = found;
  }

  if (!row || row.revoked || row.expiresAt.getTime() <= Date.now()) {
    const reason = !row ? "not_found" : row.revoked ? "revoked" : "expired";
    await recordPassportAuditEvent({
      ownerId: row?.ownerId ?? null,
      shareId: row?.id ?? null,
      tokenFingerprint,
      eventType: "view_denied",
      ipHash,
      success: false,
      reason,
    });
    // Do not leak whether a token exists when a PIN attempt is made.
    if (hasCandidatePin) {
      return { status: "denied", message: GENERIC_PASSPORT_DENIED_MSG };
    }
    return { status: "unavailable", message: GENERIC_PASSPORT_UNAVAILABLE_MSG };
  }

  if (row.accessPin) {
    if (row.pinLockedUntil && row.pinLockedUntil.getTime() > Date.now()) {
      await recordPassportAuditEvent({
        ownerId: row.ownerId ?? null,
        shareId: row.id,
        tokenFingerprint,
        eventType: "pin_locked",
        ipHash,
        success: false,
        reason: "lockout_active",
      });
      return { status: "locked", message: GENERIC_PASSPORT_LOCKED_MSG };
    }

    if (!hasCandidatePin) {
      return {
        status: "pin_required",
        message: "A caregiver PIN is required to view this Care Passport.",
      };
    }

    if (!verifyPin(candidatePin, row.accessPin)) {
      const nextAttempts = row.failedPinAttempts + 1;
      const shouldLock = nextAttempts >= MAX_FAILED_PIN_ATTEMPTS;
      const lockedUntil = shouldLock ? new Date(Date.now() + PIN_LOCKOUT_MS) : null;

      if (!db) {
        const memRow = memSharedPassports.find(r => r.id === row!.id);
        if (memRow) {
          memRow.failedPinAttempts = nextAttempts;
          memRow.pinLockedUntil = lockedUntil;
        }
      } else {
        await db
          .update(sharedPassports)
          .set({
            failedPinAttempts: nextAttempts,
            pinLockedUntil: lockedUntil,
          })
          .where(eq(sharedPassports.id, row.id));
      }

      await recordPassportAuditEvent({
        ownerId: row.ownerId ?? null,
        shareId: row.id,
        tokenFingerprint,
        eventType: shouldLock ? "pin_locked" : "pin_failed",
        ipHash,
        success: false,
        reason: shouldLock ? "max_attempts_exceeded" : "invalid_pin",
      });

      if (shouldLock) {
        return { status: "locked", message: GENERIC_PASSPORT_LOCKED_MSG };
      }
      return { status: "denied", message: GENERIC_PASSPORT_DENIED_MSG };
    }
  }

  const nextCount = row.scanCount + 1;
  const now = new Date();
  if (!db) {
    const memRow = memSharedPassports.find(r => r.id === row!.id);
    if (memRow) {
      memRow.scanCount = nextCount;
      memRow.failedPinAttempts = 0;
      memRow.pinLockedUntil = null;
      memRow.lastAccessedAt = now;
    }
  } else {
    await db
      .update(sharedPassports)
      .set({
        scanCount: nextCount,
        failedPinAttempts: 0,
        pinLockedUntil: null,
        lastAccessedAt: now,
      })
      .where(eq(sharedPassports.id, row.id));
  }

  await recordPassportAuditEvent({
    ownerId: row.ownerId ?? null,
    shareId: row.id,
    tokenFingerprint,
    eventType: "view_ok",
    ipHash,
    success: true,
  });

  return {
    status: "ok",
    passport: {
      displayName: row.displayName,
      communicationStyleEn: row.communicationStyleEn,
      communicationStyleMl: row.communicationStyleMl,
      triggers: JSON.parse(row.triggersJson) as string[],
      calmers: JSON.parse(row.calmersJson) as string[],
      emergencyContact: row.includeEmergencyContact ? row.emergencyContact : null,
      includeEmergencyContact: row.includeEmergencyContact,
      expiresAt: row.expiresAt.toISOString(),
    },
  };
}
