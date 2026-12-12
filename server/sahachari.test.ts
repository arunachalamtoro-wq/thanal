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
});
