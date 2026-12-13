import "dotenv/config";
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
import {
  detectBotEmotion,
  getElevenLabsApiKey,
  synthesizeCalmNarrator,
} from "./calmVoice";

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
<title>Thanal · തണൽ A4 Card — ${escapeHtml(params.titleEn)}</title>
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
        <div class="brand">Thanal · തണൽ — Printable A4 Visual Routine Strip</div>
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

// Lightweight per-IP sliding-window rate limiter for AI & voice endpoints
const aiRateBuckets = new Map<string, number[]>();
function assertRateLimit(ip: string, bucket: string, limit = 25, windowMs = 60_000) {
  const key = `${bucket}:${ip}`;
  const now = Date.now();
  const recent = (aiRateBuckets.get(key) ?? []).filter(ts => now - ts < windowMs);
  if (recent.length >= limit) {
    throw new Error("Rate limit exceeded — please wait a moment and try again.");
  }
  recent.push(now);
  aiRateBuckets.set(key, recent);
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
      const all = await db.listRoutines();
      const seen = new Set<string>();
      const deduped = [];
      for (const r of all) {
        const norm = r.nameEn.trim().toLowerCase();
        if (seen.has(norm)) continue;
        seen.add(norm);
        deduped.push(r);
        if (deduped.length >= 25) break;
      }
      return deduped;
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
      .mutation(async ({ input, ctx }) => {
        const clientIp = ctx.req?.ip || ctx.req?.headers?.["x-forwarded-for"]?.toString() || "local";
        assertRateLimit(clientIp, "generateAI", 20);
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
      .mutation(async ({ input, ctx }) => {
        const clientIp = ctx.req?.ip || ctx.req?.headers?.["x-forwarded-for"]?.toString() || "local";
        assertRateLimit(clientIp, "voiceSTT", 30);
        const buffer = Buffer.from(input.audioBase64, "base64");
        const cleanMime = input.mimeType.split(";")[0].trim() || "audio/webm";
        const ext = cleanMime.includes("mp4")
          ? "m4a"
          : cleanMime.includes("mpeg") || cleanMime.includes("mp3")
            ? "mp3"
            : cleanMime.includes("wav")
              ? "wav"
              : cleanMime.includes("ogg")
                ? "ogg"
                : "webm";

        // 1. Primary STT: Sarvam AI saaras:v3 (auto Malayalam + English + Manglish)
        let sarvamKey = process.env.SARVAM_API_KEY;
        if (!sarvamKey) {
          try {
            const fs = await import("fs");
            const envText = fs.readFileSync(process.cwd() + "/.env", "utf8");
            const m = envText.match(/^SARVAM_API_KEY=(.+)$/m);
            if (m?.[1]) {
              sarvamKey = m[1].trim();
              process.env.SARVAM_API_KEY = sarvamKey;
            }
          } catch {
            // ignore if .env missing
          }
        }
        if (sarvamKey) {
          try {
            const form = new FormData();
            const blob = new Blob([buffer], { type: cleanMime });
            form.append("file", blob, `dictation.${ext}`);
            form.append("model", "saaras:v3");
            form.append("mode", "translit");
            form.append("language_code", "unknown");

            const sarvamRes = await fetch("https://api.sarvam.ai/speech-to-text", {
              method: "POST",
              headers: { "api-subscription-key": sarvamKey },
              body: form,
            });
            if (sarvamRes.ok) {
              const data = (await sarvamRes.json()) as {
                transcript?: string;
                language_code?: string;
              };
              if (data.transcript && data.transcript.trim().length > 0) {
                return {
                  text: data.transcript.trim(),
                  language: data.language_code ?? input.language,
                  provider: "Sarvam AI (saaras:v3)",
                };
              }
            }
          } catch (err) {
            console.warn("[Sarvam STT] Falling back to Whisper:", err);
          }
        }

        // 2. Fallback STT: Manus Whisper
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
        return { text: res.text, language: res.language, provider: "Manus Whisper" };
      }),

    speakCalm: publicProcedure
      .input(
        z.object({
          text: z.string().min(1).max(420),
          lang: z.enum(["ml", "en"]).default("ml"),
          voice: z.enum(["woman", "man"]).default("woman"),
        })
      )
      .mutation(async ({ input, ctx }) => {
        const clientIp =
          ctx.req?.ip ||
          ctx.req?.headers?.["x-forwarded-for"]?.toString() ||
          "local";
        assertRateLimit(clientIp, "voiceCalmTTS", 45);
        return synthesizeCalmNarrator(input);
      }),
  }),

  bots: router({
    converse: publicProcedure
      .input(
        z.object({
          botId: z.enum(["auto", "aasha", "neela", "kutti", "thanal"]),
          message: z.string().min(1).max(400),
          lang: z.enum(["ml", "en"]).default("ml"),
          speak: z.boolean().default(true),
        })
      )
      .mutation(async ({ input, ctx }) => {
        const clientIp = ctx.req?.ip || ctx.req?.headers?.["x-forwarded-for"]?.toString() || "local";
        assertRateLimit(clientIp, "botsConverse", 30);

        const pickBotFromSpeech = (msg: string): "aasha" | "neela" | "kutti" | "thanal" => {
          const lower = msg.toLowerCase();
          if (/loud|noise|calm|breath|panic|scared|anxious|overwhelm|quiet|ശബ്ദം|ശാന്ത|പേടി|ഭയം/.test(lower)) {
            return "aasha";
          }
          if (/metro|bus|boat|water|ticket|seat|station|travel|way|step|ബസ്|മെട്രോ|യാത്ര|വഴി/.test(lower)) {
            return "neela";
          }
          if (/qr|passport|whatsapp|emergency|share|card|print|caregiver|doctor|teacher|കാർഡ്|പാസ്പോർട്ട്/.test(lower)) {
            return "thanal";
          }
          return "kutti";
        };
        const resolvedBotId: "aasha" | "neela" | "kutti" | "thanal" =
          input.botId === "auto" ? pickBotFromSpeech(input.message) : input.botId;

        const BOT_PROFILES = {
          aasha: {
            voice: "Aasha · Exact Cloned (ElevenLabs)",
            studioVoiceId: "Vindemiatrix",
            elevenVoiceId: process.env.ELEVENLABS_VOICE_AASHA || "d6PEMy19W52yyoCxDYck",
            persona:
              "You are Aasha (ആശ), a warm, gentle, sensory-safe Calm Mode companion in Kerala. Speak in 1-2 short soothing sentences. Help with breathing, noise overload, or anxiety. Never diagnose.",
          },
          neela: {
            voice: "Neela · Exact Cloned (ElevenLabs)",
            studioVoiceId: "Erinome",
            elevenVoiceId: process.env.ELEVENLABS_VOICE_NEELA || "A4hOR2vsvB760FmjgW7V",
            persona:
              "You are Neela (നീല), a clear, friendly Kochi Water Metro, bus, and BUDS school Step Navigator. Reply in 1-2 short reassuring sentences focusing on just the next single step and a 2-minute warning.",
          },
          kutti: {
            voice: "Kutti · Exact Cloned (ElevenLabs)",
            studioVoiceId: "Leda",
            elevenVoiceId: process.env.ELEVENLABS_VOICE_KUTTI || "gbnsT2Cx1TXTHeCn5Fk2",
            persona:
              "You are Kutti (കുട്ടി), a cheerful Malayalam & Manglish Voice AI buddy. Reply in 1-2 warm sentences turning the user's event (like school sports day or hospital visit) into 2-3 tiny calm steps.",
          },
          thanal: {
            voice: "Thanal · Exact Cloned (ElevenLabs)",
            studioVoiceId: "Achird",
            elevenVoiceId: process.env.ELEVENLABS_VOICE_THANAL || "cKTqpuwfLLkrNzfK2Wv9",
            persona:
              "You are Thanal (തണൽ), a steady, trustworthy Care Guardian. Reply in 1-2 short reassuring sentences about Care Passports, WhatsApp handoffs, and privacy-protected Smart Emergency QR codes.",
          },
        } as const;

        const profile = BOT_PROFILES[resolvedBotId];
        const langInstruction =
          input.lang === "ml"
            ? "Reply primarily in simple, warm, emotionally expressive natural Malayalam (മലയാളം) using gentle pauses and heartfelt tone that matches the user's feelings, max 2 short sentences."
            : "Reply in simple, warm, emotionally expressive plain English (you may greet with Namaskaram) using natural pauses and heartfelt tone that matches the user's feelings, max 2 short sentences.";

        let replyText = "";
        let provider = "offline-fallback";

        // 1. Primary: Manus Best AI Model (invokeLLM) for nuanced Malayalam & Kerala care tasks
        // 1. Primary: OpenRouter Free Models (openrouter/free)
        const openRouterKey = process.env.OPENROUTER_API_KEY;
        if (openRouterKey) {
          try {
            const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
              method: "POST",
              signal: AbortSignal.timeout(10_000),
              headers: {
                Authorization: `Bearer ${openRouterKey}`,
                "Content-Type": "application/json",
                "HTTP-Referer": "https://thanal.manus.space",
                "X-Title": "Thanal Companion",
              },
              body: JSON.stringify({
                model: "openrouter/free",
                max_tokens: 180,
                messages: [
                  { role: "system", content: `${profile.persona} ${langInstruction}` },
                  { role: "user", content: input.message },
                ],
              }),
            });
            if (res.ok) {
              const json = (await res.json()) as {
                choices?: Array<{ message?: { content?: string } }>;
              };
              const content = json.choices?.[0]?.message?.content?.trim();
              if (content) {
                replyText = content;
                provider = "OpenRouter Free";
              }
            }
          } catch (err) {
            console.warn("[OpenRouter Bots] Falling back to Manus AI:", err);
          }
        }

        // 2. Fallback: Manus Best AI Model (invokeLLM)
        if (!replyText) {
          try {
            const llmRes = await invokeLLM({
              messages: [
                { role: "system", content: `${profile.persona} ${langInstruction}` },
                { role: "user", content: input.message },
              ],
              maxTokens: 180,
            });
            const raw = llmRes.choices?.[0]?.message?.content;
            if (typeof raw === "string" && raw.trim()) {
              replyText = raw.trim();
              provider = "Manus AI Agent";
            }
          } catch (err) {
            console.warn("[Manus AI Bots] Error:", err);
          }
        }

        // 3. Deterministic calm fallback
        if (!replyText) {
          replyText =
            input.lang === "ml"
              ? `ഞാൻ കൂടെയുണ്ട്. നമുക്ക് പതുക്കെ ശ്വസിക്കാം, ഒരു സമയം ഒരു പടി മാത്രം.`
              : `I am right here with you. Let us take one slow breath and move one calm step at a time.`;
        }

        // 4. Live Gemini 3.8 Flash Lite TTS with each bot's custom voice
        // 4. Direct ElevenLabs REST TTS (dynamic speech for every reply using user's ElevenLabs API key)
        const emotion = detectBotEmotion(input.message, replyText, resolvedBotId);
        let audioBase64: string | null = null;
        let audioMimeType: string | null = null;
        let voiceProvider: "ElevenLabs Live" | "Sarvam Bulbul TTS" | "Device Voice" =
          "Device Voice";
        const elevenKey = getElevenLabsApiKey();
        if (input.speak && elevenKey) {
          try {
            const ttsRes = await fetch(
              `https://api.elevenlabs.io/v1/text-to-speech/${profile.elevenVoiceId}`,
              {
                method: "POST",
                headers: {
                  "xi-api-key": elevenKey,
                  "Content-Type": "application/json",
                  Accept: "audio/mpeg",
                },
                body: JSON.stringify({
                  text: replyText,
                  model_id: "eleven_multilingual_v2",
                  voice_settings: {
                    stability: emotion.stability,
                    similarity_boost: emotion.similarity_boost,
                    style: emotion.style,
                    speed: emotion.speed,
                    use_speaker_boost: emotion.use_speaker_boost,
                  },
                }),
              }
            );
            if (ttsRes.ok) {
              const buf = Buffer.from(await ttsRes.arrayBuffer());
              audioBase64 = buf.toString("base64");
              audioMimeType = "audio/mpeg";
              voiceProvider = "ElevenLabs Live";
            }
          } catch (err) {
            console.warn("[ElevenLabs TTS] Falling back to Sarvam TTS:", err);
          }
        }

        // 5. Secondary dynamic cloud TTS fallback: Sarvam AI Bulbul (never Gemini, never static intro clip)
        const sarvamTtsKey = process.env.SARVAM_API_KEY;
        if (input.speak && !audioBase64 && sarvamTtsKey) {
          try {
            const ttsRes = await fetch(
              "https://api.sarvam.ai/text-to-speech",
              {
                method: "POST",
                headers: {
                  "Content-Type": "application/json",
                  "api-subscription-key": sarvamTtsKey,
                },
                body: JSON.stringify({
                  inputs: [replyText.slice(0, 350)],
                  target_language_code: input.lang === "ml" ? "ml-IN" : "en-IN",
                  speaker: resolvedBotId === "thanal" ? "abhilash" : "anushka",
                  model: "bulbul:v2",
                }),
              }
            );
            if (ttsRes.ok) {
              const ttsJson = (await ttsRes.json()) as { audios?: string[] };
              if (ttsJson.audios?.[0]) {
                audioBase64 = ttsJson.audios[0];
                audioMimeType = "audio/wav";
                voiceProvider = "Sarvam Bulbul TTS";
              }
            }
          } catch (err) {
            console.warn("[Sarvam TTS Fallback] Falling back to browser dynamic voice:", err);
          }
        }

        return {
          botId: resolvedBotId,
          replyText,
          provider,
          voiceName: profile.voice,
          voiceProvider,
          emotionTone: emotion.tone,
          emotionLabel: emotion.label,
          audioBase64,
          audioMimeType,
        };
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
