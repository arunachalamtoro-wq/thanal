import { COOKIE_NAME } from "@shared/const";
import { nanoid } from "nanoid";
import { z } from "zod";
import {
  KERALA_SUPPORT_CENTRES,
  RoutineContext,
  RoutineStep,
} from "../shared/sahachariData";
import * as db from "./db";
import { getSessionCookieOptions } from "./_core/cookies";
import { invokeLLM } from "./_core/llm";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, router } from "./_core/trpc";
import { transcribeAudio } from "./_core/voiceTranscription";
import { storageGetSignedUrl, storagePutPrivate, storagePutPublic } from "./storage";

const routineStepSchema = z.object({
  id: z.string(),
  titleEn: z.string().min(1),
  titleMl: z.string().min(1),
  icon: z.enum([
    "bag",
    "shoes",
    "bus",
    "ship",
    "ticket",
    "seat",
    "headphones",
    "water",
    "heart",
    "hospital",
    "clock",
    "book",
    "sparkles",
    "home",
    "check",
    "hand",
  ]),
  transitionWarningEn: z.string(),
  transitionWarningMl: z.string(),
});

const contextEnum = z.enum(["home", "school", "transit", "hospital"]);

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function buildPrintableCardHtml(params: {
  titleEn: string;
  titleMl: string;
  steps: RoutineStep[];
  displayName: string;
  communicationStyleEn: string;
  communicationStyleMl: string;
  emergencyContact: string;
}): string {
  const stepsMarkup = params.steps
    .map(
      (s, i) => `
      <div class="step">
        <div class="num">${i + 1}</div>
        <div>
          <div class="ml">${escapeHtml(s.titleMl)}</div>
          <div class="en">${escapeHtml(s.titleEn)}</div>
          <div class="tip">${escapeHtml(s.transitionWarningMl)} · ${escapeHtml(s.transitionWarningEn)}</div>
        </div>
      </div>`
    )
    .join("");

  return `<!doctype html>
<html lang="ml">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>Sahachari A4 Card — ${escapeHtml(params.titleEn)}</title>
<link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Malayalam:wght@500;700&family=Plus+Jakarta+Sans:wght@500;700&display=swap" rel="stylesheet" />
<style>
  body { font-family: 'Plus Jakarta Sans', 'Noto Sans Malayalam', sans-serif; background:#FAF7F2; color:#182623; margin:0; padding:24px; }
  .sheet { max-width:794px; margin:0 auto; background:#fff; border:2px solid #1B5E53; border-radius:16px; padding:28px; }
  .hdr { display:flex; justify-content:space-between; align-items:flex-start; border-bottom:2px solid #E6F0EC; padding-bottom:16px; margin-bottom:20px; }
  .brand { color:#1B5E53; font-weight:700; font-size:14px; letter-spacing:0.04em; text-transform:uppercase; }
  h1 { margin:6px 0 2px; font-size:22px; color:#143D36; }
  .sub { font-size:15px; color:#4A605B; margin:0; }
  .step { display:flex; gap:14px; align-items:flex-start; padding:12px 14px; border:1px solid #D7E4DF; border-radius:12px; margin-bottom:10px; background:#FAF7F2; }
  .num { width:34px; height:34px; border-radius:999px; background:#1B5E53; color:#fff; display:flex; align-items:center; justify-content:center; font-weight:700; flex-shrink:0; }
  .ml { font-weight:700; font-size:16px; color:#143D36; }
  .en { font-size:14px; color:#2F4440; margin-top:2px; }
  .tip { font-size:12px; color:#8A4329; margin-top:4px; }
  .pocket { margin-top:24px; border:2px dashed #C75B39; border-radius:14px; padding:18px; background:#E6F0EC; }
  .pocket h2 { margin:0 0 8px; font-size:16px; color:#143D36; }
  .pocket p { margin:4px 0; font-size:13px; line-height:1.5; }
  .print-btn { background:#1B5E53; color:#fff; border:none; padding:10px 18px; border-radius:10px; font-weight:700; cursor:pointer; }
  @media print { .print-btn { display:none; } body { background:#fff; padding:0; } .sheet { border:none; } }
</style>
</head>
<body>
  <div class="sheet">
    <div class="hdr">
      <div>
        <div class="brand">Sahachari · സഹചാരി — Printable A4 Visual Routine Strip</div>
        <h1>${escapeHtml(params.titleMl)}</h1>
        <p class="sub">${escapeHtml(params.titleEn)}</p>
      </div>
      <button class="print-btn" onclick="window.print()">Print / Save PDF</button>
    </div>
    ${stepsMarkup}
    <div class="pocket">
      <h2>✂ Cut &amp; Laminate — Pocket Calm Card (${escapeHtml(params.displayName)})</h2>
      <p><strong>മലയാളം:</strong> ${escapeHtml(params.communicationStyleMl)}</p>
      <p><strong>English:</strong> ${escapeHtml(params.communicationStyleEn)}</p>
      <p><strong>Care Circle Contact:</strong> ${escapeHtml(params.emergencyContact)}</p>
    </div>
  </div>
</body>
</html>`;
}

