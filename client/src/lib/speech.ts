import {
  CarePassportData,
  DEFAULT_PASSPORT,
  INITIAL_TRIGGER_LOGS,
  Language,
  PRESET_ROUTINES,
  RoutineItem,
  TriggerLogItem,
} from "@shared/sahachariData";

export type NarratorVoice = "woman" | "man";

const KEYS = {
  routines: "sahachari_routines_v1",
  logs: "sahachari_logs_v1",
  passport: "sahachari_passport_v1",
  lang: "sahachari_lang_v1",
  narratorVoice: "thanal_calm_narrator_voice_v1",
};

let activeAudio: HTMLAudioElement | null = null;
let activeRequestId = 0;
const clientAudioCache = new Map<string, string>();

export function loadNarratorVoice(): NarratorVoice {
  try {
    const raw = localStorage.getItem(KEYS.narratorVoice);
    return raw === "man" ? "man" : "woman";
  } catch {
    return "woman";
  }
}

export function saveNarratorVoice(voice: NarratorVoice): void {
  try {
    localStorage.setItem(KEYS.narratorVoice, voice);
  } catch {
    // ignore storage errors
  }
}

function speakWithBrowserFallback(text: string, lang: Language): void {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    const targetLang = lang === "ml" ? "ml-IN" : "en-IN";
    utterance.lang = targetLang;
    utterance.rate = 0.88;
    utterance.pitch = 1.0;

    const voices = window.speechSynthesis.getVoices();
    const match =
      voices.find(v =>
        v.lang.toLowerCase().startsWith(lang === "ml" ? "ml" : "en-in")
      ) ||
      voices.find(v =>
        v.lang.toLowerCase().startsWith(lang === "ml" ? "ml" : "en")
      );
    if (match) {
      utterance.voice = match;
    }
    window.speechSynthesis.speak(utterance);
  } catch {
    // Gracefully ignore speech synthesis errors on restricted devices
  }
}

export function stopSpeaking(): void {
  activeRequestId++;
  if (activeAudio) {
    try {
      activeAudio.pause();
      activeAudio.currentTime = 0;
    } catch {
      // ignore
    }
    activeAudio = null;
  }
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
}

/**
 * Speaks text across all non-bot regions (Transition Guide, Calm Mode,
 * Care Passport, Social Stories, AAC cards) using ElevenLabs Calm Woman
 * or Calm Man narrator voice, with instant caching and offline fallback.
 */
export function speakText(
  text: string,
  lang: Language,
  overrideVoice?: NarratorVoice
): void {
  if (typeof window === "undefined") return;
  const cleanText = text.trim();
  if (!cleanText) return;

  stopSpeaking();
  const reqId = activeRequestId;
  const voice = overrideVoice ?? loadNarratorVoice();
  const cacheKey = `${voice}:${lang}:${cleanText}`;

  const playDataUrl = (dataUrl: string) => {
    if (reqId !== activeRequestId) return;
    const audio = new Audio(dataUrl);
    activeAudio = audio;
    audio.onended = () => {
      if (activeAudio === audio) activeAudio = null;
    };
    audio.onerror = () => {
      if (activeAudio === audio) activeAudio = null;
      speakWithBrowserFallback(cleanText, lang);
    };
    audio.play().catch(() => {
      if (activeAudio === audio) activeAudio = null;
      speakWithBrowserFallback(cleanText, lang);
    });
  };

  // 1. Instant replay from client audio cache
  const cached = clientAudioCache.get(cacheKey);
  if (cached) {
    playDataUrl(cached);
    return;
  }

  // 2. Offline check -> immediate local browser fallback
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    speakWithBrowserFallback(cleanText, lang);
    return;
  }

  // 3. Live ElevenLabs Calm Woman / Calm Man Narrator via /api/voice/calm-tts
  fetch("/api/voice/calm-tts", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text: cleanText, lang, voice }),
  })
    .then(res => (res.ok ? res.json() : null))
    .then(
      (
        data: {
          audioBase64?: string | null;
          audioMimeType?: string | null;
        } | null
      ) => {
        if (reqId !== activeRequestId) return;
        if (data?.audioBase64) {
          const mime = data.audioMimeType || "audio/mpeg";
          const dataUrl = `data:${mime};base64,${data.audioBase64}`;
          if (clientAudioCache.size >= 40) {
            const firstKey = clientAudioCache.keys().next().value;
            if (firstKey) clientAudioCache.delete(firstKey);
          }
          clientAudioCache.set(cacheKey, dataUrl);
          playDataUrl(dataUrl);
        } else {
          speakWithBrowserFallback(cleanText, lang);
        }
      }
    )
    .catch(() => {
      if (reqId === activeRequestId) {
        speakWithBrowserFallback(cleanText, lang);
      }
    });
}

export function loadLocalRoutines(): RoutineItem[] {
  try {
    const raw = localStorage.getItem(KEYS.routines);
    if (!raw) return PRESET_ROUTINES;
    const parsed = JSON.parse(raw) as RoutineItem[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : PRESET_ROUTINES;
  } catch {
    return PRESET_ROUTINES;
  }
}

export function saveLocalRoutines(items: RoutineItem[]): void {
  try {
    localStorage.setItem(KEYS.routines, JSON.stringify(items));
  } catch {
    // ignore quota errors
  }
}

export function loadLocalLogs(): TriggerLogItem[] {
  try {
    const raw = localStorage.getItem(KEYS.logs);
    if (!raw) return INITIAL_TRIGGER_LOGS;
    const parsed = JSON.parse(raw) as TriggerLogItem[];
    return Array.isArray(parsed) ? parsed : INITIAL_TRIGGER_LOGS;
  } catch {
    return INITIAL_TRIGGER_LOGS;
  }
}

export function saveLocalLogs(items: TriggerLogItem[]): void {
  try {
    localStorage.setItem(KEYS.logs, JSON.stringify(items));
  } catch {
    // ignore quota errors
  }
}

export function loadLocalPassport(): CarePassportData {
  try {
    const raw = localStorage.getItem(KEYS.passport);
    if (!raw) return DEFAULT_PASSPORT;
    return {
      ...DEFAULT_PASSPORT,
      ...(JSON.parse(raw) as Partial<CarePassportData>),
    };
  } catch {
    return DEFAULT_PASSPORT;
  }
}

export function saveLocalPassport(passport: CarePassportData): void {
  try {
    localStorage.setItem(KEYS.passport, JSON.stringify(passport));
  } catch {
    // ignore quota errors
  }
}

export function loadPreferredLang(): Language {
  try {
    const raw = localStorage.getItem(KEYS.lang);
    return raw === "en" ? "en" : "ml";
  } catch {
    return "ml";
  }
}

export function savePreferredLang(lang: Language): void {
  try {
    localStorage.setItem(KEYS.lang, lang);
  } catch {
    // ignore
  }
}
