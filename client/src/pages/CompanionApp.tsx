import { CalmModeOverlay } from "@/components/CalmModeOverlay";
import { KeralaSupportMap } from "@/components/KeralaSupportMap";
import { StepIcon } from "@/components/StepIcon";
import { VoiceDictationButton } from "@/components/VoiceDictationButton";
import {
  loadLocalLogs,
  loadLocalPassport,
  loadLocalRoutines,
  loadPreferredLang,
  saveLocalLogs,
  saveLocalPassport,
  saveLocalRoutines,
  savePreferredLang,
  speakText,
} from "@/lib/speech";
import { trpc } from "@/lib/trpc";
import {
  CALMER_OPTIONS,
  CarePassportData,
  Language,
  RoutineContext,
  RoutineItem,
  TRIGGER_OPTIONS,
  TriggerLogItem,
} from "@shared/sahachariData";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  CloudUpload,
  Copy,
  ExternalLink,
  HeartHandshake,
  Home as HomeIcon,
  Languages,
  Loader2,
  MapPin,
  MessageCircle,
  Printer,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Volume2,
  Wifi,
  WifiOff,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Link } from "wouter";

type AppTab = "guide" | "builder" | "care" | "map";

export default function CompanionApp() {
  const [lang, setLang] = useState<Language>(() => loadPreferredLang());
  const [tab, setTab] = useState<AppTab>("guide");
  const [calmOpen, setCalmOpen] = useState(false);
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== "undefined" ? navigator.onLine : true
  );

  // Local-first state synced with MySQL backend
  const [routines, setRoutines] = useState<RoutineItem[]>(() => loadLocalRoutines());
  const [selectedSlug, setSelectedSlug] = useState<string>(() => {
    if (typeof window !== "undefined") {
      const q = new URLSearchParams(window.location.search).get("routine");
      if (q) return q;
    }
    return "kochi-water-metro";
  });
  const [stepIdx, setStepIdx] = useState(0);
  const [completed, setCompleted] = useState(false);

  // AI Routine Builder state
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiContext, setAiContext] = useState<RoutineContext>("transit");

  // Care Circle state
  const [logs, setLogs] = useState<TriggerLogItem[]>(() => loadLocalLogs());
  const [passport, setPassport] = useState<CarePassportData>(() => loadLocalPassport());
  const [triggerChoice, setTriggerChoice] = useState(TRIGGER_OPTIONS[0].en);
  const [calmerChoice, setCalmerChoice] = useState(CALMER_OPTIONS[0].en);
  const [logContext, setLogContext] = useState<RoutineContext>("school");
  const [loggedBy, setLoggedBy] = useState("Mother");
  const [logNote, setLogNote] = useState("");
  const [effectiveness, setEffectiveness] = useState<1 | 2 | 3>(3);

  // Server queries
  const utils = trpc.useUtils();
  const routinesQuery = trpc.routines.list.useQuery(undefined, { retry: 1 });
  const logsQuery = trpc.care.listLogs.useQuery(undefined, { retry: 1 });
  const passportQuery = trpc.care.getPassport.useQuery(undefined, { retry: 1 });
  const archiveQuery = trpc.archive.list.useQuery(undefined, { retry: 1 });

  useEffect(() => {
    if (routinesQuery.data && routinesQuery.data.length > 0) {
      setRoutines(routinesQuery.data);
      saveLocalRoutines(routinesQuery.data);
    }
  }, [routinesQuery.data]);

  useEffect(() => {
    if (logsQuery.data) {
      setLogs(logsQuery.data);
      saveLocalLogs(logsQuery.data);
    }
  }, [logsQuery.data]);

  useEffect(() => {
    if (passportQuery.data) {
      setPassport(passportQuery.data);
      saveLocalPassport(passportQuery.data);
    }
  }, [passportQuery.data]);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  const toggleLang = () => {
    const next: Language = lang === "ml" ? "en" : "ml";
    setLang(next);
    savePreferredLang(next);
  };

  const activeRoutine = useMemo(
    () => routines.find(r => r.slug === selectedSlug) ?? routines[0],
    [routines, selectedSlug]
  );

  const currentStep = activeRoutine?.steps[stepIdx];

  const generateMutation = trpc.routines.generateAI.useMutation({
    onSuccess: data => {
      const updated = [data.routine, ...routines.filter(r => r.slug !== data.routine.slug)];
      setRoutines(updated);
      saveLocalRoutines(updated);
      setSelectedSlug(data.routine.slug);
      setStepIdx(0);
      setCompleted(false);
      setAiPrompt("");
      setTab("guide");
      utils.routines.list.invalidate();
      toast.success(
        lang === "ml"
          ? "പുതിയ മലയാളം + English സ്റ്റെപ്പുകൾ തയ്യാറായി!"
          : "Bilingual sensory-safe routine created!"
      );
    },
    onError: () => {
      toast.error(
        lang === "ml"
          ? "ഇപ്പോൾ ഓഫ്‌ലൈൻ ആണ്. പ്രീ-ലോഡ് ചെയ്ത റൂട്ടീനുകൾ ഉപയോഗിക്കാം."
          : "Offline right now — preset routines remain ready to use."
      );
    },
  });

  const addLogMutation = trpc.care.addLog.useMutation({
    onSuccess: item => {
      const next = [item, ...logs];
      setLogs(next);
      saveLocalLogs(next);
      setLogNote("");
      utils.care.listLogs.invalidate();
      toast.success(
        lang === "ml" ? "വിവരങ്ങൾ കെയർ പാസ്‌പോർട്ടിൽ ചേർത്തു!" : "Logged to Living Care Passport!"
      );
    },
    onError: () => {
      // Offline-first fallback save
      const offlineItem: TriggerLogItem = {
        triggerTag: triggerChoice,
        calmerTag: calmerChoice,
        effectiveness,
        context: logContext,
        loggedBy,
        note: logNote,
        createdAt: new Date().toISOString(),
      };
      const next = [offlineItem, ...logs];
      setLogs(next);
      saveLocalLogs(next);
      setLogNote("");
      toast.success("Saved locally (offline mode)");
    },
  });

  const savePassportMutation = trpc.care.savePassport.useMutation({
    onSuccess: data => {
      setPassport(data);
      saveLocalPassport(data);
      toast.success(lang === "ml" ? "കെയർ പാസ്‌പോർട്ട് സേവ് ചെയ്തു" : "Care Passport saved");
    },
    onError: () => {
      saveLocalPassport(passport);
      toast.success("Care Passport saved locally (offline mode)");
    },
  });

  const saveArchiveMutation = trpc.archive.saveCard.useMutation({
    onSuccess: () => {
      utils.archive.list.invalidate();
      toast.success(
        lang === "ml"
          ? "A4 കാർഡ് ക്ലൗഡ് ആർക്കൈവിൽ സേവ് ചെയ്തു!"
          : "Shareable A4 Card saved to Cloud Archive!"
      );
    },
    onError: () => {
      toast.error("Cloud archive requires internet. Direct A4 printing works offline.");
    },
  });

  // Top triggers & calmers compiled automatically for Living Care Passport
  const topCalmers = useMemo(() => {
    const counts = new Map<string, number>();
    logs.forEach(l => {
      counts.set(l.calmerTag, (counts.get(l.calmerTag) ?? 0) + l.effectiveness);
    });
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([tag]) => tag);
  }, [logs]);

  const topTriggers = useMemo(() => {
    const counts = new Map<string, number>();
    logs.forEach(l => {
      counts.set(l.triggerTag, (counts.get(l.triggerTag) ?? 0) + 1);
    });
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([tag]) => tag);
  }, [logs]);

  const handoffMessage = useMemo(() => {
    const latest = logs[0];
    if (lang === "ml") {
      return `സഹചാരി കെയർ ഹാൻഡ്ഓഫ് (${passport.displayName})\n• ആശയവിനിമയം: ${passport.communicationStyleMl}\n• ശ്രദ്ധിക്കേണ്ടവ: ${topTriggers.join(", ") || "പെട്ടെന്നുള്ള ശബ്ദം"}\n• ശാന്തമാക്കാൻ സഹായിക്കുന്നത്: ${topCalmers.join(", ") || "2 മിനിറ്റ് സൂചന, വെള്ളം"}${latest ? `\n• അവസാന കുറിപ്പ് (${latest.loggedBy}): ${latest.note || latest.calmerTag}` : ""}\n• ബന്ധപ്പെടാൻ: ${passport.emergencyContact}`;
    }
    return `Sahachari Care Handoff (${passport.displayName})\n• Communication: ${passport.communicationStyleEn}\n• Key Triggers: ${topTriggers.join(", ") || "Sudden loud noise"}\n• What Calms Best: ${topCalmers.join(", ") || "2-minute warning, water"}${latest ? `\n• Latest Note (${latest.loggedBy}): ${latest.note || latest.calmerTag}` : ""}\n• Contact: ${passport.emergencyContact}`;
  }, [lang, passport, topTriggers, topCalmers, logs]);

  const handleNextStep = () => {
    if (!activeRoutine) return;
    if (stepIdx + 1 < activeRoutine.steps.length) {
      const nextIdx = stepIdx + 1;
      setStepIdx(nextIdx);
      const nextStep = activeRoutine.steps[nextIdx];
      speakText(lang === "ml" ? nextStep.titleMl : nextStep.titleEn, lang);
    } else {
      setCompleted(true);
      speakText(
        lang === "ml" ? "വളരെ നന്നായി ചെയ്തു! എല്ലാ പടികളും പൂർത്തിയായി." : "Well done! All steps complete.",
        lang
      );
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#182623] flex flex-col">
      {/* Top Companion Bar */}
      <header className="sticky top-0 z-30 bg-[#FAF7F2]/95 backdrop-blur border-b border-[#DDD5C7]">
        <div className="max-w-5xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link href="/" className="flex items-center gap-2.5 group">
              <img
                src="/manus-storage/public/async-images/6Ny520KeSiVkedDVIaEWCq/image-2.webp"
                alt="Sahachari"
                className="w-9 h-9 rounded-xl object-cover border border-[#1B5E53]/20"
              />
              <div>
                <div className="font-display font-bold text-lg leading-none text-[#143D36]">
                  Sahachari · സഹചാരി
                </div>
                <div className="text-[11px] text-[#4C5F5A] flex items-center gap-1 mt-0.5">
                  {isOnline ? (
                    <>
                      <Wifi className="w-3 h-3 text-[#1B5E53]" />
                      <span>{lang === "ml" ? "ഓൺലൈൻ + ഓഫ്‌ലൈൻ തയ്യാർ" : "Synced · Offline Ready"}</span>
                    </>
                  ) : (
                    <>
                      <WifiOff className="w-3 h-3 text-[#C75B39]" />
                      <span>{lang === "ml" ? "ഓഫ്‌ലൈൻ മോഡ്" : "Offline Mode Active"}</span>
                    </>
                  )}
                </div>
              </div>
            </Link>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleLang}
              className="min-h-11 px-3.5 rounded-xl bg-white border border-[#DDD5C7] text-sm font-semibold text-[#143D36] flex items-center gap-1.5 hover:bg-[#E6F0EC]"
            >
              <Languages className="w-4 h-4 text-[#1B5E53]" />
              <span>{lang === "ml" ? "English" : "മലയാളം"}</span>
            </button>

            <button
              type="button"
              onClick={() => setCalmOpen(true)}
              className="min-h-11 px-4 rounded-xl bg-[#C75B39] text-white font-bold text-sm flex items-center gap-2 hover:bg-[#A94A2C] shadow-xs"
            >
              <ShieldAlert className="w-4 h-4" />
              <span>{lang === "ml" ? "ശാന്തമാകൂ" : "Calm Mode"}</span>
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <nav className="max-w-5xl mx-auto px-4 pb-2.5 flex gap-2 overflow-x-auto">
          {[
            { id: "guide" as const, icon: HomeIcon, ml: "അടുത്ത പടി", en: "Transition Guide" },
            { id: "builder" as const, icon: Sparkles, ml: "AI റൂട്ടീൻ", en: "AI Builder + Voice" },
            { id: "care" as const, icon: HeartHandshake, ml: "കെയർ ഹാൻഡ്ഓഫ്", en: "Care Circle" },
            { id: "map" as const, icon: MapPin, ml: "പ്രിന്റ് & മാപ്പ്", en: "Print & Kerala Map" },
          ].map(item => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`min-h-11 px-4 rounded-xl text-sm font-semibold flex items-center gap-2 shrink-0 transition-colors ${
                  active
                    ? "bg-[#1B5E53] text-white"
                    : "bg-white text-[#182623] border border-[#DDD5C7] hover:bg-[#E6F0EC]"
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{lang === "ml" ? item.ml : item.en}</span>
              </button>
            );
          })}
        </nav>
      </header>

      {/* Main Content */}
      <main className="max-w-5xl w-full mx-auto px-4 py-6 flex-1">
        {/* TAB 1: NEXT-STEP VISUAL + VOICE TRANSITION GUIDE */}
        {tab === "guide" && activeRoutine && (
          <div className="space-y-6">
            {/* Scenario Selector Chips */}
            <div>
              <div className="flex items-center justify-between gap-2 mb-2.5">
                <p className="text-xs font-bold uppercase tracking-wider text-[#4C5F5A]">
                  {lang === "ml" ? "ഒരു സാഹചര്യം തിരഞ്ഞെടുക്കാം" : "Choose a Kerala Scenario"}
                </p>
                <Link
                  href={`/print/${activeRoutine.slug}`}
                  className="text-xs font-bold text-[#1B5E53] inline-flex items-center gap-1 hover:underline"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>{lang === "ml" ? "A4 കാർഡ് പ്രിന്റ്" : "Print A4 Card"}</span>
                </Link>
              </div>
              <div className="flex gap-2.5 overflow-x-auto pb-1">
                {routines.map(r => {
                  const selected = r.slug === activeRoutine.slug;
                  return (
                    <button
                      key={r.slug}
                      type="button"
                      onClick={() => {
                        setSelectedSlug(r.slug);
                        setStepIdx(0);
                        setCompleted(false);
                      }}
                      className={`min-h-12 px-4 rounded-2xl text-sm font-semibold shrink-0 border-2 transition-all ${
                        selected
                          ? "bg-[#E6F0EC] border-[#1B5E53] text-[#143D36]"
                          : "bg-white border-[#DDD5C7] text-[#4C5F5A] hover:border-[#1B5E53]/40"
                      }`}
                    >
                      {lang === "ml" ? r.nameMl : r.nameEn}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Single-Step Tactile Card */}
            <div className="bg-white rounded-3xl border-2 border-[#DDD5C7] p-6 sm:p-10 shadow-xs max-w-2xl mx-auto">
              {/* Stepping-stone progress dots */}
              <div className="flex items-center justify-between gap-3 mb-6">
                <div className="flex items-center gap-2">
                  {activeRoutine.steps.map((s, i) => (
                    <span
                      key={s.id}
                      className={`h-3 rounded-full transition-all ${
                        completed || i < stepIdx
                          ? "w-8 bg-[#1B5E53]"
                          : i === stepIdx
                            ? "w-10 bg-[#C75B39]"
                            : "w-3 bg-[#DDD5C7]"
                      }`}
                    />
                  ))}
                </div>
                <span className="text-sm font-bold text-[#4C5F5A]">
                  {completed
                    ? lang === "ml"
                      ? "പൂർത്തിയായി"
                      : "All Done"
                    : `${stepIdx + 1} / ${activeRoutine.steps.length}`}
                </span>
              </div>

              {completed ? (
                <div className="text-center py-8 space-y-5">
                  <div className="w-20 h-20 rounded-full bg-[#E6F0EC] text-[#1B5E53] mx-auto flex items-center justify-center">
                    <CheckCircle2 className="w-11 h-11" />
                  </div>
                  <h2 className="text-3xl font-bold text-[#143D36]">
                    {lang === "ml" ? "വളരെ നന്നായി ചെയ്തു!" : "Great job — all steps finished!"}
                  </h2>
                  <p className="text-base text-[#4C5F5A]">
                    {lang === "ml"
                      ? "ഇനി അല്പം വിശ്രമിക്കാം അല്ലെങ്കിൽ കെയർ ഹാൻഡ്ഓഫ് അയക്കാം."
                      : "Take a calm break or send a quick Care Handoff update to family."}
                  </p>
                  <div className="flex flex-wrap justify-center gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        setStepIdx(0);
                        setCompleted(false);
                      }}
                      className="min-h-14 px-6 rounded-2xl bg-[#E6F0EC] text-[#143D36] font-bold flex items-center gap-2 hover:bg-[#D4E6DF]"
                    >
                      <RotateCcw className="w-5 h-5" />
                      <span>{lang === "ml" ? "വീണ്ടും തുടങ്ങാം" : "Restart Routine"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setTab("care")}
                      className="min-h-14 px-6 rounded-2xl bg-[#1B5E53] text-white font-bold flex items-center gap-2 hover:bg-[#14473E]"
                    >
                      <HeartHandshake className="w-5 h-5" />
                      <span>{lang === "ml" ? "കെയർ കുറിപ്പ് അയക്കാം" : "Log & Send Handoff"}</span>
                    </button>
                  </div>
                </div>
              ) : currentStep ? (
                <div className="space-y-6">
                  <div className="flex flex-col items-center text-center gap-4">
                    <div className="w-24 h-24 rounded-3xl bg-[#E6F0EC] text-[#1B5E53] flex items-center justify-center border border-[#1B5E53]/15">
                      <StepIcon icon={currentStep.icon} className="w-12 h-12" />
                    </div>
                    <div>
                      <h1 className="text-2xl sm:text-3xl font-bold text-[#143D36] leading-snug">
                        {lang === "ml" ? currentStep.titleMl : currentStep.titleEn}
                      </h1>
                      <p className="text-base text-[#4C5F5A] font-medium mt-1.5">
                        {lang === "ml" ? currentStep.titleEn : currentStep.titleMl}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        speakText(
                          lang === "ml"
                            ? `${currentStep.titleMl}. ${currentStep.transitionWarningMl}`
                            : `${currentStep.titleEn}. ${currentStep.transitionWarningEn}`,
                          lang
                        )
                      }
                      className="min-h-14 px-6 rounded-full bg-[#FAF7F2] border-2 border-[#1B5E53]/30 text-[#143D36] font-bold flex items-center gap-2.5 hover:bg-[#E6F0EC]"
                    >
                      <Volume2 className="w-5 h-5 text-[#1B5E53]" />
                      <span>{lang === "ml" ? "വായിച്ചു കേൾക്കാം" : "Speak Step Aloud"}</span>
                    </button>
                  </div>

                  {/* Gentle Transition Warning */}
                  <div className="rounded-2xl bg-[#FAF7F2] border border-[#C75B39]/30 p-4 text-center">
                    <p className="text-sm font-semibold text-[#8A4329]">
                      {lang === "ml"
                        ? currentStep.transitionWarningMl
                        : currentStep.transitionWarningEn}
                    </p>
                    <p className="text-xs text-[#4C5F5A] mt-0.5">
                      {lang === "ml"
                        ? currentStep.transitionWarningEn
                        : currentStep.transitionWarningMl}
                    </p>
                  </div>

                  {/* Oversized 64px Universal Design Action Buttons */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                    <button
                      type="button"
                      disabled={stepIdx === 0}
                      onClick={() => setStepIdx(i => Math.max(0, i - 1))}
                      className="min-h-16 px-5 rounded-2xl bg-[#F1ECE3] text-[#182623] font-bold text-base flex items-center justify-center gap-2 disabled:opacity-40 hover:bg-[#E6DFD3]"
                    >
                      <ArrowLeft className="w-5 h-5" />
                      <span>{lang === "ml" ? "മുൻപത്തെ" : "Undo / Back"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleNextStep}
                      className="sm:col-span-2 min-h-16 px-6 rounded-2xl bg-[#1B5E53] text-white font-bold text-lg flex items-center justify-center gap-2.5 hover:bg-[#14473E] shadow-xs"
                    >
                      <span>
                        {stepIdx + 1 === activeRoutine.steps.length
                          ? lang === "ml"
                            ? "പൂർത്തിയായി!"
                            : "Finish Routine"
                          : lang === "ml"
                            ? "കഴിഞ്ഞു — അടുത്ത പടി"
                            : "Done — Next Step"}
                      </span>
                      <ArrowRight className="w-5 h-5" />
                    </button>
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        )}

        {/* TAB 2: AI MICRO-STEP ROUTINE BUILDER + VOICE DICTATION */}
        {tab === "builder" && (
          <div className="max-w-2xl mx-auto space-y-6">
            <div className="bg-white rounded-3xl border border-[#DDD5C7] p-6 sm:p-8 shadow-xs space-y-5">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-[#1B5E53]">
                  Manus AI · Malayalam &amp; English Micro-Step Engine
                </span>
                <h2 className="text-2xl sm:text-3xl font-bold text-[#143D36] mt-1">
                  {lang === "ml"
                    ? "ഏത് ബുദ്ധിമുട്ടുള്ള കാര്യവും ചെറിയ പടികളാക്കാം"
                    : "Turn any overwhelming task into calm bilingual steps"}
                </h2>
                <p className="text-sm text-[#4C5F5A] mt-1">
                  {lang === "ml"
                    ? "മലയാളത്തിലോ മംഗ്ലീഷിലോ ഇംഗ്ലീഷിലോ പറയുകയോ ടൈപ്പ് ചെയ്യുകയോ ചെയ്യാം."
                    : "Speak aloud or type in Malayalam, Manglish, or English. Sahachari builds 4–5 sensory-safe steps with icons and transition warnings."}
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                {(
                  [
                    { id: "transit", ml: "യാത്ര", en: "Transit" },
                    { id: "school", ml: "സ്കൂൾ / BUDS", en: "School / BUDS" },
                    { id: "hospital", ml: "ആശുപത്രി", en: "Hospital" },
                    { id: "home", ml: "വീട്", en: "Home" },
                  ] as const
                ).map(c => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setAiContext(c.id)}
                    className={`min-h-10 px-4 rounded-full text-sm font-semibold border ${
                      aiContext === c.id
                        ? "bg-[#1B5E53] text-white border-[#1B5E53]"
                        : "bg-[#FAF7F2] text-[#182623] border-[#DDD5C7]"
                    }`}
                  >
                    {lang === "ml" ? c.ml : c.en}
                  </button>
                ))}
              </div>

              <div className="space-y-3">
                <textarea
                  rows={3}
                  value={aiPrompt}
                  onChange={e => setAiPrompt(e.target.value)}
                  placeholder={
                    lang === "ml"
                      ? "ഉദാ: പി.എച്ച്.സി ആശുപത്രിയിൽ രക്തപരിശോധനയ്ക്ക് പോകണം..."
                      : "Example: Going to Kakkanad PHC clinic for a blood test without sensory panic..."
                  }
                  className="w-full rounded-2xl border-2 border-[#DDD5C7] bg-[#FAF7F2] p-4 text-base text-[#182623] focus:outline-none focus:border-[#1B5E53]"
                />
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <VoiceDictationButton
                    lang={lang}
                    onTranscript={text => setAiPrompt(prev => (prev ? `${prev} ${text}` : text))}
                  />
                  <button
                    type="button"
                    disabled={aiPrompt.trim().length < 3 || generateMutation.isPending}
                    onClick={() =>
                      generateMutation.mutate({ prompt: aiPrompt.trim(), context: aiContext })
                    }
                    className="min-h-14 px-6 rounded-2xl bg-[#1B5E53] text-white font-bold text-base flex items-center gap-2 disabled:opacity-50 hover:bg-[#14473E]"
                  >
                    {generateMutation.isPending ? (
                      <Loader2 className="w-5 h-5 animate-spin" />
                    ) : (
                      <Sparkles className="w-5 h-5" />
                    )}
                    <span>
                      {generateMutation.isPending
                        ? lang === "ml"
                          ? "തയ്യാറാക്കുന്നു..."
                          : "Building Steps..."
                        : lang === "ml"
                          ? "സ്റ്റെപ്പുകൾ ഉണ്ടാക്കാം"
                          : "Generate Calm Routine"}
                    </span>
                  </button>
                </div>
              </div>

              <div className="pt-2 border-t border-[#EEE7DB]">
                <p className="text-xs font-semibold text-[#4C5F5A] mb-2">
                  {lang === "ml" ? "വേഗത്തിൽ പരീക്ഷിക്കാം:" : "Quick demo prompts:"}
                </p>
                <div className="flex flex-wrap gap-2">
                  {[
                    "Going to Kakkanad PHC clinic for a blood test",
                    "Attending a loud family wedding in Kerala",
                    "First day at BUDS vocational paper-bag workshop",
                  ].map(example => (
                    <button
                      key={example}
                      type="button"
                      onClick={() => setAiPrompt(example)}
                      className="text-xs font-medium px-3 py-2 rounded-xl bg-[#FAF7F2] border border-[#DDD5C7] text-[#143D36] hover:bg-[#E6F0EC]"
                    >
                      {example}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: CARE CIRCLE TRIGGER MEMORY & WHATSAPP HANDOFF */}
        {tab === "care" && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* 2-Tap Trigger & Calmer Logger */}
            <div className="bg-white rounded-3xl border border-[#DDD5C7] p-6 space-y-5 shadow-xs">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-[#C75B39]">
                  2-Tap Trigger &amp; Calmer Memory
                </span>
                <h2 className="text-xl font-bold text-[#143D36] mt-1">
                  {lang === "ml"
                    ? "എന്താണ് അസ്വസ്ഥത ഉണ്ടാക്കിയത്? എന്ത് സഹായിച്ചു?"
                    : "Log what triggered distress and what actually calmed"}
                </h2>
              </div>

              <div className="space-y-3">
                <label className="block text-sm font-bold text-[#143D36]">
                  1. {lang === "ml" ? "കാരണം (Trigger)" : "What triggered distress?"}
                </label>
                <div className="flex flex-wrap gap-2">
                  {TRIGGER_OPTIONS.map(opt => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setTriggerChoice(opt.en)}
                      className={`px-3 py-2 rounded-xl text-xs font-semibold border ${
                        triggerChoice === opt.en
                          ? "bg-[#C75B39] text-white border-[#C75B39]"
                          : "bg-[#FAF7F2] text-[#182623] border-[#DDD5C7]"
                      }`}
                    >
                      {lang === "ml" ? opt.ml : opt.en}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-3">
                <label className="block text-sm font-bold text-[#143D36]">
                  2. {lang === "ml" ? "ശാന്തമാക്കാൻ സഹായിച്ചത് (Calmer)" : "What helped calm down?"}
                </label>
                <div className="flex flex-wrap gap-2">
                  {CALMER_OPTIONS.map(opt => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setCalmerChoice(opt.en)}
                      className={`px-3 py-2 rounded-xl text-xs font-semibold border ${
                        calmerChoice === opt.en
                          ? "bg-[#1B5E53] text-white border-[#1B5E53]"
                          : "bg-[#FAF7F2] text-[#182623] border-[#DDD5C7]"
                      }`}
                    >
                      {lang === "ml" ? opt.ml : opt.en}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#4C5F5A] mb-1">
                    {lang === "ml" ? "രേഖപ്പെടുത്തിയത്" : "Logged By"}
                  </label>
                  <select
                    value={loggedBy}
                    onChange={e => setLoggedBy(e.target.value)}
                    className="w-full min-h-11 rounded-xl border border-[#DDD5C7] bg-[#FAF7F2] px-3 text-sm font-medium"
                  >
                    <option value="Mother">Mother / അമ്മ</option>
                    <option value="Father">Father / അച്ഛൻ</option>
                    <option value="BUDS Trainer">BUDS Trainer / ടീച്ചർ</option>
                    <option value="ASHA Worker">ASHA / Anganwadi</option>
                    <option value="Self">Self / സ്വയം</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#4C5F5A] mb-1">
                    {lang === "ml" ? "സ്ഥലം" : "Context"}
                  </label>
                  <select
                    value={logContext}
                    onChange={e => setLogContext(e.target.value as RoutineContext)}
                    className="w-full min-h-11 rounded-xl border border-[#DDD5C7] bg-[#FAF7F2] px-3 text-sm font-medium"
                  >
                    <option value="home">Home</option>
                    <option value="school">BUDS / School</option>
                    <option value="transit">Bus / Water Metro</option>
                    <option value="hospital">PHC / Hospital</option>
                  </select>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-[#4C5F5A]">
                    {lang === "ml" ? "ചെറിയ കുറിപ്പ് (ഐച്ഛികം)" : "Optional short note"}
                  </label>
                  <VoiceDictationButton
                    lang={lang}
                    label={lang === "ml" ? "പറഞ്ഞു ചേർക്കാം" : "Dictate Note"}
                    onTranscript={t => setLogNote(prev => (prev ? `${prev} ${t}` : t))}
                  />
                </div>
                <input
                  type="text"
                  value={logNote}
                  onChange={e => setLogNote(e.target.value)}
                  placeholder={
                    lang === "ml"
                      ? "ഉദാ: വെള്ളം കുടിച്ചപ്പോൾ 2 മിനിറ്റിൽ ശാന്തമായി"
                      : "e.g., Calm within 2 minutes after moving to window seat"
                  }
                  className="w-full min-h-11 rounded-xl border border-[#DDD5C7] bg-[#FAF7F2] px-3 text-sm"
                />
              </div>

              <button
                type="button"
                disabled={addLogMutation.isPending}
                onClick={() =>
                  addLogMutation.mutate({
                    triggerTag: triggerChoice,
                    calmerTag: calmerChoice,
                    effectiveness,
                    context: logContext,
                    loggedBy,
                    note: logNote,
                  })
                }
                className="w-full min-h-14 rounded-2xl bg-[#1B5E53] text-white font-bold text-base hover:bg-[#14473E]"
              >
                {lang === "ml" ? "കെയർ മെമ്മറിയിൽ സേവ് ചെയ്യാം" : "Save to Care Memory"}
              </button>
            </div>

            {/* Living Care Passport + 1-Tap WhatsApp/SMS Handoff */}
            <div className="space-y-6">
              <div className="bg-[#E6F0EC] rounded-3xl border-2 border-[#1B5E53] p-6 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <span className="text-xs font-bold uppercase tracking-wider text-[#1B5E53]">
                      Living Care Passport
                    </span>
                    <h2 className="text-xl font-bold text-[#143D36]">{passport.displayName}</h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => savePassportMutation.mutate(passport)}
                    className="min-h-10 px-3.5 rounded-xl bg-white text-[#143D36] font-semibold text-xs border border-[#1B5E53]/25 hover:bg-[#FAF7F2]"
                  >
                    {lang === "ml" ? "സേവ്" : "Save Profile"}
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                  <div className="bg-white rounded-2xl p-3.5 border border-[#1B5E53]/15">
                    <p className="text-xs font-bold text-[#C75B39] uppercase mb-1">
                      {lang === "ml" ? "പ്രധാന കാരണങ്ങൾ" : "Top Triggers"}
                    </p>
                    <ul className="space-y-1 text-xs font-medium text-[#182623]">
                      {(topTriggers.length > 0 ? topTriggers : ["Sudden loud noise"]).map(t => (
                        <li key={t}>• {t}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="bg-white rounded-2xl p-3.5 border border-[#1B5E53]/15">
                    <p className="text-xs font-bold text-[#1B5E53] uppercase mb-1">
                      {lang === "ml" ? "ഏറ്റവും ഫലപ്രദമായത്" : "What Calms Best"}
                    </p>
                    <ul className="space-y-1 text-xs font-medium text-[#182623]">
                      {(topCalmers.length > 0 ? topCalmers : ["2-minute visual warning"]).map(c => (
                        <li key={c}>• {c}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="bg-white rounded-2xl p-3.5 border border-[#1B5E53]/15 space-y-2">
                  <label className="block text-xs font-bold text-[#4C5F5A]">
                    {lang === "ml" ? "കുറിപ്പ് (WhatsApp വഴി അയക്കാൻ തയ്യാർ)" : "Instant Handoff Preview"}
                  </label>
                  <pre className="whitespace-pre-wrap font-sans text-xs text-[#182623] bg-[#FAF7F2] p-3 rounded-xl border border-[#DDD5C7]">
                    {handoffMessage}
                  </pre>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <a
                      href={`https://wa.me/?text=${encodeURIComponent(handoffMessage)}`}
                      target="_blank"
                      rel="noreferrer"
                      className="flex-1 min-h-12 px-4 rounded-xl bg-[#1B5E53] text-white font-bold text-sm flex items-center justify-center gap-2 hover:bg-[#14473E]"
                    >
                      <MessageCircle className="w-4 h-4" />
                      <span>{lang === "ml" ? "WhatsApp അയക്കാം" : "WhatsApp Handoff"}</span>
                    </a>
                    <a
                      href={`sms:?body=${encodeURIComponent(handoffMessage)}`}
                      className="min-h-12 px-4 rounded-xl bg-white border border-[#1B5E53]/30 text-[#143D36] font-bold text-sm flex items-center justify-center gap-1.5 hover:bg-[#FAF7F2]"
                    >
                      <span>SMS</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(handoffMessage);
                        toast.success(lang === "ml" ? "കോപ്പി ചെയ്തു!" : "Copied to clipboard!");
                      }}
                      className="min-h-12 px-3.5 rounded-xl bg-white border border-[#1B5E53]/30 text-[#143D36] hover:bg-[#FAF7F2]"
                      aria-label="Copy handoff text"
                    >
                      <Copy className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Recent Handoff Log History */}
              <div className="bg-white rounded-3xl border border-[#DDD5C7] p-5 space-y-3">
                <h3 className="text-sm font-bold text-[#143D36]">
                  {lang === "ml" ? "അവസാന രേഖപ്പെടുത്തലുകൾ" : "Recent Care Circle Logs"}
                </h3>
                <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
                  {logs.slice(0, 6).map((item, idx) => (
                    <div
                      key={`${item.createdAt}-${idx}`}
                      className="p-3 rounded-2xl bg-[#FAF7F2] border border-[#DDD5C7] text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between font-bold text-[#143D36]">
                        <span>{item.loggedBy} · {item.context}</span>
                        <span className="text-[#1B5E53]">{item.calmerTag}</span>
                      </div>
                      <p className="text-[#4C5F5A]">Trigger: {item.triggerTag}</p>
                      {item.note && <p className="text-[#182623] italic">"{item.note}"</p>}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: PRINTABLE A4 CLOUD ARCHIVE + INTERACTIVE KERALA SUPPORT MAP */}
        {tab === "map" && (
          <div className="space-y-8">
            {/* Printable A4 & Cloud Storage Archive Power-Up */}
            <section className="bg-white rounded-3xl border border-[#DDD5C7] p-6 space-y-4 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-[#C75B39]">
                    Not Just an App · Digital-to-Paper Bridge
                  </span>
                  <h2 className="text-2xl font-bold text-[#143D36] mt-0.5">
                    {lang === "ml"
                      ? "പ്രിന്റ് ചെയ്യാവുന്ന A4 കാർഡുകളും ക്ലൗഡ് ആർക്കൈവും"
                      : "Printable A4 Routine Strips & Shareable Cloud Archive"}
                  </h2>
                </div>
                {activeRoutine && (
                  <div className="flex flex-wrap gap-2">
                    <Link
                      href={`/print/${activeRoutine.slug}`}
                      className="min-h-11 px-4 rounded-xl bg-[#1B5E53] text-white font-semibold text-sm inline-flex items-center gap-2 hover:bg-[#14473E]"
                    >
                      <Printer className="w-4 h-4" />
                      <span>Open A4 Print View</span>
                    </Link>
                    <button
                      type="button"
                      disabled={saveArchiveMutation.isPending}
                      onClick={() =>
                        saveArchiveMutation.mutate({
                          titleEn: activeRoutine.nameEn,
                          titleMl: activeRoutine.nameMl,
                          routineSlug: activeRoutine.slug,
                          steps: activeRoutine.steps,
                          displayName: passport.displayName,
                          communicationStyleEn: passport.communicationStyleEn,
                          communicationStyleMl: passport.communicationStyleMl,
                          emergencyContact: passport.emergencyContact,
                        })
                      }
                      className="min-h-11 px-4 rounded-xl bg-[#E6F0EC] text-[#143D36] font-semibold text-sm inline-flex items-center gap-2 border border-[#1B5E53]/25 hover:bg-[#D5E6DF]"
                    >
                      {saveArchiveMutation.isPending ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <CloudUpload className="w-4 h-4" />
                      )}
                      <span>Archive Current Card to Cloud</span>
                    </button>
                  </div>
                )}
              </div>

              {archiveQuery.data && archiveQuery.data.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {archiveQuery.data.map(card => (
                    <div
                      key={card.id}
                      className="p-4 rounded-2xl bg-[#FAF7F2] border border-[#DDD5C7] flex flex-col justify-between gap-2"
                    >
                      <div>
                        <p className="font-bold text-sm text-[#143D36]">{card.titleMl}</p>
                        <p className="text-xs text-[#4C5F5A]">{card.titleEn}</p>
                      </div>
                      <a
                        href={card.publicUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-xs font-bold text-[#1B5E53] inline-flex items-center gap-1 hover:underline"
                      >
                        <span>Open Shareable A4 Link</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-[#4C5F5A]">
                  {lang === "ml"
                    ? "BUDS സ്കൂൾ കോർഡിനേറ്റർമാർക്ക് പങ്കുവെക്കാനായി 'Archive Current Card to Cloud' ക്ലിക്ക് ചെയ്യുക."
                    : "Click 'Archive Current Card to Cloud' to save a permanent shareable A4 printable card link for BUDS schools and families."}
                </p>
              )}
            </section>

            {/* Interactive Kerala Support Centre Map Power-Up */}
            <section className="bg-white rounded-3xl border border-[#DDD5C7] p-6 space-y-4 shadow-xs">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-[#1B5E53]">
                  Kerala Ecosystem Fit · Kudumbashree BUDS, DEIC, NISH &amp; PHC
                </span>
                <h2 className="text-2xl font-bold text-[#143D36] mt-0.5">
                  {lang === "ml"
                    ? "കേരളത്തിലെ സഹായ കേന്ദ്രങ്ങൾ (Map)"
                    : "Kerala Neurodivergent Support Centre Map"}
                </h2>
              </div>
              <KeralaSupportMap lang={lang} />
            </section>
          </div>
        )}
      </main>

      <CalmModeOverlay open={calmOpen} lang={lang} onClose={() => setCalmOpen(false)} />
    </div>
  );
}
