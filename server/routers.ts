import crypto from "node:crypto";
import { TRPCError } from "@trpc/server";
import { COOKIE_NAME } from "@shared/const";
import { nanoid } from "nanoid";
import { z } from "zod";
import {
  KERALA_SUPPORT_CENTRES,
  PRESET_ROUTINES,
  RoutineContext,
  RoutineStep,
} from "../shared/thanalData";
import * as db from "./db";
import { getSessionCookieOptions } from "./_core/cookies";
import { ENV } from "./_core/env";
import { invokeLLM } from "./_core/llm";
import { assertRateLimit, getClientIp } from "./_core/security";
import { systemRouter } from "./_core/systemRouter";
import { protectedProcedure, publicProcedure, router } from "./_core/trpc";
import { transcribeAudio } from "./_core/voiceTranscription";
import { storageGetSignedUrl, storagePutPrivate } from "./storage";
import { detectBotEmotion, synthesizeCalmNarrator } from "./calmVoice";

const STEP_ICONS = [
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
] as const;

const routineStepSchema = z.object({
  id: z.string(),
  titleEn: z.string().min(1).max(200),
  titleMl: z.string().min(1).max(200),
  icon: z.enum(STEP_ICONS),
  transitionWarningEn: z.string().max(250),
  transitionWarningMl: z.string().max(250),
});

const aiRoutineOutputSchema = z.object({
  nameEn: z.string().min(2).max(160),
  nameMl: z.string().min(1).max(160),
  steps: z
    .array(
      z.object({
        titleEn: z.string().min(2).max(180),
        titleMl: z.string().min(1).max(180),
        icon: z.enum(STEP_ICONS),
        transitionWarningEn: z.string().min(2).max(200),
        transitionWarningMl: z.string().min(1).max(200),
      })
    )
    .min(3)
    .max(6),
});

const contextEnum = z.enum(["home", "school", "transit", "hospital"]);

function enforceRateLimit(key: string, bucket: string, limit: number, windowMs = 60_000) {
  try {
    assertRateLimit(key, bucket, limit, windowMs);
  } catch (err) {
    throw new TRPCError({
      code: "TOO_MANY_REQUESTS",
      message:
        err instanceof Error
          ? err.message
          : "Rate limit exceeded — please wait a moment and try again.",
    });
  }
}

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
  emergencyContact?: string;
  includeEmergencyContact: boolean;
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

  const safeEmergency =
    params.includeEmergencyContact && params.emergencyContact?.trim()
      ? `<p><strong>Care Circle Contact:</strong> ${escapeHtml(params.emergencyContact.trim())}</p>`
      : "";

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
      ${safeEmergency}
    </div>
  </div>
