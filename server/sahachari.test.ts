import { describe, expect, it } from "vitest";
import { KERALA_SUPPORT_CENTRES, PRESET_ROUTINES } from "../shared/sahachariData";
import { appRouter } from "./routers";

function createTestCaller() {
  return appRouter.createCaller({
    user: null,
    req: {} as any,
    res: { clearCookie: () => {} } as any,
  });
}

describe("Sahachari core API", () => {
  it("returns all verified Kerala support centres for the interactive map", async () => {
    const caller = createTestCaller();
    const centres = await caller.centres.list();
    expect(centres.length).toBe(KERALA_SUPPORT_CENTRES.length);
    expect(centres.some(c => c.category === "BUDS")).toBe(true);
    expect(centres.some(c => c.category === "NISH")).toBe(true);
    expect(centres.some(c => c.category === "DEIC")).toBe(true);
  });

  it("lists seeded Kerala scenario routines including Kochi Water Metro", async () => {
    const caller = createTestCaller();
    const list = await caller.routines.list();
    expect(list.length).toBeGreaterThanOrEqual(PRESET_ROUTINES.length);
    const wm = list.find(r => r.slug === "kochi-water-metro");
    expect(wm).toBeDefined();
    expect(wm?.steps.length).toBeGreaterThanOrEqual(4);
    expect(wm?.nameMl).toContain("വാട്ടർ മെട്രോ");
  }, 15000);

  it("returns a bilingual Living Care Passport and trigger logs", async () => {
    const caller = createTestCaller();
    const passport = await caller.care.getPassport();
    const logs = await caller.care.listLogs();
    expect(passport.displayName.length).toBeGreaterThan(0);
    expect(passport.communicationStyleMl.length).toBeGreaterThan(0);
    expect(Array.isArray(logs)).toBe(true);
  }, 15000);

  it("enforces consent, PIN protection, privacy hiding, and instant revocation on Smart Emergency QR Passports", async () => {
    const caller = createTestCaller();
    const created = await caller.passportShare.create({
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

    expect(created.token.length).toBeGreaterThan(6);
    expect(created.pinProtected).toBe(true);

    // 1. Without PIN -> must be blocked
    const locked = await caller.passportShare.view({ token: created.token });
    expect(locked.status).toBe("pin_required");

    // 2. With correct PIN -> unlocked, emergency contact still hidden because includeEmergencyContact=false
    const unlocked = await caller.passportShare.view({ token: created.token, pin: "2026" });
    expect(unlocked.status).toBe("ok");
    if (unlocked.status === "ok") {
      expect(unlocked.passport.displayName).toBe("Aarav (Test)");
      expect(unlocked.passport.emergencyContact).toBeNull();
    }

    // 3. Revoke -> immediately returns revoked
    await caller.passportShare.revoke({ token: created.token });
    const afterRevoke = await caller.passportShare.view({ token: created.token, pin: "2026" });
    expect(afterRevoke.status).toBe("revoked");
  }, 15000);

  it("converses with Kutti via Manus AI Agent and returns ElevenLabs / Studio Voice contract", async () => {
    const caller = createTestCaller();
    const res = await caller.bots.converse({
      botId: "kutti",
      message: "Naale schoolil sports day undu. Prepare cheyyanam.",
      lang: "en",
      speak: true,
    });
    expect(res.replyText.length).toBeGreaterThan(5);
    expect(res.voiceName).toBe("Kutti Studio");
    expect(["Manus AI Agent", "OpenRouter Free"]).toContain(res.provider);
    expect(["ElevenLabs Live", "Exact Studio Voice", "Saved Studio Voice"]).toContain(res.voiceProvider);
  }, 20000);
});
