import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { KERALA_SUPPORT_CENTRES, PRESET_ROUTINES } from "../shared/thanalData";
import type { TrpcContext } from "./_core/context";
import * as db from "./db";
import { appRouter } from "./routers";

type AuthenticatedUser = NonNullable<TrpcContext["user"]>;

function createTestUser(id = 1, openId = "thanal-test-user-1"): AuthenticatedUser {
  return {
    id,
    openId,
    email: `user${id}@thanal.test`,
    name: `Caregiver ${id}`,
    loginMethod: "manus",
    role: "user",
    createdAt: new Date(),
    updatedAt: new Date(),
    lastSignedIn: new Date(),
  };
}

function createTestCaller(
  user: AuthenticatedUser | null = createTestUser(),
  ip = "198.51.100.10"
) {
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
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("Thanal core API", () => {
  it("returns all verified Kerala support centres for the interactive map", async () => {
    const caller = createTestCaller(null, "198.51.100.11");
    const centres = await caller.centres.list();
    expect(centres.length).toBe(KERALA_SUPPORT_CENTRES.length);
    expect(centres.some(c => c.category === "BUDS")).toBe(true);
    expect(centres.some(c => c.category === "NISH")).toBe(true);
    expect(centres.some(c => c.category === "DEIC")).toBe(true);
  });

  it("exposes public Kerala preset routines including Kochi Water Metro", async () => {
    const caller = createTestCaller(null, "198.51.100.12");
    const presets = await caller.routines.presets();
    expect(presets.length).toBe(PRESET_ROUTINES.length);
    const wm = presets.find(r => r.slug === "kochi-water-metro");
    expect(wm).toBeDefined();
    expect(wm?.steps.length).toBeGreaterThanOrEqual(4);
    expect(wm?.nameMl).toContain("വാട്ടർ മെട്രോ");
  });

  it("lists owner-scoped routines alongside presets for authenticated caregivers", async () => {
    const caller = createTestCaller(createTestUser(1), "198.51.100.13");
    const created = await caller.routines.create({
      nameEn: "Morning Quiet Walk",
      nameMl: "രാവിലത്തെ ശാന്തമായ നടത്തം",
      context: "home",
      steps: [
        {
          id: "step-1",
          titleEn: "Put on comfortable sandals",
          titleMl: "സൗകര്യപ്രദമായ ചെരുപ്പ് ഇടാം",
          icon: "shoes",
          transitionWarningEn: "In 2 minutes we step outside.",
          transitionWarningMl: "2 മിനിറ്റിനുള്ളിൽ പുറത്തേക്ക് ഇറങ്ങാം.",
        },
      ],
    });
    expect(created.slug).toMatch(/^custom-/);

    const list = await caller.routines.list();
    expect(list.length).toBeGreaterThanOrEqual(PRESET_ROUTINES.length + 1);
    expect(list.some(r => r.slug === created.slug)).toBe(true);
    expect(list.some(r => r.slug === "kochi-water-metro")).toBe(true);
  });

  it("returns a bilingual Living Care Passport and idempotent trigger logs for authenticated users", async () => {
    const caller = createTestCaller(createTestUser(1), "198.51.100.14");
    const passport = await caller.care.getPassport();
    expect(passport.profileKey).toBe("user-1");
    expect(passport.displayName.length).toBeGreaterThan(0);
    expect(passport.communicationStyleMl.length).toBeGreaterThan(0);

    const first = await caller.care.addLog({
      triggerTag: "Loud horn",
      calmerTag: "Ear defenders",
      effectiveness: 3,
      context: "transit",
      clientSyncId: "sync-idempotent-1",
    });
    const duplicate = await caller.care.addLog({
      triggerTag: "Loud horn",
      calmerTag: "Ear defenders",
      effectiveness: 3,
      context: "transit",
      clientSyncId: "sync-idempotent-1",
    });

    const logs = await caller.care.listLogs();
    expect(Array.isArray(logs)).toBe(true);
    expect(logs).toHaveLength(1);
    expect(duplicate.id).toBe(first.id);
  });

  it("enforces consent, PIN protection, privacy hiding, and instant revocation on Smart Emergency QR Passports", async () => {
    const ownerCaller = createTestCaller(createTestUser(1), "198.51.100.15");
    const publicCaller = createTestCaller(null, "198.51.100.16");

    const created = await ownerCaller.passportShare.create({
      consentConfirmed: true,
      displayName: "Aarav (Test)",
      communicationStyleEn: "Speak calmly with 2-minute warnings",
      communicationStyleMl: "സാവധാനം സംസാരിക്കുക, 2 മിനിറ്റ് സൂചന നൽകുക",
      triggers: ["Loud noise"],
      calmers: ["Quiet space", "2-minute visual warning"],
      emergencyContact: "+91 98470 00000",
      includeEmergencyContact: false,
      accessPin: "2026",
      expiryHours: "24",
    });

    expect(created.token.length).toBeGreaterThanOrEqual(32);
    expect(created.pinProtected).toBe(true);

    // 1. Without PIN -> must be blocked
    const locked = await publicCaller.passportShare.view({ token: created.token });
    expect(locked.status).toBe("pin_required");

    // 2. With correct PIN -> unlocked, emergency contact still hidden because includeEmergencyContact=false
    const unlocked = await publicCaller.passportShare.view({
      token: created.token,
      pin: "2026",
    });
    expect(unlocked.status).toBe("ok");
    if (unlocked.status === "ok") {
      expect(unlocked.passport.displayName).toBe("Aarav (Test)");
      expect(unlocked.passport.emergencyContact).toBeNull();
    }

    // 3. Revoke -> immediately unavailable / denied
    await ownerCaller.passportShare.revoke({ token: created.token });
    const afterRevokeNoPin = await publicCaller.passportShare.view({ token: created.token });
    expect(afterRevokeNoPin.status).toBe("unavailable");
    const afterRevokeWithPin = await publicCaller.passportShare.view({
      token: created.token,
      pin: "2026",
    });
    expect(afterRevokeWithPin.status).toBe("denied");
  });

  it("converses with Kutti using mocked AI & ElevenLabs providers without live credentials", async () => {
    vi.stubEnv("OPENROUTER_API_KEY", "test-openrouter-key");
    vi.stubEnv("ELEVENLABS_API_KEY", "test-eleven-key");

    const fetchMock = vi.fn(async (input: string | URL | Request) => {
      const url = String(input);
      if (url.includes("openrouter.ai")) {
        return new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content:
                    "Namaskaram! Tomorrow we will pack water first, wear ear cover if noisy, and cheer calmly.",
                },
              },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      if (url.includes("api.elevenlabs.io")) {
        return new Response(new Uint8Array([1, 2, 3, 4]), {
          status: 200,
          headers: { "Content-Type": "audio/mpeg" },
        });
      }
      throw new Error(`Unexpected fetch URL: ${url}`);
    });
    vi.stubGlobal("fetch", fetchMock);

    const caller = createTestCaller(null, "198.51.100.17");
    const res = await caller.bots.converse({
      botId: "kutti",
      message: "Naale schoolil sports day undu. Prepare cheyyanam.",
      lang: "en",
      speak: true,
    });

    expect(res.botId).toBe("kutti");
    expect(res.replyText.length).toBeGreaterThan(5);
    expect(res.voiceName).toContain("Kutti");
    expect(res.provider).toBe("OpenRouter Free");
    expect(res.isFallback).toBe(false);
    expect(res.voiceProvider).toBe("ElevenLabs Live");
    expect(res.audioBase64).toBeTruthy();
  });
});
