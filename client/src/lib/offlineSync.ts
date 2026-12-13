import { CarePassportData, RoutineContext, TriggerLogItem } from "@shared/thanalData";

export type SyncItemStatus = "pending" | "syncing" | "synced" | "error";

export type SyncQueueOperation =
  | {
      clientId: string;
      kind: "trigger_log";
      payload: {
        triggerTag: string;
        calmerTag: string;
        effectiveness: 1 | 2 | 3;
        context: RoutineContext;
        loggedBy: string;
        note: string;
        createdAt: string;
      };
      status: SyncItemStatus;
      attempts: number;
      lastError?: string;
      createdAt: string;
      updatedAt: string;
    }
  | {
      clientId: string;
      kind: "passport_update";
      payload: Omit<CarePassportData, "profileKey">;
      status: SyncItemStatus;
      attempts: number;
      lastError?: string;
      createdAt: string;
      updatedAt: string;
    };

const QUEUE_STORAGE_KEY = "thanal_sync_queue_v2";
const LEGACY_LOGS_KEY = "thanal_pending_sync_logs";

/**
 * Generates a collision-resistant client ID used as an idempotency key
 * for offline queued mutations across reloads and retries.
 */
export function generateClientId(prefix = "op"): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Reads the persisted sync queue from localStorage, migrating any legacy
 * `thanal_pending_sync_logs` entries into the structured v2 queue once.
 */
export function loadSyncQueue(): SyncQueueOperation[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(QUEUE_STORAGE_KEY);
    const current: SyncQueueOperation[] = raw ? JSON.parse(raw) : [];
    const valid = Array.isArray(current)
      ? current.map(item =>
          // Recover items left in 'syncing' if the page was reloaded mid-flight
          item.status === "syncing" ? { ...item, status: "pending" as const } : item
        )
      : [];

    // One-time migration from legacy array if present
    const legacyRaw = localStorage.getItem(LEGACY_LOGS_KEY);
    if (legacyRaw) {
      try {
        const legacyItems = JSON.parse(legacyRaw) as TriggerLogItem[];
        if (Array.isArray(legacyItems) && legacyItems.length > 0) {
          const existingIds = new Set(valid.map(v => v.clientId));
          for (const item of legacyItems) {
            const clientId = item.clientId || generateClientId("log");
            if (existingIds.has(clientId)) continue;
            const createdIso =
              item.createdAt instanceof Date
                ? item.createdAt.toISOString()
                : item.createdAt || new Date().toISOString();
            valid.push({
              clientId,
              kind: "trigger_log",
              payload: {
                triggerTag: item.triggerTag,
                calmerTag: item.calmerTag,
                effectiveness: item.effectiveness,
                context: item.context,
                loggedBy: item.loggedBy,
                note: item.note || "",
                createdAt: createdIso,
              },
              status: "pending",
              attempts: 0,
              createdAt: createdIso,
              updatedAt: new Date().toISOString(),
            });
          }
        }
      } catch {
        // ignore corrupt legacy queue
      }
      localStorage.removeItem(LEGACY_LOGS_KEY);
      saveSyncQueue(valid);
    }

    return valid;
  } catch {
    return [];
  }
}

export function saveSyncQueue(queue: SyncQueueOperation[]): void {
  if (typeof window === "undefined") return;
  try {
    // Keep at most the 25 most recent synced items for audit visibility, plus all non-synced items
    const active = queue.filter(q => q.status !== "synced");
    const synced = queue.filter(q => q.status === "synced").slice(0, 10);
    localStorage.setItem(QUEUE_STORAGE_KEY, JSON.stringify([...active, ...synced]));
  } catch {
    // ignore storage quota errors
  }
}

/**
 * Enqueues a trigger log write, coalescing identical double-submissions within 5 seconds
 * and preserving a stable idempotency clientId.
 */
