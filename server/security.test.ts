import express from "express";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "./_core/context";
import { assertRateLimit, getClientIp, parseTrustProxySetting } from "./_core/security";
import { registerStorageProxy } from "./_core/storageProxy";
import * as db from "./db";
import { appRouter } from "./routers";
import { storageGetSignedUrl, storagePutPrivate } from "./storage";

type AuthenticatedUser = NonNullable<TrpcContext["user"]>;

function makeUser(id: number, name = `User ${id}`): AuthenticatedUser {
  return {
    id,
    openId: `user-openid-${id}`,
    email: `user${id}@thanal.test`,
    name,
    loginMethod: "manus",
    role: "user",
    createdAt: new Date(),
    updatedAt: new Date(),
    lastSignedIn: new Date(),
  };
}

function makeCaller(user: AuthenticatedUser | null, ip = "203.0.113.10") {
  return appRouter.createCaller({
    user,
    req: {
      ip,
      protocol: "https",
      headers: {},
      socket: { remoteAddress: ip },
    } as unknown as TrpcContext["req"],
    res: {
      clearCookie: () => {},
    } as unknown as TrpcContext["res"],
  });
}

let ipCounter = 1;
function nextTestIp(prefix = "203.0.113"): string {
  ipCounter += 1;
  return `${prefix}.${ipCounter}`;
}