</body>
</html>`;
}

const CRISIS_OR_MEDICAL_DISCLAIMER =
  "Thanal supports everyday sensory and routine transitions only and is not medical, diagnostic, or emergency care. For urgent health or safety help in India, call 112 / 108 or contact a doctor immediately.";

function isMedicalOrCrisisPrompt(text: string): boolean {
  return /\b(suicid|self[- ]?harm|kill myself|overdose|seizure|convulsion|chest pain|unconscious|bleeding|anaphylaxis|poison|dosage|prescribe|mg|diagnos|autism cure|medication dose)\b|ആത്മഹത്യ|അടിയന്തര|ശ്വാസംമുട്ടൽ|രക്തസ്രാവം|മരുന്ന് ഡോസ്/.test(
    text.toLowerCase()
  );
}

function containsUnsafeClinicalContent(text: string): boolean {
  return /\b(prescribe|dosage|\d+\s?mg|diagnose with|cure autism|stop taking medication|self[- ]?harm|kill yourself|suicide method)\b/i.test(
    text
  );
}

function buildScenarioFallbackRoutine(
  prompt: string,
  context: RoutineContext
): {
  nameEn: string;
  nameMl: string;
  steps: RoutineStep[];
  disclaimer: string | null;
} {
  const lower = prompt.toLowerCase();
  const shortTask = prompt.trim().replace(/\s+/g, " ").slice(0, 56);

  if (isMedicalOrCrisisPrompt(prompt)) {
    return {
      nameEn: "Calm Safety & Immediate Care Support",
      nameMl: "സുരക്ഷിതവും ശാന്തവുമായ അടിയന്തര സഹായം",
      disclaimer: CRISIS_OR_MEDICAL_DISCLAIMER,
      steps: [
        {
          id: `fb-${nanoid(4)}`,
          titleEn: "Move to a safe, quiet spot with a trusted caregiver",
          titleMl: "വിശ്വസ്തനായ പരിചാരകനൊപ്പം സുരക്ഷിതവും ശാന്തവുമായ സ്ഥലത്തേക്ക് മാറാം",
          icon: "heart",
          transitionWarningEn: "Stay together and keep surroundings calm.",
          transitionWarningMl: "ഒപ്പം നിൽക്കാം, ചുറ്റുപാട് ശാന്തമാക്കാം.",
        },
        {
          id: `fb-${nanoid(4)}`,
          titleEn: "Call 112 / 108 or a qualified doctor right away if urgent",
          titleMl: "അടിയന്തര സാഹചര്യമാണെങ്കിൽ ഉടൻ 112 / 108 അല്ലെങ്കിൽ ഡോക്ടറെ വിളിക്കാം",
          icon: "hospital",
          transitionWarningEn: "Thanal cannot provide medical or crisis guidance.",
          transitionWarningMl: "തണൽ ചികിത്സാ നിർദ്ദേശങ്ങൾക്ക് പകരമല്ല.",
        },
        {
          id: `fb-${nanoid(4)}`,
          titleEn: "Keep Care Circle contact and health card ready",
          titleMl: "അടിയന്തര ഫോൺ നമ്പറും ഹെൽത്ത് കാർഡും കയ്യിൽ കരുതാം",
          icon: "hand",
          transitionWarningEn: "Share only essential comfort details with responders.",
          transitionWarningMl: "ആവശ്യമായ വിവരങ്ങൾ മാത്രം സഹായികളുമായി പങ്കുവെക്കാം.",
        },
        {
          id: `fb-${nanoid(4)}`,
          titleEn: "Take slow breaths while waiting for help",
          titleMl: "സഹായം എത്തുന്നത് വരെ പതുക്കെ ശ്വസിക്കാം",
          icon: "water",
          transitionWarningEn: "One calm breath at a time.",
          transitionWarningMl: "ഓരോ ശ്വാസവും സാവധാനം എടുക്കാം.",
        },
      ],
    };
  }

  // Transit: English + Manglish (yatra, vandi, bus, metro, boat) + Malayalam
  if (
    context === "transit" ||
    /\b(bus|metro|boat|ferry|train|auto|car|travel|trip|ticket|station|yatra|vandi|ksrtc)\b|ബസ്|മെട്രോ|യാത്ര|വണ്ടി|ബോട്ട്/.test(
      lower
    )
  ) {
    return {
      nameEn: `Calm Travel Plan: ${shortTask}`,
      nameMl: `ശാന്തമായ യാത്രാ ക്രമം (${shortTask})`,
      disclaimer: null,
      steps: [
        {
          id: `fb-${nanoid(4)}`,
          titleEn: "Pack water, ear protection, and ticket/card before leaving",
          titleMl: "ഇറങ്ങുന്നതിന് മുമ്പ് വെള്ളം, ചെവി സംരക്ഷണം, ടിക്കറ്റ് എന്നിവ എടുക്കാം",
          icon: "bag",
          transitionWarningEn: "In 2 minutes we will step out for the journey.",
          transitionWarningMl: "2 മിനിറ്റിനുള്ളിൽ നമുക്ക് യാത്രയ്ക്കായി ഇറങ്ങാം.",
        },
        {
          id: `fb-${nanoid(4)}`,
          titleEn: "Wait at a quieter edge of the stop or boarding gate",
          titleMl: "സ്റ്റോപ്പിലോ ഗേറ്റിലോ തിരക്ക് കുറഞ്ഞ വശത്ത് കാത്തിരിക്കാം",
          icon: "ticket",
          transitionWarningEn: "There may be horns or gate beeps; ear cover helps.",
          transitionWarningMl: "ഹോണോ ബീപ്പ് ശബ്ദമോ ഉണ്ടാകാം; ചെവി മൂടുന്നത് സഹായിക്കും.",
        },
        {
          id: `fb-${nanoid(4)}`,
          titleEn: "Board slowly, hold the rail, and choose a calm seat",
          titleMl: "സാവധാനം കയറി കൈവരി പിടിച്ച് ശാന്തമായ സീറ്റിൽ ഇരിക്കാം",
          icon: "bus",
          transitionWarningEn: "Sip water or look out the window to stay settled.",
          transitionWarningMl: "വെള്ളം കുടിക്കുകയോ പുറത്തേക്ക് നോക്കിയിരിക്കുകയോ ചെയ്യാം.",
        },
        {
          id: `fb-${nanoid(4)}`,
          titleEn: "Wait until the vehicle stops completely, then step off",
          titleMl: "വാഹനം പൂർണ്ണമായും നിന്ന ശേഷം മാത്രം ഇറങ്ങാം",
          icon: "check",
          transitionWarningEn: "Well done! Take a short quiet pause after arriving.",
          transitionWarningMl: "വളരെ നന്നായി! എത്തിയ ശേഷം അല്പം വിശ്രമിക്കാം.",
        },
      ],
    };
  }

  // School / BUDS / Study / Sports / Exam: English + Manglish (padikkan, pareeksha) + Malayalam
  if (
    context === "school" ||
    /\b(school|buds|class|teacher|homework|study|exam|sports|assembly|padikkan|pareeksha|clg|college)\b|സ്കൂൾ|പഠനം|പരീക്ഷ|ക്ലാസ്/.test(
      lower
    )
  ) {
    return {
      nameEn: `School & Learning Steps: ${shortTask}`,
      nameMl: `സ്കൂൾ / പഠന പടികൾ (${shortTask})`,
      disclaimer: null,
      steps: [
        {
          id: `fb-${nanoid(4)}`,
          titleEn: "Keep only one item or notebook ready first",
          titleMl: "ആദ്യം ആവശ്യമുള്ള ഒരു പുസ്തകമോ സാധനമോ മാത്രം എടുത്തുവെക്കാം",
          icon: "book",
          transitionWarningEn: "Less clutter helps the mind stay calm.",
          transitionWarningMl: "സാധനങ്ങൾ കുറയ്ക്കുന്നത് മനസ്സിന് ശാന്തത നൽകും.",
        },
        {
          id: `fb-${nanoid(4)}`,
          titleEn: "Give a 2-minute visual cue before starting or switching tasks",
          titleMl: "അടുത്ത കാര്യം തുടങ്ങുന്നതിന് 2 മിനിറ്റ് മുമ്പ് സൂചന നൽകാം",
          icon: "clock",
          transitionWarningEn: "One small step at a time with no hurry.",
          transitionWarningMl: "ധൃതിയില്ലാതെ ഓരോ ചെറിയ പടിയായി ചെയ്യാം.",
        },
        {
          id: `fb-${nanoid(4)}`,
          titleEn: "Take a 3-minute water and quiet-corner break halfway",
          titleMl: "പകുതിയാകുമ്പോൾ 3 മിനിറ്റ് വെള്ളം കുടിച്ച് വിശ്രമിക്കാം",
          icon: "water",
          transitionWarningEn: "Show a Calm Card to the teacher anytime if noisy.",
          transitionWarningMl: "ശബ്ദം കൂടിയാൽ ടീച്ചറെ കാം കാർഡ് കാണിക്കാം.",
        },
        {
          id: `fb-${nanoid(4)}`,
          titleEn: "Pack up calmly and celebrate finishing the task",
          titleMl: "സാധനങ്ങൾ എടുത്തുവെച്ച് പൂർത്തിയാക്കിയതിൽ സന്തോഷിക്കാം",
          icon: "check",
          transitionWarningEn: "Great effort! Time for a favourite calm reward.",
          transitionWarningMl: "വളരെ നന്നായി! ഇനി ഇഷ്ടമുള്ള ശാന്തമായ കാര്യം ചെയ്യാം.",
        },
      ],
    };
  }

  // Hospital / Clinic / Dentist: English + Manglish (ashupathri, pallu, doctor) + Malayalam
  if (
    context === "hospital" ||
    /\b(hospital|phc|clinic|doctor|nurse|dentist|checkup|blood|vaccine|ashupathri|pallu|lab)\b|ആശുപത്രി|ഡോക്ടർ|ക്ലിനിക്ക്|പല്ല്/.test(
      lower
    )
  ) {
    return {
      nameEn: `Clinic & Checkup Plan: ${shortTask}`,
      nameMl: `ആശുപത്രി / ചെക്കപ്പ് പടികൾ (${shortTask})`,
      disclaimer:
        "Routine steps help prepare for a clinic visit and do not replace clinical advice from your doctor.",
      steps: [
        {
          id: `fb-${nanoid(4)}`,
          titleEn: "Pack health card, Care Passport, and comfort item",
          titleMl: "ഹെൽത്ത് കാർഡ്, കെയർ പാസ്‌പോർട്ട്, ഇഷ്ടമുള്ള ചെറിയ സാധനം എന്നിവ എടുക്കാം",
          icon: "hospital",
          transitionWarningEn: "Show the Care Passport at reception so staff speak gently.",
          transitionWarningMl: "റിസപ്ഷനിൽ കെയർ പാസ്‌പോർട്ട് കാണിക്കാം.",
        },
        {
          id: `fb-${nanoid(4)}`,
          titleEn: "Wait in a quieter corner away from bright lights or crowds",
          titleMl: "തിരക്കും കടുത്ത വെളിച്ചവും കുറഞ്ഞ മൂലയിൽ ഇരിക്കാം",
          icon: "seat",
          transitionWarningEn: "Waiting may take a few minutes; sip water slowly.",
          transitionWarningMl: "കുറച്ചു സമയം കാത്തിരിക്കേണ്ടി വരാം; പതുക്കെ വെള്ളം കുടിക്കാം.",
        },
        {
          id: `fb-${nanoid(4)}`,
          titleEn: "Ask the doctor/nurse to explain one step before touching",
          titleMl: "പരിശോധിക്കുന്നതിന് മുമ്പ് ഓരോ കാര്യവും സാവധാനം പറയാൻ ആവശ്യപ്പെടാം",
          icon: "heart",
          transitionWarningEn: "Hold caregiver's hand or squeeze a comfort object.",
          transitionWarningMl: "കൈ പിടിച്ചിരിക്കാം, ഭയപ്പെടേണ്ടതില്ല.",
        },
        {
          id: `fb-${nanoid(4)}`,
          titleEn: "Head home for quiet rest after the visit",
          titleMl: "പരിശോധന കഴിഞ്ഞ് ശാന്തമായി വീട്ടിലേക്ക് മടങ്ങി വിശ്രമിക്കാം",
          icon: "home",
          transitionWarningEn: "You did well! Quiet time comes next.",
          transitionWarningMl: "വളരെ നന്നായി! ഇനി വീട്ടിൽ വിശ്രമിക്കാം.",
        },
      ],
    };
  }

  // Sensory Outing / Haircut / Crowd / Festival: English + Manglish (mudi, kada, utsavam, shabdam) + Malayalam
  if (
    /\b(haircut|salon|barber|crowd|noise|loud|festival|temple|church|mall|shop|market|mudi|kada|utsavam|shabdam|wedding|kalyanam)\b|മുടി|ശബ്ദം|ആൾക്കൂട്ടം|ഉത്സവം|കട|കല്യാണം/.test(
      lower
    )
  ) {
    return {
      nameEn: `Sensory-Safe Outing: ${shortTask}`,
      nameMl: `ശാന്തമായ പുറത്തുപോക്ക് (${shortTask})`,
      disclaimer: null,
      steps: [
        {
          id: `fb-${nanoid(4)}`,
          titleEn: "Carry headphones/ear cover and preview what will happen",
          titleMl: "ഹെഡ്‌ഫോണോ ചെവി മൂടിയോ കരുതി, എന്ത് സംഭവിക്കുമെന്ന് മുൻകൂട്ടി പറയാം",
          icon: "headphones",
          transitionWarningEn: "Explain how long we will stay before going in.",
          transitionWarningMl: "എത്ര സമയം അവിടെ നിൽക്കുമെന്ന് ആദ്യമേ പറയാം.",
        },
        {
          id: `fb-${nanoid(4)}`,
          titleEn: "Pick a quieter time or edge spot away from loudspeakers",
          titleMl: "ഉച്ചഭാഷിണികളിൽ നിന്നും തിരക്കിൽ നിന്നും മാറി ശാന്തമായ സ്ഥലം തിരഞ്ഞെടുക്കാം",
          icon: "seat",
          transitionWarningEn: "Tap Calm Mode or show a Need Quiet Space card anytime.",
          transitionWarningMl: "അസ്വസ്ഥത തോന്നിയാൽ 'ശാന്തമാകൂ' അമർത്താം.",
        },
        {
          id: `fb-${nanoid(4)}`,
          titleEn: "Take a short water break every 10–15 minutes",
          titleMl: "ഓരോ 10-15 മിനിറ്റിലും അല്പം വെള്ളം കുടിച്ച് വിശ്രമിക്കാം",
          icon: "water",
          transitionWarningEn: "No pressure to stay longer if sensory load rises.",
          transitionWarningMl: "ബുദ്ധിമുട്ട് തോന്നിയാൽ നേരത്തെ തിരിക്കാം.",
        },
        {
          id: `fb-${nanoid(4)}`,
          titleEn: "Return to a quiet space and wind down gently",
          titleMl: "ശാന്തമായ സ്ഥലത്തേക്ക് മടങ്ങി പതുക്കെ വിശ്രമിക്കാം",
          icon: "home",
          transitionWarningEn: "Great job handling a busy environment!",
          transitionWarningMl: "വളരെ നന്നായി ചെയ്തു! ഇനി ശാന്തമായിരിക്കാം.",
        },
      ],
    };
  }

  // Home Daily Routine / Sleep / Bath / Food: English + Manglish (urakkam, kulikkan, bhakshanam) + Malayalam
  if (
    context === "home" ||
    /\b(sleep|bed|bath|shower|brush|eat|food|meal|morning|night|dress|urakkam|urangaan|kulikkan|kulikkuka|bhakshanam)\b|ഉറക്കം|കുളി|ഭക്ഷണം|പ്രഭാതം|രാത്രി/.test(
      lower
    )
  ) {
    return {
      nameEn: `Home Routine: ${shortTask}`,
      nameMl: `വീട്ടിലെ ദിനചര്യ (${shortTask})`,
      disclaimer: null,
      steps: [
        {
          id: `fb-${nanoid(4)}`,
          titleEn: "Dim bright lights/TV and give a gentle 2-minute cue",
          titleMl: "ശബ്ദവും കടുത്ത വെളിച്ചവും കുറച്ച് 2 മിനിറ്റ് മുൻകൂർ സൂചന നൽകാം",
          icon: "clock",
          transitionWarningEn: "In 2 minutes we will begin this home step.",
          transitionWarningMl: "2 മിനിറ്റിനുള്ളിൽ നമുക്ക് ഇത് തുടങ്ങാം.",
        },
        {
          id: `fb-${nanoid(4)}`,
          titleEn: "Do just the first small action together calmly",
          titleMl: "ആദ്യത്തെ ചെറിയ പടി മാത്രം ഒരുമിച്ച് ശാന്തമായി ചെയ്യാം",
          icon: "hand",
          transitionWarningEn: "One clear instruction at a time; allow 10 seconds.",
          transitionWarningMl: "ഒരു സമയം ഒരു കാര്യം മാത്രം; 10 സെക്കൻഡ് സമയം നൽകാം.",
        },
        {
          id: `fb-${nanoid(4)}`,
          titleEn: "Offer a sip of water and a slow calming breath",
          titleMl: "കുറച്ച് വെള്ളം കുടിച്ച് സാവധാനം ശ്വാസം എടുക്കാം",
          icon: "water",
          transitionWarningEn: "Pause briefly if sensory discomfort appears.",
          transitionWarningMl: "അസ്വസ്ഥത തോന്നിയാൽ ഒരു നിമിഷം നിർത്തി വിശ്രമിക്കാം.",
        },
        {
          id: `fb-${nanoid(4)}`,
          titleEn: "Finish calmly and move to a favourite quiet activity",
          titleMl: "ശാന്തമായി പൂർത്തിയാക്കി ഇഷ്ടമുള്ള വിശ്രമത്തിലേക്ക് മാറാം",
          icon: "home",
          transitionWarningEn: "Well done! Routine complete.",
          transitionWarningMl: "വളരെ നന്നായി ചെയ്തു! ഇന്നത്തെ പടി പൂർത്തിയായി.",
        },
      ],
    };
  }

  return {
    nameEn: `Calm Step Plan: ${shortTask}`,
    nameMl: `ശാന്തമായ സ്റ്റെപ്പ് പ്ലാൻ (${shortTask})`,
    disclaimer: null,
    steps: [
      {
        id: `fb-${nanoid(4)}`,
        titleEn: "Take one slow breath and gather only what you need",
        titleMl: "സാവധാനം ശ്വാസം എടുത്ത് വേണ്ട സാധനങ്ങൾ മാത്രം എടുക്കാം",
        icon: "heart",
        transitionWarningEn: "No rush. We will do this one step at a time.",
        transitionWarningMl: "ധൃതി വേണ്ട. ഓരോ പടിയായി നമുക്ക് ചെയ്യാം.",
      },
      {
        id: `fb-${nanoid(4)}`,
        titleEn: `Begin just the first small part of: ${shortTask}`,
        titleMl: "ആദ്യത്തെ ചെറിയ പടി മാത്രം തുടങ്ങാം",
        icon: "sparkles",
        transitionWarningEn: "In 2 minutes, we will move to the next step.",
        transitionWarningMl: "2 മിനിറ്റിനുള്ളിൽ അടുത്ത പടിയിലേക്ക് പോകാം.",
      },
      {
        id: `fb-${nanoid(4)}`,
        titleEn: "Sip water and check comfort level",
        titleMl: "കുറച്ച് വെള്ളം കുടിച്ച് സുഖമാണോ എന്ന് നോക്കാം",
        icon: "water",
        transitionWarningEn: "Tap Calm Mode anytime if it feels overwhelming.",
        transitionWarningMl: "അസ്വസ്ഥത തോന്നിയാൽ 'ശാന്തമാകൂ' അമർത്താം.",
      },
      {
        id: `fb-${nanoid(4)}`,
        titleEn: "Finish calmly and take a short quiet break",
        titleMl: "ശാന്തമായി പൂർത്തിയാക്കി അല്പം വിശ്രമിക്കാം",
        icon: "check",
        transitionWarningEn: "You did it! Take a quiet moment next.",
        transitionWarningMl: "നന്നായി ചെയ്തു! ഇനി അല്പം വിശ്രമിക്കാം.",
      },
    ],
  };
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
    presets: publicProcedure.query(() => PRESET_ROUTINES),

    list: protectedProcedure.query(async ({ ctx }) => {
      const all = await db.listRoutines(ctx.user.id);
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

    create: protectedProcedure
      .input(
        z.object({
          nameEn: z.string().min(2).max(200),
          nameMl: z.string().min(1).max(200),
          context: contextEnum,
          steps: z.array(routineStepSchema).min(1).max(10),
          createdBy: z.string().max(64).default("caregiver"),
        })
      )
      .mutation(async ({ input, ctx }) => {
        const slug = `custom-${nanoid(8).toLowerCase()}`;
        return db.createRoutine(ctx.user.id, { ...input, slug });
      }),

    delete: protectedProcedure
      .input(z.object({ slug: z.string().min(1).max(96) }))
      .mutation(async ({ input, ctx }) => {
        const deleted = await db.deleteRoutineBySlug(ctx.user.id, input.slug);
        if (!deleted) {
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "Routine not found.",
          });
        }
        return { deleted: true };
      }),

    generateAI: protectedProcedure
      .input(
        z.object({
          prompt: z.string().min(3).max(500),
          context: contextEnum.default("home"),
        })
      )
      .mutation(async ({ input, ctx }) => {
        const clientIp = getClientIp(ctx.req);
        enforceRateLimit(clientIp, "generateAI", 20, 60_000);
        enforceRateLimit(`user-${ctx.user.id}`, "generateAIUser", 20, 60_000);

        const slug = `ai-${nanoid(8).toLowerCase()}`;

        if (isMedicalOrCrisisPrompt(input.prompt)) {
          const fallback = buildScenarioFallbackRoutine(input.prompt, input.context);
          const saved = await db.createRoutine(ctx.user.id, {
            slug,
            nameEn: fallback.nameEn,
            nameMl: fallback.nameMl,
            context: input.context as RoutineContext,
            steps: fallback.steps,
            createdBy: "offline-fallback",
          });
          return {
            routine: saved,
            source: "fallback" as const,
            isFallback: true,
            fallbackReason:
              "Medical or emergency topics cannot be generated by AI; showing a safe non-clinical support template.",
            disclaimer: fallback.disclaimer,
          };
        }

        try {
          const result = await invokeLLM({
            messages: [
              {
                role: "system",
                content:
                  "You are Thanal (തണൽ), a Malayalam-first cognitive assistive technology designer for neurodivergent children, youth, and adults in Kerala, India. Break any overwhelming everyday task (written in English, Malayalam, or Manglish) into 4 to 5 ultra-clear, sensory-safe, dignified micro-steps. Every step must have natural plain Malayalam (titleMl, transitionWarningMl) and plain English (titleEn, transitionWarningEn) with zero clinical jargon. Never diagnose, prescribe medication, give dosages, or provide medical/crisis instructions. Choose one icon from: bag, shoes, bus, ship, ticket, seat, headphones, water, heart, hospital, clock, book, sparkles, home, check, hand.",
              },
              {
                role: "user",
                content: `Task to break down (${input.context} context): ${input.prompt}`,
              },
            ],
            outputSchema: {
              name: "thanal_routine",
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
                          enum: [...STEP_ICONS],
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
          const rawJson = JSON.parse(text);
          const validated = aiRoutineOutputSchema.safeParse(rawJson);

          if (!validated.success) {
            throw new Error("AI output failed schema validation");
          }

          const serializedForSafety = JSON.stringify(validated.data);
          if (containsUnsafeClinicalContent(serializedForSafety)) {
            throw new Error("AI output rejected by clinical/crisis safety filter");
          }

          const steps: RoutineStep[] = validated.data.steps.map((s, idx) => ({
            id: `ai-${idx + 1}-${nanoid(4)}`,
            ...s,
          }));

          const saved = await db.createRoutine(ctx.user.id, {
            slug,
            nameEn: validated.data.nameEn,
            nameMl: validated.data.nameMl,
            context: input.context as RoutineContext,
            steps,
            createdBy: "ai-caregiver",
          });

          return {
            routine: saved,
            source: "ai" as const,
            isFallback: false,
            fallbackReason: null,
            disclaimer: null,
          };
        } catch (error) {
          console.warn(
            "[Thanal AI] Falling back to task-specific template:",
            error instanceof Error ? error.message : "AI unavailable"
          );
          const fallback = buildScenarioFallbackRoutine(input.prompt, input.context);
          const saved = await db.createRoutine(ctx.user.id, {
            slug,
            nameEn: fallback.nameEn,
            nameMl: fallback.nameMl,
            context: input.context as RoutineContext,
            steps: fallback.steps,
            createdBy: "offline-fallback",
          });
          return {
            routine: saved,
            source: "fallback" as const,
            isFallback: true,
            fallbackReason:
              "AI assistant is currently unavailable; using a task-specific Thanal fallback template.",
            disclaimer: fallback.disclaimer,
          };
        }
      }),
  }),

  care: router({
    listLogs: protectedProcedure.query(async ({ ctx }) => {
      return db.listTriggerLogs(ctx.user.id);
    }),

    addLog: protectedProcedure
      .input(
        z.object({
          triggerTag: z.string().min(1).max(160),
          calmerTag: z.string().min(1).max(160),
          effectiveness: z.union([z.literal(1), z.literal(2), z.literal(3)]),
          context: contextEnum.default("home"),
          loggedBy: z.string().min(1).max(64).default("Caregiver"),
          note: z.string().max(500).optional(),
          clientSyncId: z.string().min(4).max(64).optional(),
        })
      )
      .mutation(async ({ input, ctx }) => {
        return db.addTriggerLog(ctx.user.id, input);
      }),

    getPassport: protectedProcedure.query(async ({ ctx }) => {
      return db.getCarePassport(ctx.user.id);
    }),

    savePassport: protectedProcedure
      .input(
        z.object({
          displayName: z.string().min(1).max(120),
          preferredLanguage: z.enum(["ml", "en"]),
          communicationStyleEn: z.string().min(1).max(500),
          communicationStyleMl: z.string().min(1).max(500),
          emergencyContact: z.string().max(160).default(""),
        })
      )
      .mutation(async ({ input, ctx }) => {
        return db.saveCarePassport(ctx.user.id, input);
      }),
  }),

  voice: router({
    transcribeBase64: publicProcedure
      .input(
        z.object({
          audioBase64: z.string().min(10).max(10_000_000),
          mimeType: z.string().default("audio/webm"),
          language: z.enum(["ml", "en"]).default("en"),
        })
      )
      .mutation(async ({ input, ctx }) => {
        const clientIp = getClientIp(ctx.req);
        enforceRateLimit(clientIp, "voiceSTT", 30, 60_000);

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

        // 1. Primary STT: Sarvam AI saaras:v3 (strictly from ENV, no filesystem .env fallback)
        const sarvamKey = ENV.sarvamApiKey;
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
              signal: AbortSignal.timeout(15_000),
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
          } catch {
            console.warn("[Sarvam STT] Falling back to Whisper");
          }
        }

        // 2. Fallback STT: Manus Whisper (requires Forge config)
        if (!ENV.forgeApiUrl.trim() || !ENV.forgeApiKey.trim()) {
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message:
              "Voice transcription is not configured on this server. Set SARVAM_API_KEY or MANUS_API_URL/MANUS_API_KEY in the deployment environment.",
          });
        }

        const { key } = await storagePutPrivate(
          `voice/dictation-${nanoid(8)}.${ext}`,
          buffer,
          cleanMime
        );
        const signedUrl = await storageGetSignedUrl(key, 300);
        const res = await transcribeAudio({
          audioUrl: signedUrl,
          prompt:
            "Transcribe Kerala caregiver speech in Malayalam (മലയാളം), Manglish, or English about daily routines, BUDS school, Kochi Water Metro, bus trips, sensory overload, or PHC hospital visits.",
        });
        if ("error" in res) {
          throw new TRPCError({
            code: "BAD_GATEWAY",
            message: res.error,
          });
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
        const clientIp = getClientIp(ctx.req);
        enforceRateLimit(clientIp, "voiceCalmTTS", 45, 60_000);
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
        const clientIp = getClientIp(ctx.req);
        enforceRateLimit(clientIp, "botsConverse", 30, 60_000);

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
              "You are Aasha (ആശ), a warm, gentle, sensory-safe Calm Mode companion in Kerala. Speak in 1-2 short soothing sentences. Help with breathing, noise overload, or anxiety. Never diagnose or give medical advice.",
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
              "You are Kutti (കുട്ടി), a cheerful Malayalam & Manglish Voice AI buddy. Reply in 1-2 warm sentences turning the user's event (like school sports day or hospital visit) into 2-3 tiny calm steps. Never give medical advice.",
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

        if (isMedicalOrCrisisPrompt(input.message)) {
          replyText =
            input.lang === "ml"
              ? "ഇത് അടിയന്തര അല്ലെങ്കിൽ ചികിത്സാ സഹായം ആവശ്യമുള്ള കാര്യമാകാം. ദയവായി ഉടൻ 112 / 108 അല്ലെങ്കിൽ ഡോക്ടറെ ബന്ധപ്പെടുക."
              : "For urgent medical or safety concerns, please call 112 / 108 or contact a doctor right away. Thanal is only for everyday calm routines.";
        } else {
          // 1. Primary: OpenRouter Free Models (openrouter/free)
          const openRouterKey = ENV.openRouterApiKey;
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
                if (content && !containsUnsafeClinicalContent(content)) {
                  replyText = content;
                  provider = "OpenRouter Free";
                }
              }
            } catch {
              console.warn("[OpenRouter Bots] Falling back to Manus AI");
            }
          }

          // 2. Fallback: Manus AI Agent (invokeLLM)
          if (!replyText && ENV.forgeApiKey && ENV.forgeApiUrl) {
            try {
              const llmRes = await invokeLLM({
                messages: [
                  { role: "system", content: `${profile.persona} ${langInstruction}` },
                  { role: "user", content: input.message },
                ],
                maxTokens: 180,
              });
              const raw = llmRes.choices?.[0]?.message?.content;
              if (typeof raw === "string" && raw.trim() && !containsUnsafeClinicalContent(raw)) {
                replyText = raw.trim();
                provider = "Manus AI Agent";
              }
            } catch {
              console.warn("[Manus AI Bots] Falling back to deterministic calm message");
            }
          }

          // 3. Deterministic calm fallback
          if (!replyText) {
            replyText =
              input.lang === "ml"
                ? "ഞാൻ കൂടെയുണ്ട്. നമുക്ക് പതുക്കെ ശ്വസിക്കാം, ഒരു സമയം ഒരു പടി മാത്രം."
                : "I am right here with you. Let us take one slow breath and move one calm step at a time.";
          }
        }

        const emotion = detectBotEmotion(input.message, replyText, resolvedBotId);
        let audioBase64: string | null = null;
        let audioMimeType: string | null = null;
        let voiceProvider: "ElevenLabs Live" | "Sarvam Bulbul TTS" | "Device Voice" =
          "Device Voice";
        const elevenKey = ENV.elevenLabsApiKey;
        if (input.speak && elevenKey) {
          try {
            const ttsRes = await fetch(
              `https://api.elevenlabs.io/v1/text-to-speech/${profile.elevenVoiceId}`,
              {
                method: "POST",
                signal: AbortSignal.timeout(10_000),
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
          } catch {
            console.warn("[ElevenLabs TTS] Falling back to Sarvam TTS");
          }
        }

        const sarvamTtsKey = ENV.sarvamApiKey;
        if (input.speak && !audioBase64 && sarvamTtsKey) {
          try {
            const ttsRes = await fetch("https://api.sarvam.ai/text-to-speech", {
              method: "POST",
              signal: AbortSignal.timeout(10_000),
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
            });
            if (ttsRes.ok) {
              const ttsJson = (await ttsRes.json()) as { audios?: string[] };
              if (ttsJson.audios?.[0]) {
                audioBase64 = ttsJson.audios[0];
                audioMimeType = "audio/wav";
                voiceProvider = "Sarvam Bulbul TTS";
              }
            }
          } catch {
            console.warn("[Sarvam TTS Fallback] Falling back to browser dynamic voice");
          }
        }

        return {
          botId: resolvedBotId,
          replyText,
          provider,
          isFallback: provider === "offline-fallback",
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
    list: protectedProcedure.query(async ({ ctx }) => {
      const cards = await db.listArchivedCards(ctx.user.id);
      return Promise.all(
        cards.map(async card => {
          const signedUrl = await storageGetSignedUrl(card.storageKey, 300).catch(() => null);
          return {
            ...card,
            signedUrl,
            expiresInSeconds: signedUrl ? 300 : null,
          };
        })
      );
    }),

    saveCard: protectedProcedure
      .input(
        z.object({
          titleEn: z.string().min(1).max(200),
          titleMl: z.string().min(1).max(200),
          routineSlug: z.string().min(1).max(96),
          steps: z.array(routineStepSchema).min(1).max(12),
          displayName: z.string().min(1).max(120).default("Thanal User"),
          communicationStyleEn: z.string().max(600).default(""),
          communicationStyleMl: z.string().max(600).default(""),
          emergencyContact: z.string().max(160).optional(),
          includeEmergencyContact: z.boolean().default(false),
        })
      )
      .mutation(async ({ input, ctx }) => {
        const html = buildPrintableCardHtml({
          titleEn: input.titleEn,
          titleMl: input.titleMl,
          steps: input.steps,
          displayName: input.displayName,
          communicationStyleEn: input.communicationStyleEn,
          communicationStyleMl: input.communicationStyleMl,
          emergencyContact: input.emergencyContact,
          includeEmergencyContact: input.includeEmergencyContact,
        });
        const safeSlug = input.routineSlug.replace(/[^a-zA-Z0-9_-]/g, "-").slice(0, 64) || "card";
        const filename = `cards/user-${ctx.user.id}/${safeSlug}-${nanoid(8)}.html`;
        const { key } = await storagePutPrivate(
          filename,
          Buffer.from(html, "utf-8"),
          "text/html; charset=utf-8"
        );
        const saved = await db.saveArchivedCard(ctx.user.id, {
          titleEn: input.titleEn,
          titleMl: input.titleMl,
          routineSlug: input.routineSlug,
          cardType: "routine-a4",
          storageKey: key,
          includeEmergencyContact: input.includeEmergencyContact,
        });
        const signedUrl = await storageGetSignedUrl(key, 300);
        return {
          ...saved,
          signedUrl,
          expiresInSeconds: 300,
        };
      }),

    getSignedUrl: protectedProcedure
      .input(z.object({ id: z.number().int().positive() }))
      .query(async ({ input, ctx }) => {
        const card = await db.getArchivedCardById(ctx.user.id, input.id);
        if (!card) {
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "Archived card not found.",
          });
        }
        const signedUrl = await storageGetSignedUrl(card.storageKey, 300);
        return {
          id: card.id,
          signedUrl,
          expiresInSeconds: 300,
        };
      }),

    delete: protectedProcedure
      .input(z.object({ id: z.number().int().positive() }))
      .mutation(async ({ input, ctx }) => {
        const deleted = await db.deleteArchivedCard(ctx.user.id, input.id);
        if (!deleted) {
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "Archived card not found.",
          });
        }
        return { deleted: true };
      }),
  }),

  centres: router({
    list: publicProcedure.query(() => KERALA_SUPPORT_CENTRES),
  }),

  passportShare: router({
    create: protectedProcedure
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
          accessPin: z
            .string()
            .max(16)
            .optional()
            .refine(
              val => !val || val.trim().length === 0 || val.trim().length >= 4,
              "PIN must be at least 4 characters"
            ),
          expiryHours: z.enum(["24", "168", "720"]).default("168"),
        })
      )
      .mutation(async ({ input, ctx }) => {
        const clientIp = getClientIp(ctx.req);
        enforceRateLimit(clientIp, "passportShareCreate", 15, 10 * 60_000);
        enforceRateLimit(`user-${ctx.user.id}`, "passportShareCreateUser", 15, 10 * 60_000);

        const token = crypto.randomBytes(24).toString("base64url");
        const expiresAt = new Date(Date.now() + Number(input.expiryHours) * 60 * 60 * 1000);
        return db.createSharedPassport(ctx.user.id, {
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
          clientIp,
        });
      }),

    list: protectedProcedure.query(async ({ ctx }) => {
      return db.listSharedPassports(ctx.user.id);
    }),

    revoke: protectedProcedure
      .input(z.object({ token: z.string().min(8).max(64) }))
      .mutation(async ({ input, ctx }) => {
        const clientIp = getClientIp(ctx.req);
        const revoked = await db.revokeSharedPassport(ctx.user.id, input.token, clientIp);
        if (!revoked) {
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "Shared passport not found.",
          });
        }
        return { revoked: true };
      }),

    view: publicProcedure
      .input(
        z.object({
          token: z.string().min(8).max(64),
          pin: z.string().max(16).optional(),
        })
      )
      .query(async ({ input, ctx }) => {
        const clientIp = getClientIp(ctx.req);
        const tokenFingerprint = db.hashIdentifier(input.token);
        const ipHash = db.hashIdentifier(clientIp);

        try {
          enforceRateLimit(clientIp, "passportShareViewIp", 25, 5 * 60_000);
          if (input.pin && input.pin.trim().length > 0) {
            enforceRateLimit(tokenFingerprint, "passportSharePinAttempt", 8, 5 * 60_000);
          }
        } catch (err) {
          await db.recordPassportAuditEvent({
            ownerId: null,
            shareId: null,
            tokenFingerprint,
            eventType: "rate_limited",
            ipHash,
            success: false,
            reason: "rate_limit_exceeded",
          });
          throw err;
        }

        const result = await db.viewSharedPassport(input.token, input.pin, clientIp);
        if (result.status === "locked") {
          throw new TRPCError({
            code: "TOO_MANY_REQUESTS",
            message: result.message,
          });
        }
        return result;
      }),
  }),
});

export type AppRouter = typeof appRouter;