export function enqueueTriggerLog(
  queue: SyncQueueOperation[],
  input: {
    clientId?: string;
    triggerTag: string;
    calmerTag: string;
    effectiveness: 1 | 2 | 3;
    context: RoutineContext;
    loggedBy: string;
    note: string;
    createdAt: string;
    status?: SyncItemStatus;
    lastError?: string;
  }
): { queue: SyncQueueOperation[]; clientId: string; deduplicated: boolean } {
  const clientId = input.clientId || generateClientId("log");
  const now = Date.now();

  const existingById = queue.find(q => q.clientId === clientId);
  if (existingById) {
    return { queue, clientId, deduplicated: true };
  }

  const recentDup = queue.find(
    q =>
      q.kind === "trigger_log" &&
      q.status !== "synced" &&
      q.payload.triggerTag === input.triggerTag &&
      q.payload.calmerTag === input.calmerTag &&
      q.payload.note === input.note &&
      now - new Date(q.createdAt).getTime() < 5000
  );
  if (recentDup) {
    return { queue, clientId: recentDup.clientId, deduplicated: true };
  }

  const op: SyncQueueOperation = {
    clientId,
    kind: "trigger_log",
    payload: {
      triggerTag: input.triggerTag,
      calmerTag: input.calmerTag,
      effectiveness: input.effectiveness,
      context: input.context,
      loggedBy: input.loggedBy,
      note: input.note,
      createdAt: input.createdAt,
    },
    status: input.status ?? "pending",
    attempts: input.status === "error" ? 1 : 0,
    lastError: input.lastError,
    createdAt: input.createdAt,
    updatedAt: new Date().toISOString(),
  };

  const next = [op, ...queue];
  saveSyncQueue(next);
  return { queue: next, clientId, deduplicated: false };
}

/**
 * Coalesces Care Passport updates so only the latest pending passport state
 * is queued, keeping its stable clientId if already pending.
 */
export function enqueuePassportUpdate(
  queue: SyncQueueOperation[],
  passport: CarePassportData,
  opts?: { status?: SyncItemStatus; lastError?: string }
): SyncQueueOperation[] {
  const existing = queue.find(
    q => q.kind === "passport_update" && q.status !== "synced"
  );
  const clientId = existing?.clientId ?? generateClientId("passport");
  const nowIso = new Date().toISOString();
  const op: SyncQueueOperation = {
    clientId,
    kind: "passport_update",
    payload: {
      displayName: passport.displayName,
      preferredLanguage: passport.preferredLanguage,
      communicationStyleEn: passport.communicationStyleEn,
      communicationStyleMl: passport.communicationStyleMl,
      emergencyContact: passport.emergencyContact,
    },
    status: opts?.status ?? "pending",
    attempts: opts?.status === "error" ? (existing?.attempts ?? 0) + 1 : 0,
    lastError: opts?.lastError,
    createdAt: existing?.createdAt ?? nowIso,
    updatedAt: nowIso,
  };
  const filtered = queue.filter(
    q => !(q.kind === "passport_update" && q.status !== "synced")
  );
  const next = [op, ...filtered];
  saveSyncQueue(next);
  return next;
}

/**
 * Checks whether an offline trigger log already exists on the server
 * (by clientId or identical signature within 2 minutes) to avoid duplicate inserts
 * when retrying after a dropped connection.
 */
export function isTriggerLogAlreadyOnServer(
  op: Extract<SyncQueueOperation, { kind: "trigger_log" }>,
  serverLogs: TriggerLogItem[]
): boolean {
  return serverLogs.some(s => {
    if (s.clientSyncId && s.clientSyncId === op.clientId) return true;
    if (s.clientId && s.clientId === op.clientId) return true;
    const sameFields =
      s.triggerTag === op.payload.triggerTag &&
      s.calmerTag === op.payload.calmerTag &&
      s.context === op.payload.context &&
      (s.note || "") === (op.payload.note || "") &&
      s.loggedBy === op.payload.loggedBy;
    if (!sameFields) return false;
    const timeDiff = Math.abs(
      new Date(s.createdAt).getTime() - new Date(op.payload.createdAt).getTime()
    );
    return timeDiff < 120_000;
  });
}

/**
 * Merges server logs with any unsynced local trigger logs so pending/errored writes
 * are preserved across server refetches and page reloads.
 */
export function mergeLogsWithQueue(
  serverLogs: TriggerLogItem[],
  queue: SyncQueueOperation[]
): TriggerLogItem[] {
  const unsyncedOps = queue.filter(
    (q): q is Extract<SyncQueueOperation, { kind: "trigger_log" }> =>
      q.kind === "trigger_log" && q.status !== "synced"
  );

  const pendingItems: TriggerLogItem[] = [];
  for (const op of unsyncedOps) {
    if (!isTriggerLogAlreadyOnServer(op, serverLogs)) {
      pendingItems.push({
        clientId: op.clientId,
        triggerTag: op.payload.triggerTag,
        calmerTag: op.payload.calmerTag,
        effectiveness: op.payload.effectiveness,
        context: op.payload.context,
        loggedBy: op.payload.loggedBy,
        note: op.payload.note,
        createdAt: op.payload.createdAt,
      });
    }
  }

  return [...pendingItems, ...serverLogs];
}
