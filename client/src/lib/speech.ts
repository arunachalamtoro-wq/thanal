import {
  CarePassportData,
  DEFAULT_PASSPORT,
  INITIAL_TRIGGER_LOGS,
  Language,
  PRESET_ROUTINES,
  RoutineItem,
  TriggerLogItem,
} from "@shared/sahachariData";

export function speakText(text: string, lang: Language): void {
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
      voices.find(v => v.lang.toLowerCase().startsWith(lang === "ml" ? "ml" : "en-in")) ||
      voices.find(v => v.lang.toLowerCase().startsWith(lang === "ml" ? "ml" : "en"));
    if (match) {
      utterance.voice = match;
    }
    window.speechSynthesis.speak(utterance);
  } catch {
    // Gracefully ignore speech synthesis errors on restricted devices
  }
}

export function stopSpeaking(): void {
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
}

const KEYS = {
  routines: "sahachari_routines_v1",
  logs: "sahachari_logs_v1",
  passport: "sahachari_passport_v1",
  lang: "sahachari_lang_v1",
};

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
    return { ...DEFAULT_PASSPORT, ...(JSON.parse(raw) as Partial<CarePassportData>) };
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