export const appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),
  }),

  routines: router({
    list: publicProcedure.query(async () => {
      return db.listRoutines();
    }),

    create: publicProcedure
      .input(
        z.object({
          nameEn: z.string().min(2).max(200),
          nameMl: z.string().min(1).max(200),
          context: contextEnum,
          steps: z.array(routineStepSchema).min(1).max(10),
          createdBy: z.string().default("caregiver"),
        })
      )
      .mutation(async ({ input }) => {
        const slug = `custom-${nanoid(8).toLowerCase()}`;
        return db.createRoutine({ ...input, slug });
      }),

    delete: publicProcedure
      .input(z.object({ slug: z.string().min(1) }))
      .mutation(async ({ input }) => {
        return { deleted: await db.deleteRoutineBySlug(input.slug) };
      }),

    generateAI: publicProcedure
      .input(
        z.object({
          prompt: z.string().min(3).max(500),
          context: contextEnum.default("home"),
        })
      )
      .mutation(async ({ input }) => {
        const fallbackSteps: RoutineStep[] = [
          {
            id: `ai-${nanoid(4)}`,
            titleEn: "Take one calm breath and check what you need",
            titleMl: "സാവധാനം ശ്വാസം എടുത്ത് വേണ്ട സാധനങ്ങൾ എടുക്കാം",
            icon: "heart",
            transitionWarningEn: "No rush. We will do this one step at a time.",
            transitionWarningMl: "ധൃതി വേണ്ട. ഓരോ പടിയായി നമുക്ക് ചെയ്യാം.",
          },
          {
            id: `ai-${nanoid(4)}`,
            titleEn: `Start the first small part of: ${input.prompt.slice(0, 50)}`,
            titleMl: "ആദ്യത്തെ ചെറിയ പടി മാത്രം തുടങ്ങാം",
            icon: "sparkles",
            transitionWarningEn: "In 2 minutes, we will move to the next step.",
            transitionWarningMl: "2 മിനിറ്റിനുള്ളിൽ അടുത്ത പടിയിലേക്ക് പോകാം.",
          },
          {
            id: `ai-${nanoid(4)}`,
            titleEn: "Sip water and check how your body feels",
            titleMl: "കുറച്ച് വെള്ളം കുടിച്ച് അല്പം വിശ്രമിക്കാം",
            icon: "water",
            transitionWarningEn: "Tap Calm Mode anytime if it feels overwhelming.",
            transitionWarningMl: "അസ്വസ്ഥത തോന്നിയാൽ 'ശാന്തമാകൂ' അമർത്താം.",
          },
          {
            id: `ai-${nanoid(4)}`,
            titleEn: "Finish calmly and celebrate",
            titleMl: "ശാന്തമായി പൂർത്തിയാക്കാം — വളരെ നന്നായി!",
            icon: "check",
            transitionWarningEn: "You did it! Take a short quiet break next.",
            transitionWarningMl: "നന്നായി ചെയ്തു! ഇനി അല്പം വിശ്രമിക്കാം.",
          },
        ];

        try {
          const result = await invokeLLM({
            messages: [
              {
                role: "system",
                content:
                  "You are Sahachari, a Malayalam-first cognitive assistive technology designer for neurodivergent children, youth, and adults in Kerala, India. Break any overwhelming daily task (written in English, Malayalam, or Manglish) into 4 to 5 ultra-clear, sensory-safe, dignified micro-steps. Every step must have natural plain Malayalam (titleMl, transitionWarningMl) and plain English (titleEn, transitionWarningEn) with zero clinical jargon. Choose one icon from: bag, shoes, bus, ship, ticket, seat, headphones, water, heart, hospital, clock, book, sparkles, home, check, hand.",
              },
              {
                role: "user",
                content: `Task to break down (${input.context} context): ${input.prompt}`,
              },
            ],
            outputSchema: {
              name: "sahachari_routine",
              strict: true,
              schema: {
                type: "object",
                additionalProperties: false,
                required: ["nameEn", "nameMl", "steps"],
                properties: {
                  nameEn: { type: "string" },
                  nameMl: { type: "string" },
                  steps: {
                    type: "array",
                    minItems: 4,
                    maxItems: 5,
                    items: {
                      type: "object",
                      additionalProperties: false,
                      required: [
                        "titleEn",
                        "titleMl",
                        "icon",
                        "transitionWarningEn",
                        "transitionWarningMl",
                      ],
                      properties: {
                        titleEn: { type: "string" },
                        titleMl: { type: "string" },
                        icon: {
                          type: "string",
                          enum: [
                            "bag",
                            "shoes",
                            "bus",
                            "ship",
                            "ticket",
                            "seat",
                            "headphones",
                            "water",
                            "heart",
                            "hospital",
                            "clock",
                            "book",
                            "sparkles",
                            "home",
                            "check",
                            "hand",
                          ],
                        },
                        transitionWarningEn: { type: "string" },
                        transitionWarningMl: { type: "string" },
                      },
                    },
                  },
                },
              },
            },
          });

          const rawContent = result.choices[0]?.message?.content;
          const text = typeof rawContent === "string" ? rawContent : "";
          const parsed = JSON.parse(text) as {
            nameEn: string;
            nameMl: string;
            steps: Array<Omit<RoutineStep, "id">>;
          };

          const steps: RoutineStep[] = parsed.steps.map((s, idx) => ({
            id: `ai-${idx + 1}-${nanoid(4)}`,
            ...s,
          }));

          const slug = `ai-${nanoid(8).toLowerCase()}`;
          const saved = await db.createRoutine({
            slug,
            nameEn: parsed.nameEn,
            nameMl: parsed.nameMl,
            context: input.context as RoutineContext,
            steps,
            createdBy: "ai-caregiver",
          });

          return { routine: saved, source: "ai" as const };
        } catch (error) {
          console.warn("[Sahachari AI] Falling back to offline template:", error);
          const slug = `ai-${nanoid(8).toLowerCase()}`;
          const saved = await db.createRoutine({
            slug,
            nameEn: input.prompt.slice(0, 80),
            nameMl: input.prompt.slice(0, 80),
            context: input.context as RoutineContext,
            steps: fallbackSteps,
            createdBy: "offline-fallback",
          });
          return { routine: saved, source: "fallback" as const };
        }
      }),
  }),

  care: router({
    listLogs: publicProcedure.query(async () => {
      return db.listTriggerLogs("default");
    }),

    addLog: publicProcedure
      .input(
        z.object({
          triggerTag: z.string().min(1).max(160),
          calmerTag: z.string().min(1).max(160),
          effectiveness: z.union([z.literal(1), z.literal(2), z.literal(3)]),
          context: contextEnum.default("home"),
          loggedBy: z.string().min(1).max(64).default("Caregiver"),
          note: z.string().max(500).optional(),
        })
      )
      .mutation(async ({ input }) => {
        return db.addTriggerLog(input);
      }),

    getPassport: publicProcedure.query(async () => {
      return db.getCarePassport("default");
    }),

    savePassport: publicProcedure
      .input(
        z.object({
          displayName: z.string().min(1).max(120),
          preferredLanguage: z.enum(["ml", "en"]),
          communicationStyleEn: z.string().min(1).max(500),
          communicationStyleMl: z.string().min(1).max(500),
          emergencyContact: z.string().min(1).max(160),
        })
      )
      .mutation(async ({ input }) => {
        return db.saveCarePassport({ profileKey: "default", ...input });
      }),
  }),

  voice: router({
    transcribeBase64: publicProcedure
      .input(
        z.object({
          audioBase64: z.string().min(10),
          mimeType: z.string().default("audio/webm"),
          language: z.enum(["ml", "en"]).default("en"),
        })
      )
      .mutation(async ({ input }) => {
        const buffer = Buffer.from(input.audioBase64, "base64");
        const ext = input.mimeType.includes("mp4") ? "m4a" : "webm";
        const { key } = await storagePutPrivate(
          `voice/dictation-${nanoid(8)}.${ext}`,
          buffer,
          input.mimeType
        );
        const signedUrl = await storageGetSignedUrl(key, 300);
        const res = await transcribeAudio({
          audioUrl: signedUrl,
          prompt:
            "Transcribe Kerala caregiver speech in Malayalam (മലയാളം), Manglish, or English about daily routines, BUDS school, Kochi Water Metro, bus trips, sensory overload, or PHC hospital visits.",
        });
        if ("error" in res) {
          throw new Error(res.error);
        }
        return { text: res.text, language: res.language };
      }),
  }),

  archive: router({
    list: publicProcedure.query(async () => {
      return db.listArchivedCards();
    }),

    saveCard: publicProcedure
      .input(
        z.object({
          titleEn: z.string().min(1).max(200),
          titleMl: z.string().min(1).max(200),
          routineSlug: z.string().min(1).max(96),
          steps: z.array(routineStepSchema).min(1),
          displayName: z.string().default("Sahachari User"),
          communicationStyleEn: z.string().default(""),
          communicationStyleMl: z.string().default(""),
          emergencyContact: z.string().default(""),
        })
      )
      .mutation(async ({ input }) => {
        const html = buildPrintableCardHtml(input);
        const filename = `cards/${input.routineSlug}-${nanoid(6)}.html`;
        const { key, url } = await storagePutPublic(
          filename,
          Buffer.from(html, "utf-8"),
          "text/html; charset=utf-8"
        );
        return db.saveArchivedCard({
          titleEn: input.titleEn,
          titleMl: input.titleMl,
          routineSlug: input.routineSlug,
          cardType: "routine-a4",
          storageKey: key,
          publicUrl: url,
        });
      }),
  }),

  centres: router({
    list: publicProcedure.query(() => KERALA_SUPPORT_CENTRES),
  }),

  passportShare: router({
    create: publicProcedure
      .input(
        z.object({
          consentConfirmed: z.literal(true),
          displayName: z.string().min(1).max(120),
          communicationStyleEn: z.string().min(1).max(600),
          communicationStyleMl: z.string().min(1).max(600),
          triggers: z.array(z.string().min(1).max(160)).max(8),
          calmers: z.array(z.string().min(1).max(160)).max(8),
          emergencyContact: z.string().max(160).optional(),
          includeEmergencyContact: z.boolean().default(false),
          accessPin: z.string().max(8).optional(),
          expiryHours: z.enum(["24", "168", "720"]).default("168"),
        })
      )
      .mutation(async ({ input }) => {
        const token = nanoid(12);
        const expiresAt = new Date(Date.now() + Number(input.expiryHours) * 60 * 60 * 1000);
        return db.createSharedPassport({
          token,
          displayName: input.displayName,
          communicationStyleEn: input.communicationStyleEn,
          communicationStyleMl: input.communicationStyleMl,
          triggers: input.triggers,
          calmers: input.calmers,
          emergencyContact: input.emergencyContact,
          includeEmergencyContact: input.includeEmergencyContact,
          accessPin: input.accessPin?.trim() || undefined,
          expiresAt,
        });
      }),

    list: publicProcedure.query(async () => {
      return db.listSharedPassports();
    }),

    revoke: publicProcedure
      .input(z.object({ token: z.string().min(4).max(32) }))
      .mutation(async ({ input }) => {
        return { revoked: await db.revokeSharedPassport(input.token) };
      }),

    view: publicProcedure
      .input(
        z.object({
          token: z.string().min(4).max(32),
          pin: z.string().max(16).optional(),
        })
      )
      .query(async ({ input }) => {
        return db.viewSharedPassport(input.token, input.pin);
      }),
  }),
});

export type AppRouter = typeof appRouter;
