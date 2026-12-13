import fs from "fs";

export type BotId = "aasha" | "neela" | "kutti" | "thanal";
export type NarratorGender = "woman" | "man";

export interface BotEmotionConfig {
  tone: "comforting" | "cheerful" | "encouraging" | "protective" | "calm";
  label: string;
  stability: number;
  similarity_boost: number;
  style: number;
  speed: number;
  use_speaker_boost: boolean;
}

export const CALM_NARRATOR_VOICES: Record<
  NarratorGender,
  { voiceId: string; name: string; sarvamSpeaker: string }
> = {
  woman: {
    voiceId: process.env.ELEVENLABS_CALM_WOMAN || "pFZP5JQG7iQjIQuC4Bku", // Lily - Velvety, Warm & Calm
    name: "Lily · Calm Woman (ElevenLabs)",
    sarvamSpeaker: "anushka",
  },
  man: {
    voiceId: process.env.ELEVENLABS_CALM_MAN || "nPczCjzI2devNBz1zQrb", // Brian - Deep, Resonant & Comforting
    name: "Brian · Calm Man (ElevenLabs)",
    sarvamSpeaker: "abhilash",
  },
};

export function getElevenLabsApiKey(): string | undefined {
  let key = process.env.ELEVENLABS_API_KEY;
  if (!key) {
    try {
      const envText = fs.readFileSync(process.cwd() + "/.env", "utf8");
      const m = envText.match(/^ELEVENLABS_API_KEY=(.+)$/m);
      if (m?.[1]) {
        key = m[1].trim();
        process.env.ELEVENLABS_API_KEY = key;
      }
    } catch {
      // ignore if .env missing
    }
  }
  return key;
}

/**
 * Analyzes the user message + bot reply + bot persona to pick expressive
 * ElevenLabs voice_settings so each cloned bot conveys genuine emotion.
 */
export function detectBotEmotion(
  userMessage: string,
  replyText: string,
  botId: BotId
): BotEmotionConfig {
  const combined = `${userMessage} ${replyText}`.toLowerCase();

  // 1. High-empathy comforting tone for distress, noise overload, anxiety, fear, sadness
  if (
    /loud|noise|panic|scared|anxious|cry|hurt|overwhelm|stress|tired|sad|afraid|help|breathe|breath|ശബ്ദം|പേടി|ഭയം|സങ്കടം|വയ്യ|ശ്വാസം|ശാന്ത/.test(
      combined
    )
  ) {
    return {
      tone: "comforting",
      label: "Warm & Soothing",
      stability: 0.38,
      similarity_boost: 0.86,
      style: 0.62,
      speed: 0.91,
      use_speaker_boost: true,
    };
  }

  // 2. Joyful / celebratory / upbeat tone for sports day, fun prep, gratitude, success
  if (
    /happy|great|awesome|well done|congrats|thank|fun|sports|celebrate|yay|good job|നന്നായി|സന്തോഷം|നന്ദി|സ്പോർട്സ്/.test(
      combined
    )
  ) {
    return {
      tone: "cheerful",
      label: "Cheerful & Encouraging",
      stability: 0.32,
      similarity_boost: 0.87,
      style: 0.72,
      speed: 1.0,
      use_speaker_boost: true,
    };
  }

  // 3. Persona-native emotional defaults (expressive, never flat)
  if (botId === "aasha") {
    return {
      tone: "comforting",
      label: "Gentle & Calming",
      stability: 0.4,
      similarity_boost: 0.86,
      style: 0.6,
      speed: 0.92,
      use_speaker_boost: true,
    };
  }

  if (botId === "kutti") {
    return {
      tone: "cheerful",
      label: "Warm & Expressive",
      stability: 0.34,
      similarity_boost: 0.87,
      style: 0.68,
      speed: 0.99,
      use_speaker_boost: true,
    };
  }

  if (botId === "neela") {
    return {
      tone: "encouraging",
      label: "Clear & Uplifting",
      stability: 0.4,
      similarity_boost: 0.86,
      style: 0.58,
      speed: 0.96,
      use_speaker_boost: true,
    };
  }

  // Thanal Care Guardian
  return {
    tone: "protective",
    label: "Steady & Reassuring",
    stability: 0.44,
    similarity_boost: 0.86,
    style: 0.56,
    speed: 0.94,
    use_speaker_boost: true,
  };
}