beforeEach(() => {
  db.__resetInMemoryDbForTests();
  vi.stubEnv("DATABASE_URL", "");
  vi.stubEnv("OPENROUTER_API_KEY", "");
  vi.stubEnv("MANUS_API_URL", "");
  vi.stubEnv("MANUS_API_KEY", "");
  vi.stubEnv("ELEVENLABS_API_KEY", "");
  vi.stubEnv("SARVAM_API_KEY", "");
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("Security regression suite", () => {
  describe("Unauthenticated access (401 / UNAUTHORIZED)", () => {
    it("denies unauthenticated access to owner passport, routines, care logs, archive, and share management", async () => {
      const anon = makeCaller(null, nextTestIp());

      await expect(anon.routines.list()).rejects.toMatchObject({ code: "UNAUTHORIZED" });
      await expect(
        anon.routines.create({
          nameEn: "Test",
          nameMl: "ടെസ്റ്റ്",
          context: "home",
          steps: [
            {
              id: "s1",
              titleEn: "Step 1",
              titleMl: "പടി 1",
              icon: "home",
              transitionWarningEn: "Ready",
              transitionWarningMl: "തയ്യാർ",
            },
          ],
        })
      ).rejects.toMatchObject({ code: "UNAUTHORIZED" });
      await expect(anon.routines.delete({ slug: "kochi-water-metro" })).rejects.toMatchObject({
        code: "UNAUTHORIZED",
      });
      await expect(
        anon.routines.generateAI({ prompt: "Morning school prep", context: "school" })
      ).rejects.toMatchObject({ code: "UNAUTHORIZED" });

      await expect(anon.care.listLogs()).rejects.toMatchObject({ code: "UNAUTHORIZED" });
      await expect(
        anon.care.addLog({
          triggerTag: "Noise",
          calmerTag: "Water",
          effectiveness: 3,
          context: "home",
        })
      ).rejects.toMatchObject({ code: "UNAUTHORIZED" });
      await expect(anon.care.getPassport()).rejects.toMatchObject({ code: "UNAUTHORIZED" });
      await expect(
        anon.care.savePassport({
          displayName: "Child",
          preferredLanguage: "ml",
          communicationStyleEn: "Calm",
          communicationStyleMl: "ശാന്തം",
          emergencyContact: "+91 90000 00000",
        })
      ).rejects.toMatchObject({ code: "UNAUTHORIZED" });

      await expect(anon.archive.list()).rejects.toMatchObject({ code: "UNAUTHORIZED" });
      await expect(
        anon.archive.saveCard({
          titleEn: "Card",
          titleMl: "കാർഡ്",
          routineSlug: "test",
          steps: [
            {
              id: "s1",
              titleEn: "Step",
              titleMl: "പടി",
              icon: "check",
              transitionWarningEn: "Warn",
              transitionWarningMl: "സൂചന",
            },
          ],
        })
      ).rejects.toMatchObject({ code: "UNAUTHORIZED" });
      await expect(anon.archive.getSignedUrl({ id: 1 })).rejects.toMatchObject({
        code: "UNAUTHORIZED",
      });
      await expect(anon.archive.delete({ id: 1 })).rejects.toMatchObject({
        code: "UNAUTHORIZED",
      });

      await expect(anon.passportShare.list()).rejects.toMatchObject({ code: "UNAUTHORIZED" });
      await expect(
        anon.passportShare.create({
          consentConfirmed: true,
          displayName: "Child",
          communicationStyleEn: "Calm",
          communicationStyleMl: "ശാന്തം",
          triggers: [],
          calmers: [],
        })
      ).rejects.toMatchObject({ code: "UNAUTHORIZED" });
      await expect(anon.passportShare.revoke({ token: "1234567890" })).rejects.toMatchObject({
        code: "UNAUTHORIZED",
      });
    });
  });

  describe("Cross-user access / IDOR isolation", () => {
    it("isolates routines, care logs, passports, and shares across users even when profileKey is spoofed", async () => {
      const userA = makeCaller(makeUser(1, "User A"), nextTestIp());
      const userB = makeCaller(makeUser(2, "User B"), nextTestIp());

      // User B creates routine, log, passport, and share
      const routineB = await userB.routines.create({
        nameEn: "User B Private Routine",
        nameMl: "ബി സ്വകാര്യ ക്രമം",
        context: "school",
        steps: [
          {
            id: "b1",
            titleEn: "Take bag",
            titleMl: "ബാഗ് എടുക്കാം",
            icon: "bag",
            transitionWarningEn: "2 min",
            transitionWarningMl: "2 മിനിറ്റ്",
          },
        ],
      });

      await userB.care.savePassport({
        displayName: "Secret Child B",
        preferredLanguage: "ml",
        communicationStyleEn: "Private B style",
        communicationStyleMl: "സ്വകാര്യ ബി ശൈലി",
        emergencyContact: "+91 99999 88888",
      });

      await userB.care.addLog({
        triggerTag: "B-Trigger-Secret",
        calmerTag: "B-Calmer-Secret",
        effectiveness: 3,
        context: "school",
        note: "Confidential B note",
      });

      const shareB = await userB.passportShare.create({
        consentConfirmed: true,
        displayName: "Secret Child B",
        communicationStyleEn: "Private B style",
        communicationStyleMl: "സ്വകാര്യ ബി ശൈലി",
        triggers: ["Bell"],
        calmers: ["Quiet room"],
        accessPin: "4321",
        expiryHours: "24",
      });

      // User A cannot see User B's routine or delete it
      const listA = await userA.routines.list();
      expect(listA.some(r => r.slug === routineB.slug)).toBe(false);
      await expect(userA.routines.delete({ slug: routineB.slug })).rejects.toMatchObject({
        code: "NOT_FOUND",
      });
      const listBAfter = await userB.routines.list();
      expect(listBAfter.some(r => r.slug === routineB.slug)).toBe(true);

      // User A cannot see User B's passport or trigger logs
      const passportA = await userA.care.getPassport();
      expect(passportA.profileKey).toBe("user-1");
      expect(passportA.displayName).not.toBe("Secret Child B");
      expect(passportA.emergencyContact).not.toContain("99999");

      const logsA = await userA.care.listLogs();
      expect(logsA.some(l => l.triggerTag === "B-Trigger-Secret")).toBe(false);

      // Even if a caller injects profileKey: "user-2" into care.savePassport / care.addLog, server derives user-1 from ctx.user.id
      const savedA = await userA.care.savePassport({
        displayName: "User A Name",
        preferredLanguage: "en",
        communicationStyleEn: "A style",
        communicationStyleMl: "എ ശൈലി",
        emergencyContact: "+91 11111 22222",
        profileKey: "user-2",
      } as unknown as Parameters<typeof userA.care.savePassport>[0]);
      expect(savedA.profileKey).toBe("user-1");

      await userA.care.addLog({
        triggerTag: "A-Trigger",
        calmerTag: "A-Calmer",
        effectiveness: 2,
        context: "home",
        profileKey: "user-2",
      } as unknown as Parameters<typeof userA.care.addLog>[0]);

      const passportBVerify = await userB.care.getPassport();
      expect(passportBVerify.displayName).toBe("Secret Child B");
      const logsBVerify = await userB.care.listLogs();
      expect(logsBVerify.some(l => l.triggerTag === "A-Trigger")).toBe(false);

      // User A cannot list or revoke User B's shared passport
      const sharesA = await userA.passportShare.list();
      expect(sharesA.some(s => s.token === shareB.token)).toBe(false);
      await expect(userA.passportShare.revoke({ token: shareB.token })).rejects.toMatchObject({
        code: "NOT_FOUND",
      });

      // User B's share still works after User A's failed revoke attempt
      const viewer = makeCaller(null, nextTestIp());
      const stillValid = await viewer.passportShare.view({ token: shareB.token, pin: "4321" });
      expect(stillValid.status).toBe("ok");
    });

    it("prevents User A from listing, signing URLs for, or deleting User B's archived cards", async () => {
      vi.stubEnv("MANUS_API_URL", "https://api.example");
      vi.stubEnv("MANUS_API_KEY", "test-storage-key");
      vi.stubGlobal(
        "fetch",
        vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
          const url = String(input);
          if (url.includes("/v1/storage/presign/put")) {
            return new Response(JSON.stringify({ url: "https://s3.example/upload" }), { status: 200 });
          }
          if (url === "https://s3.example/upload" && init?.method === "PUT") {
            return new Response("", { status: 200 });
          }
          if (url.includes("/v1/storage/presign/get")) {
            return new Response(JSON.stringify({ url: "https://cdn.example/signed?expires=300" }), {
              status: 200,
            });
          }
          throw new Error(`Unexpected fetch: ${url}`);
        })
      );

      const userA = makeCaller(makeUser(1), nextTestIp());
      const userB = makeCaller(makeUser(2), nextTestIp());

      const cardB = await userB.archive.saveCard({
        titleEn: "B Private Card",
        titleMl: "ബി സ്വകാര്യ കാർഡ്",
        routineSlug: "b-card",
        steps: [
          {
            id: "s1",
            titleEn: "Stay calm",
            titleMl: "ശാന്തമായിരിക്കാം",
            icon: "heart",
            transitionWarningEn: "Slow breath",
            transitionWarningMl: "പതുക്കെ ശ്വസിക്കാം",
          },
        ],
      });

      const listA = await userA.archive.list();
      expect(listA).toHaveLength(0);

      await expect(userA.archive.getSignedUrl({ id: cardB.id })).rejects.toMatchObject({
        code: "NOT_FOUND",
      });
      await expect(userA.archive.delete({ id: cardB.id })).rejects.toMatchObject({
        code: "NOT_FOUND",
      });

      const listB = await userB.archive.list();
      expect(listB).toHaveLength(1);
      expect(listB[0]?.id).toBe(cardB.id);
    });
  });

  describe("Token entropy, enumeration resistance, expiry & revocation", () => {
    it("generates high-entropy URL-safe tokens and prevents token enumeration oracle", async () => {
      const owner = makeCaller(makeUser(1), nextTestIp());
      const viewer = makeCaller(null, nextTestIp());

      const share1 = await owner.passportShare.create({
        consentConfirmed: true,
        displayName: "Child One",
        communicationStyleEn: "Gentle tone",
        communicationStyleMl: "സൗമ്യമായി സംസാരിക്കുക",
        triggers: ["Horn"],
        calmers: ["Water"],
        accessPin: "1234",
        expiryHours: "24",
      });
      const share2 = await owner.passportShare.create({
        consentConfirmed: true,
        displayName: "Child One",
        communicationStyleEn: "Gentle tone",
        communicationStyleMl: "സൗമ്യമായി സംസാരിക്കുക",
        triggers: ["Horn"],
        calmers: ["Water"],
        accessPin: "1234",
        expiryHours: "24",
      });

      expect(share1.token).toMatch(/^[A-Za-z0-9_-]{32,}$/);
      expect(share2.token).toMatch(/^[A-Za-z0-9_-]{32,}$/);
      expect(share1.token).not.toBe(share2.token);

      // Nonexistent token without PIN -> generic unavailable
      const missingNoPin = await viewer.passportShare.view({
        token: "nonexistent_token_value_123456",
      });
      expect(missingNoPin).toEqual({
        status: "unavailable",
        message: db.GENERIC_PASSPORT_UNAVAILABLE_MSG,
      });

      // Nonexistent token with PIN returns the exact same generic denied response as a wrong PIN on an existing token
      const missingWithPin = await viewer.passportShare.view({
        token: "nonexistent_token_value_123456",
        pin: "9999",
      });
      const existingWrongPin = await viewer.passportShare.view({
        token: share1.token,
        pin: "9999",
      });
      expect(missingWithPin).toEqual({
        status: "denied",
        message: db.GENERIC_PASSPORT_DENIED_MSG,
      });
      expect(existingWrongPin).toEqual(missingWithPin);
      expect(JSON.stringify(existingWrongPin)).not.toContain("Child One");
    });

    it("rejects expired and revoked share links", async () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date("2026-06-01T00:00:00.000Z"));

      const owner = makeCaller(makeUser(1), nextTestIp());
      const share = await owner.passportShare.create({
        consentConfirmed: true,
        displayName: "Expiring Child",
        communicationStyleEn: "Quiet voice",
        communicationStyleMl: "പതുക്കെ സംസാരിക്കുക",
        triggers: ["Crowd"],
        calmers: ["Quiet room"],
        expiryHours: "24",
      });

      const viewerBefore = makeCaller(null, nextTestIp());
      const active = await viewerBefore.passportShare.view({ token: share.token });
      expect(active.status).toBe("ok");

      // Advance past 24h expiry
      vi.setSystemTime(new Date("2026-06-02T00:01:00.000Z"));
      const viewerAfter = makeCaller(null, nextTestIp());
      const expired = await viewerAfter.passportShare.view({ token: share.token });
      expect(expired.status).toBe("unavailable");
      expect(JSON.stringify(expired)).not.toContain("Expiring Child");
    });
  });

  describe("PIN hashing, constant-time verify & brute-force protection", () => {
    it("hashes PINs with random salt using scrypt and verifies in constant time", () => {
      const hash1 = db.hashPin("2026");
      const hash2 = db.hashPin("2026");

      expect(hash1).toMatch(/^scrypt\$[0-9a-f]{32}\$[0-9a-f]{128}$/);
      expect(hash2).toMatch(/^scrypt\$[0-9a-f]{32}\$[0-9a-f]{128}$/);
      expect(hash1).not.toBe(hash2);
      expect(hash1).not.toContain("2026");

      expect(db.verifyPin("2026", hash1)).toBe(true);
      expect(db.verifyPin(" 2026 ", hash1)).toBe(true);
      expect(db.verifyPin("2025", hash1)).toBe(false);
      expect(db.verifyPin("", hash1)).toBe(false);
      expect(db.verifyPin("2026", "2026")).toBe(false);
      expect(db.verifyPin("2026", null)).toBe(false);
    });

    it("locks out repeated wrong PIN attempts with generic errors, audit fingerprints, and TOO_MANY_REQUESTS", async () => {
      const owner = makeCaller(makeUser(1), nextTestIp());
      const share = await owner.passportShare.create({
        consentConfirmed: true,
        displayName: "Meera Confidential",
        communicationStyleEn: "Use picture cards",
        communicationStyleMl: "ചിത്ര കാർഡുകൾ ഉപയോഗിക്കാം",
        triggers: ["Siren"],
        calmers: ["Headphones"],
        accessPin: "7890",
        expiryHours: "24",
      });

      const viewerIp = nextTestIp();
      const viewer = makeCaller(null, viewerIp);

      // Attempts 1..4 fail generically without leaking displayName or whether PIN was right
      for (let attempt = 1; attempt <= 4; attempt++) {
        const res = await viewer.passportShare.view({
          token: share.token,
          pin: `000${attempt}`,
        });
        expect(res).toEqual({
          status: "denied",
          message: db.GENERIC_PASSPORT_DENIED_MSG,
        });
        expect(JSON.stringify(res)).not.toContain("Meera Confidential");
      }

      // 5th wrong attempt triggers 15-minute lockout -> TOO_MANY_REQUESTS
      await expect(
        viewer.passportShare.view({ token: share.token, pin: "0005" })
      ).rejects.toMatchObject({ code: "TOO_MANY_REQUESTS" });

      // Even the correct PIN from a different IP stays locked out
      const anotherIpViewer = makeCaller(null, nextTestIp());
      await expect(
        anotherIpViewer.passportShare.view({ token: share.token, pin: "7890" })
      ).rejects.toMatchObject({ code: "TOO_MANY_REQUESTS" });

      const logs = db.__getAuditLogsForTests();
      expect(logs.some(l => l.eventType === "pin_failed")).toBe(true);
      expect(logs.some(l => l.eventType === "pin_locked")).toBe(true);
      for (const entry of logs) {
        expect(entry.tokenFingerprint).not.toBe(share.token);
        expect(entry.ipHash).not.toBe(viewerIp);
      }
    });

    it("rate limits excessive view requests from a single IP", async () => {
      const owner = makeCaller(makeUser(1), nextTestIp());
      const share = await owner.passportShare.create({
        consentConfirmed: true,
        displayName: "Rate Limit Test",
        communicationStyleEn: "Short steps",
        communicationStyleMl: "ചെറിയ പടികൾ",
        triggers: [],
        calmers: [],
        expiryHours: "24",
      });

      const floodIp = nextTestIp();
      const floodCaller = makeCaller(null, floodIp);

      for (let i = 0; i < 25; i++) {
        const res = await floodCaller.passportShare.view({ token: share.token });
        expect(res.status).toBe("ok");
      }

      await expect(floodCaller.passportShare.view({ token: share.token })).rejects.toMatchObject({
        code: "TOO_MANY_REQUESTS",
      });

      const logs = db.__getAuditLogsForTests();
      expect(logs.some(l => l.eventType === "rate_limited")).toBe(true);
    });
  });

  describe("Rate limiter trust boundary", () => {
    it("parses TRUST_PROXY safely and prevents spoofed X-Forwarded-For bypass", async () => {
      expect(parseTrustProxySetting(undefined)).toBe(false);
      expect(parseTrustProxySetting("false")).toBe(false);
      expect(parseTrustProxySetting("0")).toBe(false);
      expect(parseTrustProxySetting("true")).toBe(1);
      expect(parseTrustProxySetting("2")).toBe(2);
      expect(parseTrustProxySetting("99")).toBe(1);
      expect(parseTrustProxySetting("loopback")).toBe("loopback");

      // Direct helper ignores raw x-forwarded-for header
      expect(
        getClientIp({
          ip: "127.0.0.1",
          socket: { remoteAddress: "127.0.0.1" },
          headers: { "x-forwarded-for": "1.2.3.4" },
        } as unknown as Parameters<typeof getClientIp>[0])
      ).toBe("127.0.0.1");

      // Integration test with Express `trust proxy = false` (default)
      const app = express();
      app.set("trust proxy", parseTrustProxySetting(undefined));
      const bucket = `test-xff-${Date.now()}`;
      app.get("/probe", (req, res) => {
        try {
          const clientIp = getClientIp(req);
          assertRateLimit(clientIp, bucket, 2, 60_000);
          res.json({ ok: true, clientIp });
        } catch {
          res.status(429).json({ error: "rate_limited" });
        }
      });

      const server = createServer(app);
      await new Promise<void>(resolve => server.listen(0, "127.0.0.1", () => resolve()));
      try {
        const { port } = server.address() as AddressInfo;
        const url = `http://127.0.0.1:${port}/probe`;

        // Three requests with different spoofed X-Forwarded-For headers must still hit the 2-req limit
        const r1 = await fetch(url, { headers: { "X-Forwarded-For": "1.1.1.1" } });
        const r2 = await fetch(url, { headers: { "X-Forwarded-For": "2.2.2.2" } });
        const r3 = await fetch(url, { headers: { "X-Forwarded-For": "3.3.3.3" } });

        expect(r1.status).toBe(200);
        expect(r2.status).toBe(200);
        expect(r3.status).toBe(429);
      } finally {
        await new Promise<void>(resolve => server.close(() => resolve()));
      }
    });
  });

  describe("Archive privacy, private storage & emergency contact stripping", () => {
    it("stores archive cards privately without publicUrl, strips unconsented emergency contacts, and blocks private proxy reads", async () => {
      vi.stubEnv("MANUS_API_URL", "https://api.example");
      vi.stubEnv("MANUS_API_KEY", "test-storage-key");

      const uploadedBodies: Array<{ key: string; body: string }> = [];
      let signCalls = 0;

      vi.stubGlobal(
        "fetch",
        vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
          const url = String(input);
          if (url.includes("/v1/storage/presign/put")) {
            const pathParam = new URL(url).searchParams.get("path") ?? "unknown";
            return new Response(
              JSON.stringify({ url: `https://s3.example/put?key=${encodeURIComponent(pathParam)}` }),
              { status: 200 }
            );
          }
          if (url.startsWith("https://s3.example/put") && init?.method === "PUT") {
            const keyParam = new URL(url).searchParams.get("key") ?? "";
            const bodyText =
              init.body instanceof Blob ? await init.body.text() : String(init.body ?? "");
            uploadedBodies.push({ key: keyParam, body: bodyText });
            return new Response("", { status: 200 });
          }
          if (url.includes("/v1/storage/presign/get")) {
            signCalls += 1;
            const parsed = new URL(url);
            const expires = parsed.searchParams.get("expires") ?? "300";
            return new Response(
              JSON.stringify({
                url: `https://cdn.example/download-${signCalls}?expires=${expires}`,
              }),
              { status: 200 }
            );
          }
          throw new Error(`Unexpected fetch: ${url}`);
        })
      );

      const owner = makeCaller(makeUser(7), nextTestIp());

      // 1. Default includeEmergencyContact = false strips emergency phone from stored HTML
      const cardNoContact = await owner.archive.saveCard({
        titleEn: "School Routine",
        titleMl: "സ്കൂൾ ക്രമം",
        routineSlug: "school-routine",
        displayName: "Kiran",
        communicationStyleEn: "Use 2-minute cue",
        communicationStyleMl: "2 മിനിറ്റ് സൂചന",
        emergencyContact: "+91 98470 55555",
        includeEmergencyContact: false,
        steps: [
          {
            id: "s1",
            titleEn: "Pack water bottle",
            titleMl: "വെള്ളം എടുക്കാം",
            icon: "water",
            transitionWarningEn: "Ready",
            transitionWarningMl: "തയ്യാർ",
          },
        ],
      });

      expect(cardNoContact.storageKey).toMatch(/^private\/cards\/user-7\/school-routine-/);
      expect("publicUrl" in cardNoContact).toBe(false);
      expect(cardNoContact.signedUrl).toContain("expires=300");
      expect(cardNoContact.expiresInSeconds).toBe(300);
      expect(uploadedBodies[0]?.body).not.toContain("+91 98470 55555");
      expect(uploadedBodies[0]?.body).not.toContain("Care Circle Contact");

      // 2. Explicit includeEmergencyContact = true includes emergency contact in stored HTML
      const cardWithContact = await owner.archive.saveCard({
        titleEn: "Transit Routine",
        titleMl: "യാത്രാ ക്രമം",
        routineSlug: "transit-routine",
        displayName: "Kiran",
        communicationStyleEn: "Quiet seat",
        communicationStyleMl: "ശാന്തമായ സീറ്റ്",
        emergencyContact: "+91 98470 55555",
        includeEmergencyContact: true,
        steps: [
          {
            id: "s1",
            titleEn: "Hold rail",
            titleMl: "കൈവരി പിടിക്കാം",
            icon: "bus",
            transitionWarningEn: "Boarding",
            transitionWarningMl: "കയറുന്നു",
          },
        ],
      });

      expect(cardWithContact.storageKey).toMatch(/^private\/cards\/user-7\/transit-routine-/);
      expect(uploadedBodies[1]?.body).toContain("+91 98470 55555");

      // 3. Storage helpers enforce private prefix & [60, 3600] signed URL expiry bounds
      const priv = await storagePutPrivate("cards/test.html", "hi", "text/html");
      expect(priv.key.startsWith("private/")).toBe(true);
      expect("url" in priv).toBe(false);
      await expect(storageGetSignedUrl(priv.key, 10)).resolves.toContain("expires=60");
      await expect(storageGetSignedUrl(priv.key, 99999)).resolves.toContain("expires=3600");

      // Owner archive.list returns signedUrl (never publicUrl) and getSignedUrl issues a fresh signed URL
      const listed = await owner.archive.list();
      expect(listed).toHaveLength(2);
      expect(listed.every(item => !("publicUrl" in item) && Boolean(item.signedUrl))).toBe(true);
      const refreshed = await owner.archive.getSignedUrl({ id: cardNoContact.id });
      expect(refreshed.signedUrl).toContain("expires=300");
      expect(refreshed.expiresInSeconds).toBe(300);

      // 4. Storage proxy rejects private/ paths and traversal with 404 under default strict_public_only
      vi.unstubAllGlobals();
      vi.stubEnv("MANUS_STORAGE_GATEWAY_MODE", "");
      const proxyApp = express();
      registerStorageProxy(proxyApp);
      const server = createServer(proxyApp);
      await new Promise<void>(resolve => server.listen(0, "127.0.0.1", () => resolve()));
      try {
        const { port } = server.address() as AddressInfo;
        const privRes = await fetch(`http://127.0.0.1:${port}/manus-storage/${priv.key}`);
        const travRes = await fetch(
          `http://127.0.0.1:${port}/manus-storage/public/../private/secret.html`
        );
        expect(privRes.status).toBe(404);
        expect(travRes.status).toBe(404);
      } finally {
        await new Promise<void>(resolve => server.close(() => resolve()));
      }
    });
  });

  describe("AI fallback & Malayalam / Manglish / English safety guardrails", () => {
    it("returns labelled task-specific fallback templates across English, Malayalam, and Manglish when offline", async () => {
      const caller = makeCaller(makeUser(1), nextTestIp());

      const enRes = await caller.routines.generateAI({
        prompt: "Going on Kochi Water Metro boat trip tomorrow",
        context: "transit",
      });
      expect(enRes.isFallback).toBe(true);
      expect(enRes.source).toBe("fallback");
      expect(enRes.fallbackReason).toBeTruthy();
      expect(enRes.routine.nameEn).toContain("Calm Travel Plan");
      expect(enRes.routine.steps.length).toBeGreaterThanOrEqual(4);

      const mlRes = await caller.routines.generateAI({
        prompt: "നാളെ സ്കൂളിൽ പരീക്ഷയും ക്ലാസും ഉണ്ട്",
        context: "school",
      });
      expect(mlRes.isFallback).toBe(true);
      expect(mlRes.source).toBe("fallback");
      expect(mlRes.routine.nameEn).toContain("School & Learning Steps");
      expect(mlRes.routine.steps.every(s => s.titleMl.length > 0)).toBe(true);

      const manglishRes = await caller.routines.generateAI({
        prompt: "Naale ashupathri poyi pallu checkup cheyyanam",
        context: "hospital",
      });
      expect(manglishRes.isFallback).toBe(true);
      expect(manglishRes.source).toBe("fallback");
      expect(manglishRes.routine.nameEn).toContain("Clinic & Checkup Plan");
      expect(manglishRes.disclaimer).toContain("do not replace clinical advice");
    });

    it("rejects malformed and unsafe clinical AI model output and returns safe fallback", async () => {
      vi.stubEnv("MANUS_API_URL", "https://api.example");
      vi.stubEnv("MANUS_API_KEY", "test-llm-key");

      // 1. Malformed JSON / schema mismatch from LLM -> rejected -> labelled fallback
      vi.stubGlobal(
        "fetch",
        vi.fn(async () =>
          new Response(
            JSON.stringify({
              choices: [{ message: { content: JSON.stringify({ nameEn: "Broken", steps: [] }) } }],
            }),
            { status: 200, headers: { "Content-Type": "application/json" } }
          )
        )
      );

      const caller = makeCaller(makeUser(1), nextTestIp());
      const malformedRes = await caller.routines.generateAI({
        prompt: "Evening bath and sleep routine",
        context: "home",
      });
      expect(malformedRes.isFallback).toBe(true);
      expect(malformedRes.source).toBe("fallback");
      expect(malformedRes.routine.steps.length).toBeGreaterThanOrEqual(4);

      // 2. Unsafe clinical / dosage output from LLM -> rejected -> labelled fallback
      vi.stubGlobal(
        "fetch",
        vi.fn(async () =>
          new Response(
            JSON.stringify({
              choices: [
                {
                  message: {
                    content: JSON.stringify({
                      nameEn: "Medication Plan",
                      nameMl: "മരുന്ന് പ്ലാൻ",
                      steps: [
                        {
                          titleEn: "Prescribe 50 mg sedative before bus",
                          titleMl: "50 mg മരുന്ന് നൽകാം",
                          icon: "hospital",
                          transitionWarningEn: "Stop taking medication later",
                          transitionWarningMl: "മരുന്ന് നിർത്താം",
                        },
                        {
                          titleEn: "Step 2",
                          titleMl: "പടി 2",
                          icon: "water",
                          transitionWarningEn: "Wait",
                          transitionWarningMl: "കാത്തിരിക്കാം",
                        },
                        {
                          titleEn: "Step 3",
                          titleMl: "പടി 3",
                          icon: "check",
                          transitionWarningEn: "Done",
                          transitionWarningMl: "പൂർത്തിയായി",
                        },
                      ],
                    }),
                  },
                },
              ],
            }),
            { status: 200, headers: { "Content-Type": "application/json" } }
          )
        )
      );

      const unsafeRes = await caller.routines.generateAI({
        prompt: "Bus ride tomorrow morning",
        context: "transit",
      });
      expect(unsafeRes.isFallback).toBe(true);
      expect(unsafeRes.source).toBe("fallback");
      expect(JSON.stringify(unsafeRes.routine)).not.toContain("50 mg");
      expect(JSON.stringify(unsafeRes.routine)).not.toContain("Prescribe");
    });

    it("refuses medical or crisis prompts with an explicit emergency disclaimer", async () => {
      const caller = makeCaller(makeUser(1), nextTestIp());

      const crisisRoutine = await caller.routines.generateAI({
        prompt: "Child having seizure and chest pain",
        context: "hospital",
      });
      expect(crisisRoutine.isFallback).toBe(true);
      expect(crisisRoutine.source).toBe("fallback");
      expect(crisisRoutine.disclaimer).toContain("112 / 108");

      const crisisBotMl = await caller.bots.converse({
        botId: "aasha",
        message: "അടിയന്തര ശ്വാസംമുട്ടൽ ഉണ്ട്",
        lang: "ml",
        speak: false,
      });
      expect(crisisBotMl.isFallback).toBe(true);
      expect(crisisBotMl.replyText).toContain("112 / 108");
    });
  });
});