// In-memory LRU cache for calm narrator clips (Transition Guide, Calm Mode, Care Passport, etc.)
const calmTtsCache = new Map<
  string,
  { audioBase64: string; audioMimeType: string; voiceName: string }
>();
const MAX_CACHE_ENTRIES = 80;

export async function synthesizeCalmNarrator(params: {
  text: string;
  lang: "ml" | "en";
  voice: NarratorGender;
}): Promise<{
  audioBase64: string | null;
  audioMimeType: string | null;
  voiceName: string;
  voiceProvider: "ElevenLabs Calm Narrator" | "Sarvam Bulbul TTS" | "Device Voice";
}> {
  const cleanText = params.text.trim().slice(0, 420);
  const spec = CALM_NARRATOR_VOICES[params.voice] ?? CALM_NARRATOR_VOICES.woman;
  const cacheKey = `${params.voice}:${params.lang}:${cleanText}`;

  const cached = calmTtsCache.get(cacheKey);
  if (cached) {
    return {
      ...cached,
      voiceProvider: "ElevenLabs Calm Narrator",
    };
  }

  const elevenKey = getElevenLabsApiKey();
  if (elevenKey && cleanText.length > 0) {
    try {
      const ttsRes = await fetch(
        `https://api.elevenlabs.io/v1/text-to-speech/${spec.voiceId}`,
        {
          method: "POST",
          signal: AbortSignal.timeout(12_000),
          headers: {
            "xi-api-key": elevenKey,
            "Content-Type": "application/json",
            Accept: "audio/mpeg",
          },
          body: JSON.stringify({
            text: cleanText,
            model_id: "eleven_multilingual_v2",
            voice_settings: {
              stability: 0.46,
              similarity_boost: 0.84,
              style: 0.48,
              speed: 0.92,
              use_speaker_boost: true,
            },
          }),
        }
      );

      if (ttsRes.ok) {
        const buf = Buffer.from(await ttsRes.arrayBuffer());
        const result = {
          audioBase64: buf.toString("base64"),
          audioMimeType: "audio/mpeg",
          voiceName: spec.name,
        };
        if (calmTtsCache.size >= MAX_CACHE_ENTRIES) {
          const firstKey = calmTtsCache.keys().next().value;
          if (firstKey) calmTtsCache.delete(firstKey);
        }
        calmTtsCache.set(cacheKey, result);
        return { ...result, voiceProvider: "ElevenLabs Calm Narrator" };
      }
    } catch (err) {
      console.warn("[Calm Narrator ElevenLabs] Falling back:", err);
    }
  }

  // Secondary fallback: Sarvam Bulbul TTS
  const sarvamKey = process.env.SARVAM_API_KEY;
  if (sarvamKey && cleanText.length > 0) {
    try {
      const res = await fetch("https://api.sarvam.ai/text-to-speech", {
        method: "POST",
        signal: AbortSignal.timeout(10_000),
        headers: {
          "Content-Type": "application/json",
          "api-subscription-key": sarvamKey,
        },
        body: JSON.stringify({
          inputs: [cleanText.slice(0, 350)],
          target_language_code: params.lang === "ml" ? "ml-IN" : "en-IN",
          speaker: spec.sarvamSpeaker,
          model: "bulbul:v2",
        }),
      });
      if (res.ok) {
        const json = (await res.json()) as { audios?: string[] };
        if (json.audios?.[0]) {
          return {
            audioBase64: json.audios[0],
            audioMimeType: "audio/wav",
            voiceName: spec.name,
            voiceProvider: "Sarvam Bulbul TTS",
          };
        }
      }
    } catch {
      // fallback to browser voice
    }
  }

  return {
    audioBase64: null,
    audioMimeType: null,
    voiceName: spec.name,
    voiceProvider: "Device Voice",
  };
}
