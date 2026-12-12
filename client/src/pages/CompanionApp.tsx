import { AuthControl } from "@/components/AuthModeModal";
import { CalmModeOverlay } from "@/components/CalmModeOverlay";
import { CalmVisionTools } from "@/components/CalmVisionTools";
import { KeralaSupportMap } from "@/components/KeralaSupportMap";
import { QrPassportScanner } from "@/components/QrPassportScanner";
import { SmartQrPassportPanel } from "@/components/SmartQrPassportPanel";
import { SocialStoryCoach } from "@/components/SocialStoryCoach";
import { StepIcon } from "@/components/StepIcon";
import { ThanalBots } from "@/components/ThanalBots";
import { ThanalFooter } from "@/components/ThanalFooter";
import { VoiceDictationButton } from "@/components/VoiceDictationButton";
import { gsap, prefersReducedMotion, useGSAP } from "@/lib/gsapSetup";
import {
  isSoundEnabled,
  playCalmBell,
  playRoutineReady,
  playTapChime,
  setSoundEnabled,
} from "@/lib/sensoryFeedback";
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
  Keyboard,
  Languages,
  Loader2,
  MapPin,
  MessageCircle,
  Printer,
  RotateCcw,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Volume2,
  Wifi,
  WifiOff,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Link, useSearch } from "wouter";

type AppTab = "guide" | "bots" | "builder" | "care" | "map";

export default function CompanionApp() {
  const [lang, setLang] = useState<Language>(() => loadPreferredLang());
  const searchString = useSearch();
  const [tab, setTab] = useState<AppTab>(() => {
    if (typeof window !== "undefined") {
      const q = new URLSearchParams(window.location.search).get("tab");
      if (q === "builder" || q === "care" || q === "map" || q === "guide" || q === "bots") return q;
    }
    return "guide";
  });

  // Sync deep-link ?tab=... & ?routine=... query params whenever route search changes
  useEffect(() => {
    const params = new URLSearchParams(searchString);
    const qTab = params.get("tab");
    if (qTab === "builder" || qTab === "care" || qTab === "map" || qTab === "guide" || qTab === "bots") {
      setTab(qTab);
    }
    const qRoutine = params.get("routine");
    if (qRoutine) {
      setSelectedSlug(qRoutine);
      setStepIdx(0);
      setCompleted(false);
    }
  }, [searchString]);
  const [calmOpen, setCalmOpen] = useState(false);
  const [sensoryOpen, setSensoryOpen] = useState(false);
  const [soundOn, setSoundOn] = useState(() => isSoundEnabled());
  const [reducedMotion, setReducedMotion] = useState(
    () => typeof window !== "undefined" && localStorage.getItem("sahachari_reduced_motion") === "true"
  );
  const [highContrast, setHighContrast] = useState(false);
  const [largeText, setLargeText] = useState(false);
  const [tabletMode, setTabletMode] = useState(
    () =>
      typeof window !== "undefined" &&
      window.innerWidth >= 768 &&
      window.innerWidth <= 1100
  );
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [autoFlow, setAutoFlow] = useState(false);
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== "undefined" ? navigator.onLine : true
  );
  const [simulateOffline, setSimulateOffline] = useState(false);
  const effectiveOnline = isOnline && !simulateOffline;
  const [pendingSyncLogs, setPendingSyncLogs] = useState<TriggerLogItem[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const raw = localStorage.getItem("thanal_pending_sync_logs");
      return raw ? (JSON.parse(raw) as TriggerLogItem[]) : [];
    } catch {
      return [];
    }
  });
  const [visualMode, setVisualMode] = useState<"icons" | "text-voice" | "large-buttons">("icons");

  const stepCardRef = useRef<HTMLDivElement>(null);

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

  const [aiPrompt, setAiPrompt] = useState("");
  const [aiContext, setAiContext] = useState<RoutineContext>("transit");

  const [logs, setLogs] = useState<TriggerLogItem[]>(() => loadLocalLogs());
  const [passport, setPassport] = useState<CarePassportData>(() => loadLocalPassport());
  const [triggerChoice, setTriggerChoice] = useState(TRIGGER_OPTIONS[0].en);
  const [calmerChoice, setCalmerChoice] = useState(CALMER_OPTIONS[0].en);
  const [logContext, setLogContext] = useState<RoutineContext>("school");
  const [loggedBy, setLoggedBy] = useState("Mother");
  const [logNote, setLogNote] = useState("");
  const [effectiveness] = useState<1 | 2 | 3>(3);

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

  // Auto-sync locally queued trigger logs when connectivity returns
  useEffect(() => {
    if (!effectiveOnline || pendingSyncLogs.length === 0) return;
    const queue = [...pendingSyncLogs];
    setPendingSyncLogs([]);
    localStorage.removeItem("thanal_pending_sync_logs");
    Promise.all(
      queue.map(item =>
        addLogMutation.mutateAsync({
          triggerTag: item.triggerTag,
          calmerTag: item.calmerTag,
          effectiveness: item.effectiveness,
          context: item.context,
          loggedBy: item.loggedBy,
          note: item.note,
        })
      )
    )
      .then(() => {
        playRoutineReady();
        toast.success(
          lang === "ml"
            ? `${queue.length} ഓഫ്‌ലൈൻ കുറിപ്പുകൾ ക്ലൗഡിലേക്ക് സിങ്ക് ചെയ്തു!`
            : `Synced ${queue.length} offline trigger log(s) to cloud!`
        );
      })
      .catch(() => {
        // Keep local logs safe even if sync retries later
      });
  }, [effectiveOnline]);

  const buildOfflineFallbackRoutine = (promptText: string, ctx: RoutineContext): RoutineItem => {
    const lower = promptText.toLowerCase();
    const isSportsDay = lower.includes("sports") || lower.includes("day") || lower.includes("സ്പോർട്സ്");
    return {
      slug: `offline-${Date.now().toString(36)}`,
      nameEn: isSportsDay ? "School Sports Day Preparation" : promptText.slice(0, 64),
      nameMl: isSportsDay ? "സ്കൂൾ സ്പോർട്സ് ഡേ തയ്യാറെടുപ്പ്" : promptText.slice(0, 64),
      context: ctx,
      createdBy: "offline-fallback",
      createdAt: new Date().toISOString(),
      steps: isSportsDay
        ? [
            {
              id: "off-1",
              titleEn: "Pack water bottle, cap, and ear defenders tonight",
              titleMl: "വെള്ളക്കുപ്പി, തൊപ്പി, ഹെഡ്ഫോൺ എന്നിവ ബാഗിൽ വെക്കാം",
              icon: "bag",
              transitionWarningEn: "Seeing the items ready tonight makes morning calmer.",
              transitionWarningMl: "സാധനങ്ങൾ മുൻകൂട്ടി തയ്യാറാക്കിയാൽ രാവിലെ ടെൻഷൻ കുറയും.",
            },
            {
              id: "off-2",
              titleEn: "Expect whistles, claps, and loud announcements",
              titleMl: "വിസിൽ ശബ്ദവും കൈയടിയും ഉണ്ടാകാം — പേടിക്കേണ്ട",
              icon: "headphones",
              transitionWarningEn: "Put on headphones anytime the ground feels too loud.",
              transitionWarningMl: "ശബ്ദം കൂടുമ്പോൾ ഹെഡ്ഫോൺ വെക്കാം.",
            },
            {
              id: "off-3",
              titleEn: "Find your quiet shade spot with your teacher",
              titleMl: "ടീച്ചറുടെ കൂടെ തണലുള്ള ശാന്തമായ സ്ഥലം കണ്ടെത്താം",
              icon: "seat",
              transitionWarningEn: "You can take a 2-minute quiet break whenever needed.",
              transitionWarningMl: "ആവശ്യമുള്ളപ്പോൾ 2 മിനിറ്റ് ശാന്തമായി ഇരിക്കാം.",
            },
            {
              id: "off-4",
              titleEn: "Sip water and return home calmly",
              titleMl: "വെള്ളം കുടിച്ച് സന്തോഷത്തോടെ വീട്ടിലേക്ക് മടങ്ങാം",
              icon: "water",
              transitionWarningEn: "Well done! You handled a big school day calmly.",
              transitionWarningMl: "വളരെ നന്നായി ചെയ്തു! ഇനി വീട്ടിൽ വിശ്രമിക്കാം.",
            },
          ]
        : [
            {
              id: "off-1",
              titleEn: "Take one slow breath and check your bag",
              titleMl: "പതുക്കെ ശ്വാസം എടുത്ത് വേണ്ട സാധനങ്ങൾ നോക്കാം",
              icon: "bag",
              transitionWarningEn: "No rush — one calm step at a time.",
              transitionWarningMl: "ധൃതി വേണ്ട — ഓരോ പടിയായി ചെയ്യാം.",
            },
            {
              id: "off-2",
              titleEn: `Start gently: ${promptText.slice(0, 48)}`,
              titleMl: "ആദ്യത്തെ ചെറിയ പടി മാത്രം തുടങ്ങാം",
              icon: "sparkles",
              transitionWarningEn: "2-minute visual warning before the next step.",
              transitionWarningMl: "അടുത്ത പടിക്ക് മുൻപ് 2 മിനിറ്റ് സൂചന.",
            },
            {
              id: "off-3",
              titleEn: "Sip water or pause in a quiet corner",
              titleMl: "കുറച്ച് വെള്ളം കുടിച്ച് ശാന്തമായ സ്ഥലത്ത് ഇരിക്കാം",
              icon: "water",
              transitionWarningEn: "Tap Calm Mode anytime if noise rises.",
              transitionWarningMl: "ശബ്ദം കൂടുമ്പോൾ 'ശാന്തമാകൂ' അമർത്താം.",
            },
            {
              id: "off-4",
              titleEn: "Finish calmly and celebrate",
              titleMl: "ശാന്തമായി പൂർത്തിയാക്കാം — വളരെ നന്നായി!",
              icon: "check",
              transitionWarningEn: "Great job! Time for a short rest.",
              transitionWarningMl: "വളരെ നന്നായി ചെയ്തു! ഇനി അല്പം വിശ്രമിക്കാം.",
            },
          ],
    };
  };

  const toggleReducedMotion = () => {
    const next = !reducedMotion;
    setReducedMotion(next);
    localStorage.setItem("sahachari_reduced_motion", String(next));
  };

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

  // Sensory-safe GSAP transition on step / tab change
  useGSAP(
    () => {
      if (!stepCardRef.current || reducedMotion || prefersReducedMotion()) return;
      gsap.fromTo(
        stepCardRef.current,
        { opacity: 0.25, y: 16, scale: 0.985 },
        {
          opacity: 1,
          y: 0,
          scale: 1,
          duration: 0.45,
          ease: "sahachariCalm",
          clearProps: "transform,opacity",
        }
      );
    },
    { dependencies: [stepIdx, selectedSlug, completed, tab] }
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT")
      ) {
        return;
      }
      if (e.key.toLowerCase() === "c") {
        setCalmOpen(prev => !prev);
      } else if (tab === "guide" && !calmOpen && activeRoutine) {
        if (e.key === "ArrowRight") {
          handleNextStep();
        } else if (e.key === "ArrowLeft" && stepIdx > 0) {
          setStepIdx(i => Math.max(0, i - 1));
          setCompleted(false);
        } else if (e.key.toLowerCase() === "v" && currentStep) {
          speakText(
            lang === "ml"
              ? `${currentStep.titleMl}. ${currentStep.transitionWarningMl}`
              : `${currentStep.titleEn}. ${currentStep.transitionWarningEn}`,
            lang
          );
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  const generateMutation = trpc.routines.generateAI.useMutation({
    onSuccess: data => {
      playRoutineReady();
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

  const deleteRoutineMutation = trpc.routines.delete.useMutation({
    onSuccess: (_data, vars) => {
      const remaining = routines.filter(r => r.slug !== vars.slug);
      setRoutines(remaining);
      saveLocalRoutines(remaining);
      if (selectedSlug === vars.slug && remaining[0]) {
        setSelectedSlug(remaining[0].slug);
        setStepIdx(0);
        setCompleted(false);
      }
      utils.routines.list.invalidate();
      toast.success(lang === "ml" ? "റൂട്ടീൻ നീക്കം ചെയ്തു" : "Custom routine removed");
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

  // Priority 3: Observation-based Trigger Intelligence (strictly non-diagnostic)
  const triggerInsight = useMemo(() => {
    if (logs.length === 0) return null;
    const triggerCounts = new Map<string, number>();
    const calmerCounts = new Map<string, number>();
    logs.forEach(l => {
      triggerCounts.set(l.triggerTag, (triggerCounts.get(l.triggerTag) ?? 0) + 1);
      calmerCounts.set(l.calmerTag, (calmerCounts.get(l.calmerTag) ?? 0) + 1);
    });
    const topT = Array.from(triggerCounts.entries()).sort((a, b) => b[1] - a[1])[0];
    const topC = Array.from(calmerCounts.entries()).sort((a, b) => b[1] - a[1])[0];
    if (!topT || !topC) return null;
    return {
      totalLogs: logs.length,
      topTrigger: topT[0],
      topTriggerCount: topT[1],
      topCalmer: topC[0],
      topCalmerCount: topC[1],
    };
  }, [logs]);

  const handoffMessage = useMemo(() => {
    const latest = logs[0];
    if (lang === "ml") {
      return `തണൽ (Thanal) കെയർ ഹാൻഡ്ഓഫ് (${passport.displayName})\n• ആശയവിനിമയം: ${passport.communicationStyleMl}\n• ശ്രദ്ധിക്കേണ്ടവ: ${topTriggers.join(", ") || "പെട്ടെന്നുള്ള ശബ്ദം"}\n• ശാന്തമാക്കാൻ സഹായിക്കുന്നത്: ${topCalmers.join(", ") || "2 മിനിറ്റ് സൂചന, വെള്ളം"}${latest ? `\n• അവസാന കുറിപ്പ് (${latest.loggedBy}): ${latest.note || latest.calmerTag}` : ""}\n• ബന്ധപ്പെടാൻ: ${passport.emergencyContact}`;
    }
    return `Thanal (തണൽ) Care Handoff (${passport.displayName})\n• Communication: ${passport.communicationStyleEn}\n• Key Triggers: ${topTriggers.join(", ") || "Sudden loud noise"}\n• What Calms Best: ${topCalmers.join(", ") || "2-minute warning, water"}${latest ? `\n• Latest Note (${latest.loggedBy}): ${latest.note || latest.calmerTag}` : ""}\n• Contact: ${passport.emergencyContact}`;
  }, [lang, passport, topTriggers, topCalmers, logs]);

  const handleNextStep = () => {
    if (!activeRoutine) return;
    if (stepIdx + 1 < activeRoutine.steps.length) {
      playTapChime();
      const nextIdx = stepIdx + 1;
      setStepIdx(nextIdx);
      const nextStep = activeRoutine.steps[nextIdx];
      if (autoSpeak) {
        speakText(lang === "ml" ? nextStep.titleMl : nextStep.titleEn, lang);
      }
    } else {
      playRoutineReady();
      setCompleted(true);
      if (autoSpeak) {
        speakText(
          lang === "ml"
            ? "വളരെ നന്നായി ചെയ്തു! എല്ലാ പടികളും പൂർത്തിയായി."
            : "Well done! All steps complete.",
          lang
        );
      }
    }
  };

  // Hands-free Auto-Guide Flow: speaks current step aloud & smoothly advances to the next step
  useEffect(() => {
    if (!autoFlow || tab !== "guide" || completed || !activeRoutine) return;
    const step = activeRoutine.steps[stepIdx];
    if (!step) return;
    speakText(
      lang === "ml"
        ? `${step.titleMl}. ${step.transitionWarningMl}`
        : `${step.titleEn}. ${step.transitionWarningEn}`,
      lang
    );
    const timer = window.setTimeout(() => {
      if (stepIdx + 1 < activeRoutine.steps.length) {
        playTapChime();
        setStepIdx(i => i + 1);
      } else {
        playRoutineReady();
        setCompleted(true);
        setAutoFlow(false);
      }
    }, 6500);
    return () => window.clearTimeout(timer);
  }, [autoFlow, tab, completed, stepIdx, activeRoutine, lang]);

  return (
    <div
      className={`relative min-h-screen text-[#0F172A] flex flex-col overflow-x-hidden ${
        reducedMotion ? "sahachari-reduced-motion" : ""
      } ${highContrast ? "sahachari-high-contrast" : ""} ${
        largeText ? "sahachari-large-text" : ""
      } ${tabletMode ? "thanal-tablet-mode" : ""}`}
      style={{
        background: highContrast
          ? "#FFFFFF"
          : "radial-gradient(ellipse at 12% 8%, rgba(191, 219, 254, 0.45) 0%, transparent 48%), radial-gradient(ellipse at 88% 14%, rgba(221, 214, 254, 0.45) 0%, transparent 48%), radial-gradient(ellipse at 50% 92%, rgba(167, 243, 208, 0.35) 0%, #FFFFFF 60%)",
      }}
    >
      {/* Frosted Glass Companion Top Bar */}
      <header className="sticky top-2 z-30 max-w-5xl w-[calc(100%-1.5rem)] mx-auto thanal-liquid-glass rounded-3xl mt-2">
        <div className="max-w-5xl mx-auto px-4 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
          <Link href="/" className="flex items-center gap-2.5">
            <img
              src="/manus-storage/public/async-images/VRku7a1Rkq5Wn1Y9YT2Pe8/image-3.webp"
              alt="Thanal"
              className="w-8 h-8 rounded-lg object-contain"
            />
            <div>
              <div className="font-display font-bold text-base sm:text-lg leading-none text-[#0F172A]">
                Thanal <span className="text-[#2563EB]">· തണൽ</span>
              </div>
              <div className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5">
                {effectiveOnline ? (
                  <>
                    <Wifi className="w-3 h-3 text-emerald-600" />
                    <span>{lang === "ml" ? "ഓൺലൈൻ + ഓഫ്‌ലൈൻ തയ്യാർ" : "Synced · Offline Ready"}</span>
                  </>
                ) : (
                  <>
                    <WifiOff className="w-3 h-3 text-[#E05A3F]" />
                    <span className="font-bold text-[#E05A3F]">
                      {lang === "ml" ? "ഓഫ്‌ലൈൻ ഡെമോ മോഡ്" : "Offline Demo Mode"}
                      {pendingSyncLogs.length > 0 ? ` · ${pendingSyncLogs.length} pending sync` : ""}
                    </span>
                  </>
                )}
              </div>
            </div>
          </Link>

          <div className="flex items-center gap-2">
            <AuthControl lang={lang} />
            <button
              type="button"
              onClick={() => setSensoryOpen(s => !s)}
              aria-expanded={sensoryOpen}
              className={`min-h-10 px-3 rounded-full border text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                sensoryOpen
                  ? "bg-blue-50 border-[#2563EB] text-[#2563EB]"
                  : "bg-white/80 border-slate-200 text-slate-700 hover:bg-slate-50"
              }`}
            >
              <SlidersHorizontal className="w-4 h-4 text-[#2563EB]" />
              <span className="hidden sm:inline">
                {lang === "ml" ? "സെൻസറി ക്രമീകരണം" : "Sensory Comfort"}
              </span>
            </button>

            <button
              type="button"
              onClick={toggleLang}
              className="min-h-10 px-3 rounded-full bg-white/80 border border-slate-200 text-xs sm:text-sm font-semibold text-slate-700 flex items-center gap-1.5 hover:bg-slate-50"
            >
              <Languages className="w-4 h-4 text-[#2563EB]" />
              <span>{lang === "ml" ? "English" : "മലയാളം"}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                playCalmBell();
                setCalmOpen(true);
              }}
              className="min-h-10 px-4 rounded-full bg-[#E05A3F] text-white font-bold text-xs sm:text-sm flex items-center gap-1.5 hover:bg-[#C94B32] shadow-sm"
            >
              <ShieldAlert className="w-4 h-4" />
              <span>{lang === "ml" ? "ശാന്തമാകൂ" : "Calm Mode"}</span>
            </button>
          </div>
        </div>

        {/* Live Universal Design Sensory Preferences Bar */}
        {sensoryOpen && (
          <div className="bg-blue-50/80 backdrop-blur-md border-t border-blue-100">
            <div className="max-w-5xl mx-auto px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-bold text-[#0F172A] mr-1">
                  RPwD Universal Design:
                </span>
                {[
                  {
                    label: lang === "ml" ? "ചലനം കുറയ്ക്കുക" : "Reduced Motion",
                    active: reducedMotion,
                    toggle: toggleReducedMotion,
                  },
                  {
                    label: lang === "ml" ? "ഉയർന്ന കോൺട്രാസ്റ്റ്" : "High Contrast",
                    active: highContrast,
                    toggle: () => setHighContrast(v => !v),
                  },
                  {
                    label: lang === "ml" ? "വലിയ അക്ഷരങ്ങൾ" : "Large Text",
                    active: largeText,
                    toggle: () => setLargeText(v => !v),
                  },
                  {
                    label: lang === "ml" ? "സ്വയം വായിക്കുക" : "Auto-Speak Steps",
                    active: autoSpeak,
                    toggle: () => setAutoSpeak(v => !v),
                  },
                  {
                    label: lang === "ml" ? "ശബ്ദവും വൈബ്രേഷനും" : "Sound & Haptics",
                    active: soundOn,
                    toggle: () => {
                      const next = !soundOn;
                      setSoundOn(next);
                      setSoundEnabled(next);
                      if (next) playTapChime();
                    },
                  },
                  {
                    label: lang === "ml" ? "ഓഫ്‌ലൈൻ ഡെമോ" : "Offline Demo Mode",
                    active: simulateOffline,
                    toggle: () => {
                      const next = !simulateOffline;
                      setSimulateOffline(next);
                      playTapChime();
                      toast.info(
                        next
                          ? "Offline Demo Mode ON — routines, Calm Mode, local voice & logs work without internet!"
                          : "Back Online — syncing any local logs!"
                      );
                    },
                  },
                  {
                    label: lang === "ml" ? "വാട്ടർ മെട്രോ ടാബ്‌ലെറ്റ്" : "Water Metro Tablet Mode",
                    active: tabletMode,
                    toggle: () => {
                      const next = !tabletMode;
                      setTabletMode(next);
                      playTapChime();
                    },
                  },
                ].map(ctrl => (
                  <button
                    key={ctrl.label}
                    type="button"
                    onClick={ctrl.toggle}
                    className={`min-h-8 px-3 rounded-full font-semibold border transition-colors ${
                      ctrl.active
                        ? "bg-[#111111] text-white border-[#111111]"
                        : "bg-white text-slate-700 border-slate-200"
                    }`}
                  >
                    {ctrl.label}: {ctrl.active ? "ON" : "OFF"}
                  </button>
                ))}
              </div>
              <span className="text-[11px] text-slate-600 flex items-center gap-1 font-medium">
                <Keyboard className="w-3.5 h-3.5 text-[#2563EB]" />
                Keys: ← / → Step · V Voice · C Calm
              </span>
            </div>
          </div>
        )}

        {/* Frosted Pill Navigation Tabs */}
        <nav className="max-w-5xl mx-auto px-4 py-2 flex gap-2 overflow-x-auto">
          {[
            { id: "guide" as const, icon: HomeIcon, ml: "അടുത്ത പടി", en: "Transition Guide" },
            { id: "bots" as const, icon: Sparkles, ml: "3D സഹായികൾ", en: "3D Bots & Talk" },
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
                className={`min-h-10 px-4 rounded-full text-xs sm:text-sm font-semibold flex items-center gap-2 shrink-0 transition-all ${
                  active
                    ? "bg-[#111111] text-white shadow-sm"
                    : "bg-white/80 text-slate-600 border border-slate-200/80 hover:bg-white hover:text-[#0F172A]"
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
      <main className="max-w-5xl w-full mx-auto px-4 py-3 sm:py-4 flex-1">
        {/* TAB: INTERACTIVE 3D BOTS STUDIO + REAL-TIME SPEECH-TO-TEXT TALK-BACK */}
        {tab === "bots" && (
          <div className="space-y-5">
            <div className="text-center max-w-2xl mx-auto">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 text-[#2563EB] text-xs font-bold uppercase tracking-wider">
                Interactive 3D Calm Crew · Talk Back in Malayalam, Manglish or English
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-[#0F172A] mt-2">
                {lang === "ml"
                  ? "നിങ്ങളുടെ 4 സഹായികളോട് നേരിട്ട് സംസാരിക്കാം"
                  : "Talk directly to your 4 neurodivergent-friendly companions"}
              </h2>
            </div>
            <ThanalBots lang={lang} onOpenCalmMode={() => setCalmOpen(true)} />
          </div>
        )}

        {/* TAB 1: NEXT-STEP VISUAL + VOICE TRANSITION GUIDE */}
        {tab === "guide" && activeRoutine && (
          <div className="space-y-5">
            <div>
              <div className="flex items-center justify-between gap-2 mb-2.5">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  {lang === "ml" ? "ഒരു സാഹചര്യം തിരഞ്ഞെടുക്കാം" : "Choose a Kerala Scenario"}
                </p>
                <Link
                  href={`/print/${activeRoutine.slug}`}
                  className="text-xs font-bold text-[#2563EB] inline-flex items-center gap-1 hover:underline"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>{lang === "ml" ? "A4 കാർഡ് പ്രിന്റ്" : "Print A4 Card"}</span>
                </Link>
              </div>

              {/* Priority 5: Adaptive Visual Routine Mode Switcher */}
              <div className="flex flex-wrap items-center gap-1.5 mb-3">
                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mr-1">
                  {lang === "ml" ? "രൂപം:" : "Adaptive View:"}
                </span>
                {[
                  { id: "icons" as const, ml: "ചിത്രങ്ങളും ഐക്കണും", en: "Pictures & Icons" },
                  { id: "text-voice" as const, ml: "വലിയ അക്ഷരവും ശബ്ദവും", en: "Text & Voice" },
                  { id: "large-buttons" as const, ml: "വലിയ ബട്ടൺ മോഡ്", en: "Large-Button Mode" },
                ].map(m => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      playTapChime();
                      setVisualMode(m.id);
                    }}
                    className={`h-8 px-3 rounded-full text-[11px] font-bold border transition-colors ${
                      visualMode === m.id
                        ? "bg-[#2563EB] text-white border-[#2563EB]"
                        : "bg-white/85 text-slate-600 border-slate-200 hover:bg-white"
                    }`}
                  >
                    {lang === "ml" ? m.ml : m.en}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={toggleReducedMotion}
                  className={`h-8 px-3 rounded-full text-[11px] font-bold border transition-colors ${
                    reducedMotion
                      ? "bg-[#111111] text-white border-[#111111]"
                      : "bg-white/85 text-slate-600 border-slate-200 hover:bg-white"
                  }`}
                >
                  {lang === "ml" ? "ചലനം കുറയ്ക്കുക" : "Reduced Motion"}: {reducedMotion ? "ON" : "OFF"}
                </button>
              </div>
              <div className="flex gap-2 overflow-x-auto pb-1">
                {routines.map(r => {
                  const selected = r.slug === activeRoutine.slug;
                  const isCustom = r.createdBy !== "preset";
                  return (
                    <div
                      key={r.slug}
                      className={`inline-flex items-center rounded-full border shrink-0 transition-all ${
                        selected
                          ? "bg-[#2563EB] border-[#2563EB] text-white shadow-sm"
                          : "thanal-glass text-slate-700 hover:bg-white"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedSlug(r.slug);
                          setStepIdx(0);
                          setCompleted(false);
                        }}
                        className="min-h-10 px-4 text-xs sm:text-sm font-semibold"
                      >
                        {lang === "ml" ? r.nameMl : r.nameEn}
                      </button>
                      {isCustom && (
                        <button
                          type="button"
                          title="Delete custom routine"
                          onClick={() => deleteRoutineMutation.mutate({ slug: r.slug })}
                          className={`pr-3 pl-1 hover:opacity-75 ${
                            selected ? "text-white/90" : "text-rose-500"
                          }`}
                          aria-label={`Delete ${r.nameEn}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Frosted Glass Single-Step Tactile Card */}
            <div
              ref={stepCardRef}
              className="thanal-glass-strong rounded-[32px] p-5 sm:p-8 max-w-2xl mx-auto"
            >
              <div className="flex items-center justify-between gap-3 mb-5">
                <div className="flex items-center gap-2">
                  {activeRoutine.steps.map((s, i) => (
                    <span
                      key={s.id}
                      className={`h-2.5 rounded-full transition-all ${
                        completed || i < stepIdx
                          ? "w-8 bg-emerald-500"
                          : i === stepIdx
                            ? "w-10 bg-[#2563EB]"
                            : "w-2.5 bg-slate-200"
                      }`}
                    />
                  ))}
                </div>
                <span className="text-xs font-bold text-slate-500">
                  {completed
                    ? lang === "ml"
                      ? "പൂർത്തിയായി"
                      : "All Done"
                    : `${stepIdx + 1} / ${activeRoutine.steps.length}`}
                </span>
              </div>

              {completed ? (
                <div className="text-center py-6 space-y-5">
                  <div className="w-20 h-20 rounded-full bg-emerald-50 text-emerald-600 mx-auto flex items-center justify-center">
                    <CheckCircle2 className="w-11 h-11" />
                  </div>
                  <h2 className="text-3xl font-bold text-[#0F172A]">
                    {lang === "ml" ? "വളരെ നന്നായി ചെയ്തു!" : "Great job — all steps finished!"}
                  </h2>
                  <p className="text-base text-slate-500">
                    {lang === "ml"
                      ? "ഇനി അല്പം വിശ്രമിക്കാം അല്ലെങ്കിൽ കെയർ ഹാൻഡ്ഓഫ് അയക്കാം."
                      : "Take a calm break or send a quick Care Handoff update to family."}
                  </p>
                  <div className="flex flex-wrap justify-center gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setStepIdx(0);
                        setCompleted(false);
                      }}
                      className="min-h-12 px-6 rounded-full bg-slate-100 text-[#0F172A] font-bold flex items-center gap-2 hover:bg-slate-200"
                    >
                      <RotateCcw className="w-4 h-4" />
                      <span>{lang === "ml" ? "വീണ്ടും തുടങ്ങാം" : "Restart Routine"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setTab("care")}
                      className="min-h-12 px-6 rounded-full bg-[#111111] text-white font-bold flex items-center gap-2 hover:bg-[#262626]"
                    >
                      <HeartHandshake className="w-4 h-4" />
                      <span>{lang === "ml" ? "കെയർ കുറിപ്പ് അയക്കാം" : "Log & Send Handoff"}</span>
                    </button>
                  </div>
                </div>
              ) : currentStep ? (
                <div className="space-y-5">
                  <div className="flex flex-col items-center text-center gap-3.5">
                    {visualMode !== "text-voice" && (
                      <div
                        className={`rounded-3xl bg-gradient-to-br from-blue-50 to-emerald-50 text-[#2563EB] flex items-center justify-center border border-white shadow-sm ${
                          visualMode === "icons" ? "w-28 h-28" : "w-20 h-20"
                        }`}
                      >
                        <StepIcon
                          icon={currentStep.icon}
                          className={visualMode === "icons" ? "w-14 h-14" : "w-10 h-10"}
                        />
                      </div>
                    )}
                    <div>
                      <h1
                        className={`font-bold text-[#0F172A] leading-snug ${
                          visualMode === "text-voice"
                            ? "text-3xl sm:text-4xl"
                            : "text-2xl sm:text-3xl"
                        }`}
                      >
                        {lang === "ml" ? currentStep.titleMl : currentStep.titleEn}
                      </h1>
                      <p className="text-base text-slate-500 font-medium mt-1">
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
                      className="min-h-11 px-5 rounded-full bg-blue-50/90 border border-blue-200/80 text-[#2563EB] font-bold text-sm flex items-center gap-2 hover:bg-blue-100/80 transition-colors"
                    >
                      <Volume2 className="w-4 h-4" />
                      <span>{lang === "ml" ? "വായിച്ചു കേൾക്കാം" : "Speak Step Aloud"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        playTapChime();
                        setAutoFlow(v => !v);
                      }}
                      className={`min-h-11 px-5 rounded-full font-bold text-sm flex items-center gap-2 transition-colors ${
                        autoFlow
                          ? "bg-emerald-600 text-white shadow-sm"
                          : "bg-emerald-50 border border-emerald-200 text-emerald-800 hover:bg-emerald-100"
                      }`}
                    >
                      <Sparkles className="w-4 h-4" />
                      <span>
                        {autoFlow
                          ? lang === "ml"
                            ? "ഓട്ടോ-ഗൈഡ് ഓൺ (നിർത്തുക)"
                            : "Auto-Flow ON (Pause)"
                          : lang === "ml"
                            ? "ഓട്ടോ-വോയ്സ് & അടുത്ത പടി"
                            : "Auto-Speak & Next"}
                      </span>
                    </button>
                  </div>

                  {/* Gentle Transition Warning */}
                  <div className="rounded-2xl bg-amber-50/85 border border-amber-200/70 px-4 py-3 text-center">
                    <p className="text-sm font-semibold text-amber-950">
                      {lang === "ml"
                        ? currentStep.transitionWarningMl
                        : currentStep.transitionWarningEn}
                    </p>
                    <p className="text-xs text-amber-800/80 mt-0.5">
                      {lang === "ml"
                        ? currentStep.transitionWarningEn
                        : currentStep.transitionWarningMl}
                    </p>
                  </div>

                  {/* First -> Then (ആദ്യം -> പിന്നെ) Visual Mini-Board */}
                  <div className="grid grid-cols-2 gap-2.5 rounded-2xl bg-slate-50/90 border border-slate-200/80 p-3 text-left">
                    <div className="rounded-xl bg-white p-2.5 border border-blue-100">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#2563EB]">
                        {lang === "ml" ? "ആദ്യം (First)" : "First · ആദ്യം"}
                      </span>
                      <p className="text-xs font-bold text-[#0F172A] mt-0.5 line-clamp-2">
                        {lang === "ml" ? currentStep.titleMl : currentStep.titleEn}
                      </p>
                    </div>
                    <div className="rounded-xl bg-white p-2.5 border border-emerald-100">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                        {lang === "ml" ? "പിന്നെ (Then)" : "Then · പിന്നെ"}
                      </span>
                      <p className="text-xs font-bold text-[#0F172A] mt-0.5 line-clamp-2">
                        {activeRoutine.steps[stepIdx + 1]
                          ? lang === "ml"
                            ? activeRoutine.steps[stepIdx + 1].titleMl
                            : activeRoutine.steps[stepIdx + 1].titleEn
                          : lang === "ml"
                            ? "ശാന്തമായി വിശ്രമിക്കാം ✓"
                            : "Calm break & celebrate ✓"}
                      </p>
                    </div>
                  </div>

                  {/* Oversized 60px Universal Design Pill Action Buttons */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                    <button
                      type="button"
                      disabled={stepIdx === 0}
                      onClick={() => setStepIdx(i => Math.max(0, i - 1))}
                      className={`${
                        visualMode === "large-buttons" ? "min-h-20 text-lg" : "min-h-14 text-sm sm:text-base"
                      } px-5 rounded-full bg-slate-100 text-[#0F172A] font-bold flex items-center justify-center gap-2 disabled:opacity-40 hover:bg-slate-200 transition-colors`}
                    >
                      <ArrowLeft className="w-4 h-4" />
                      <span>{lang === "ml" ? "മുൻപത്തെ" : "Undo / Back"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleNextStep}
                      className={`sm:col-span-2 ${
                        visualMode === "large-buttons" ? "min-h-20 text-xl" : "min-h-14 text-base sm:text-lg"
                      } px-6 rounded-full bg-[#111111] text-white font-bold flex items-center justify-center gap-2.5 hover:bg-[#262626] shadow-md shadow-slate-900/10 active:scale-[0.99] transition-all`}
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
              <div className="mt-4">
                <SocialStoryCoach lang={lang} />
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: AI MICRO-STEP ROUTINE BUILDER + VOICE DICTATION */}
        {tab === "builder" && (
          <div className="max-w-2xl mx-auto space-y-6">
            <div className="thanal-glass-strong rounded-[32px] p-6 sm:p-8 space-y-5">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-[#2563EB]">
                  Manus AI · Malayalam, Manglish &amp; English Micro-Step Engine
                </span>
                <h2 className="text-2xl sm:text-3xl font-bold text-[#0F172A] mt-1">
                  {lang === "ml"
                    ? "ഏത് ബുദ്ധിമുട്ടുള്ള കാര്യവും ചെറിയ പടികളാക്കാം"
                    : "Turn any overwhelming task into calm bilingual steps"}
                </h2>
                <p className="text-sm text-slate-500 mt-1">
                  {lang === "ml"
                    ? "മലയാളത്തിലോ മംഗ്ലീഷിലോ ഇംഗ്ലീഷിലോ പറയുകയോ ടൈപ്പ് ചെയ്യുകയോ ചെയ്യാം."
                    : "Speak aloud or type in Malayalam, Manglish, or English. Thanal builds 4–5 sensory-safe steps with icons and transition warnings."}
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
                    className={`min-h-10 px-4 rounded-full text-sm font-semibold border transition-colors ${
                      aiContext === c.id
                        ? "bg-[#111111] text-white border-[#111111]"
                        : "bg-white/80 text-slate-700 border-slate-200 hover:bg-white"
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
                      : "Example: Kakkanad PHC asupathriyil blood testinu pokanam, shabdam kooduthal aanu..."
                  }
                  className="w-full rounded-2xl border border-slate-200 bg-white/90 p-4 text-base text-[#0F172A] focus:outline-none focus:border-[#2563EB] focus:ring-4 focus:ring-[#2563EB]/10"
                />
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <VoiceDictationButton
                    lang={lang}
                    onTranscript={text => setAiPrompt(prev => (prev ? `${prev} ${text}` : text))}
                  />
                  <button
                    type="button"
                    disabled={aiPrompt.trim().length < 3 || generateMutation.isPending}
                    onClick={() => {
                      if (!effectiveOnline) {
                        const offlineRoutine = buildOfflineFallbackRoutine(
                          aiPrompt.trim(),
                          aiContext
                        );
                        playRoutineReady();
                        const updated = [offlineRoutine, ...routines];
                        setRoutines(updated);
                        saveLocalRoutines(updated);
                        setSelectedSlug(offlineRoutine.slug);
                        setStepIdx(0);
                        setCompleted(false);
                        setAiPrompt("");
                        setTab("guide");
                        toast.success(
                          lang === "ml"
                            ? "ഓഫ്‌ലൈൻ മോഡിൽ മലയാളം + English സ്റ്റെപ്പുകൾ തയ്യാറാക്കി!"
                            : "Built bilingual steps using Offline Fallback!"
                        );
                        return;
                      }
                      generateMutation.mutate({ prompt: aiPrompt.trim(), context: aiContext });
                    }}
                    className="min-h-12 px-6 rounded-full bg-[#111111] text-white font-bold text-sm sm:text-base flex items-center gap-2 disabled:opacity-50 hover:bg-[#262626] shadow-md"
                  >
                    {generateMutation.isPending ? (
                      <Loader2 className="w-5 h-5 animate-spin" />
                    ) : (
                      <Sparkles className="w-5 h-5 text-sky-300" />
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

              <div className="pt-3 border-t border-slate-100">
                <p className="text-xs font-semibold text-slate-500 mb-2">
                  {lang === "ml"
                    ? "മലയാളം / Manglish / English ഡെമോ ഉദാഹരണങ്ങൾ:"
                    : "1-tap Malayalam, Manglish & English demo prompts:"}
                </p>
                <div className="flex flex-wrap gap-2">
                  {[
                    "Naale schoolil sports day undu. Prepare cheyyanam.",
                    "കാക്കനാട് ബസ് സ്റ്റാൻഡിൽ നിന്ന് വീട്ടിലേക്ക് പോകാം",
                    "Vyttila Water Metro kayaran pokunnu, aalkkoottam undu",
                    "Attending a loud family wedding in Kerala",
                    "First day at BUDS vocational paper-bag workshop",
                  ].map(example => (
                    <button
                      key={example}
                      type="button"
                      onClick={() => setAiPrompt(example)}
                      className="text-xs font-medium px-3.5 py-2 rounded-full bg-white/90 border border-slate-200 text-slate-700 hover:border-[#2563EB] hover:text-[#2563EB] transition-colors"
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
            <div className="thanal-glass-strong rounded-[32px] p-6 space-y-5">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-[#E05A3F]">
                  2-Tap Trigger &amp; Calmer Memory
                </span>
                <h2 className="text-xl font-bold text-[#0F172A] mt-1">
                  {lang === "ml"
                    ? "എന്താണ് അസ്വസ്ഥത ഉണ്ടാക്കിയത്? എന്ത് സഹായിച്ചു?"
                    : "Log what triggered distress and what actually calmed"}
                </h2>
              </div>

              <div className="space-y-2.5">
                <label className="block text-sm font-bold text-[#0F172A]">
                  1. {lang === "ml" ? "കാരണം (Trigger)" : "What triggered distress?"}
                </label>
                <div className="flex flex-wrap gap-2">
                  {TRIGGER_OPTIONS.map(opt => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setTriggerChoice(opt.en)}
                      className={`px-3.5 py-2 rounded-full text-xs font-semibold border transition-colors ${
                        triggerChoice === opt.en
                          ? "bg-[#E05A3F] text-white border-[#E05A3F]"
                          : "bg-white/90 text-slate-700 border-slate-200"
                      }`}
                    >
                      {lang === "ml" ? opt.ml : opt.en}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2.5">
                <label className="block text-sm font-bold text-[#0F172A]">
                  2. {lang === "ml" ? "ശാന്തമാക്കാൻ സഹായിച്ചത് (Calmer)" : "What helped calm down?"}
                </label>
                <div className="flex flex-wrap gap-2">
                  {CALMER_OPTIONS.map(opt => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setCalmerChoice(opt.en)}
                      className={`px-3.5 py-2 rounded-full text-xs font-semibold border transition-colors ${
                        calmerChoice === opt.en
                          ? "bg-[#2563EB] text-white border-[#2563EB]"
                          : "bg-white/90 text-slate-700 border-slate-200"
                      }`}
                    >
                      {lang === "ml" ? opt.ml : opt.en}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-1">
                    {lang === "ml" ? "രേഖപ്പെടുത്തിയത്" : "Logged By"}
                  </label>
                  <select
                    value={loggedBy}
                    onChange={e => setLoggedBy(e.target.value)}
                    className="w-full min-h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium"
                  >
                    <option value="Mother">Mother / അമ്മ</option>
                    <option value="Father">Father / അച്ഛൻ</option>
                    <option value="BUDS Trainer">BUDS Trainer / ടീച്ചർ</option>
                    <option value="ASHA Worker">ASHA / Anganwadi</option>
                    <option value="Self">Self / സ്വയം</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-1">
                    {lang === "ml" ? "സ്ഥലം" : "Context"}
                  </label>
                  <select
                    value={logContext}
                    onChange={e => setLogContext(e.target.value as RoutineContext)}
                    className="w-full min-h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium"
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
                  <label className="text-xs font-bold text-slate-500">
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
                  className="w-full min-h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm"
                />
              </div>

              <button
                type="button"
                disabled={addLogMutation.isPending}
                onClick={() => {
                  const payload = {
                    triggerTag: triggerChoice,
                    calmerTag: calmerChoice,
                    effectiveness,
                    context: logContext,
                    loggedBy,
                    note: logNote,
                  };
                  if (!effectiveOnline) {
                    const offlineItem: TriggerLogItem = {
                      ...payload,
                      createdAt: new Date().toISOString(),
                    };
                    const nextLogs = [offlineItem, ...logs];
                    setLogs(nextLogs);
                    saveLocalLogs(nextLogs);
                    const nextQueue = [...pendingSyncLogs, offlineItem];
                    setPendingSyncLogs(nextQueue);
                    localStorage.setItem("thanal_pending_sync_logs", JSON.stringify(nextQueue));
                    setLogNote("");
                    playTapChime();
                    toast.success("Saved locally (Offline Mode) — will auto-sync when online!");
                    return;
                  }
                  addLogMutation.mutate(payload);
                }}
                className="w-full min-h-12 rounded-full bg-[#111111] text-white font-bold text-sm sm:text-base hover:bg-[#262626]"
              >
                {lang === "ml" ? "കെയർ മെമ്മറിയിൽ സേവ് ചെയ്യാം" : "Save to Care Memory"}
              </button>
            </div>

            <div className="space-y-6">
              {/* Priority 1: Smart Emergency QR Care Passport */}
              <SmartQrPassportPanel
                lang={lang}
                passport={passport}
                topTriggers={topTriggers}
                topCalmers={topCalmers}
              />
              <QrPassportScanner lang={lang} />
              <CalmVisionTools lang={lang} onTriggerCalmMode={() => setCalmOpen(true)} />

              {/* Priority 3: Personalised Trigger Intelligence (Observation-Based, Non-Diagnostic) */}
              {triggerInsight && (
                <div className="thanal-glass-strong rounded-[32px] p-6 space-y-3 border-violet-200/80">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-violet-700 bg-violet-50 border border-violet-200 px-2.5 py-1 rounded-full">
                    <Sparkles className="w-3.5 h-3.5" />
                    Personalised Trigger Intelligence
                  </span>
                  <h3 className="text-lg font-bold text-[#0F172A]">
                    {lang === "ml"
                      ? "നിങ്ങളുടെ രേഖപ്പെടുത്തലുകളിൽ നിന്നുള്ള സൂചന"
                      : "Helpful Pattern from Your Caregiver Observations"}
                  </h3>
                  <p className="text-sm text-slate-700 leading-relaxed bg-white/85 rounded-2xl p-3.5 border border-slate-100">
                    Based on <strong>{triggerInsight.totalLogs} recorded observations</strong>:{" "}
                    <strong>{triggerInsight.topTrigger}</strong> is your most frequently recorded
                    discomfort trigger ({triggerInsight.topTriggerCount}×).{" "}
                    <strong className="text-emerald-700">{triggerInsight.topCalmer}</strong> has
                    helped in previous situations ({triggerInsight.topCalmerCount}×).
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Observation-based guidance only — Thanal reflects caregiver notes and does not
                    diagnose or predict meltdowns.
                  </p>
                </div>
              )}

              <div className="thanal-glass-strong rounded-[32px] p-6 space-y-4 border-blue-200/80">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <span className="text-xs font-bold uppercase tracking-wider text-[#2563EB]">
                      Living Care Passport
                    </span>
                    <h2 className="text-xl font-bold text-[#0F172A]">{passport.displayName}</h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => savePassportMutation.mutate(passport)}
                    className="min-h-9 px-3.5 rounded-full bg-white text-slate-700 font-semibold text-xs border border-slate-200 hover:bg-slate-50"
                  >
                    {lang === "ml" ? "സേവ്" : "Save Profile"}
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                  <div className="bg-white/90 rounded-2xl p-3.5 border border-slate-100">
                    <p className="text-xs font-bold text-[#E05A3F] uppercase mb-1">
                      {lang === "ml" ? "പ്രധാന കാരണങ്ങൾ" : "Top Triggers"}
                    </p>
                    <ul className="space-y-1 text-xs font-medium text-slate-700">
                      {(topTriggers.length > 0 ? topTriggers : ["Sudden loud noise"]).map(t => (
                        <li key={t}>• {t}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="bg-white/90 rounded-2xl p-3.5 border border-slate-100">
                    <p className="text-xs font-bold text-emerald-600 uppercase mb-1">
                      {lang === "ml" ? "ഏറ്റവും ഫലപ്രദമായത്" : "What Calms Best"}
                    </p>
                    <ul className="space-y-1 text-xs font-medium text-slate-700">
                      {(topCalmers.length > 0 ? topCalmers : ["2-minute visual warning"]).map(c => (
                        <li key={c}>• {c}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="bg-white/90 rounded-2xl p-3.5 border border-slate-100 space-y-2">
                  <label className="block text-xs font-bold text-slate-500">
                    {lang === "ml" ? "കുറിപ്പ് (WhatsApp വഴി അയക്കാൻ തയ്യാർ)" : "Instant Handoff Preview"}
                  </label>
                  <pre className="whitespace-pre-wrap font-sans text-xs text-slate-700 bg-slate-50 p-3 rounded-xl border border-slate-100">
                    {handoffMessage}
                  </pre>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <a
                      href={`https://wa.me/?text=${encodeURIComponent(handoffMessage)}`}
                      target="_blank"
                      rel="noreferrer"
                      className="flex-1 min-h-11 px-4 rounded-full bg-[#111111] text-white font-bold text-sm flex items-center justify-center gap-2 hover:bg-[#262626]"
                    >
                      <MessageCircle className="w-4 h-4" />
                      <span>{lang === "ml" ? "WhatsApp അയക്കാം" : "WhatsApp Handoff"}</span>
                    </a>
                    <a
                      href={`sms:?body=${encodeURIComponent(handoffMessage)}`}
                      className="min-h-11 px-4 rounded-full bg-white border border-slate-200 text-slate-700 font-bold text-sm flex items-center justify-center hover:bg-slate-50"
                    >
                      SMS
                    </a>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(handoffMessage);
                        toast.success(lang === "ml" ? "കോപ്പി ചെയ്തു!" : "Copied to clipboard!");
                      }}
                      className="min-h-11 px-3.5 rounded-full bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
                      aria-label="Copy handoff text"
                    >
                      <Copy className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>

              <div className="thanal-glass-strong rounded-[32px] p-5 space-y-3">
                <h3 className="text-sm font-bold text-[#0F172A]">
                  {lang === "ml" ? "അവസാന രേഖപ്പെടുത്തലുകൾ" : "Recent Care Circle Logs"}
                </h3>
                <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
                  {logs.slice(0, 6).map((item, idx) => (
                    <div
                      key={`${item.createdAt}-${idx}`}
                      className="p-3 rounded-2xl bg-white/90 border border-slate-100 text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between font-bold text-[#0F172A]">
                        <span>{item.loggedBy} · {item.context}</span>
                        <span className="text-emerald-600">{item.calmerTag}</span>
                      </div>
                      <p className="text-slate-500">Trigger: {item.triggerTag}</p>
                      {item.note && <p className="text-slate-700 italic">"{item.note}"</p>}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: PRINTABLE A4 CLOUD ARCHIVE + INTERACTIVE KERALA SUPPORT MAP */}
        {tab === "map" && (
          <div className="space-y-6">
            <section className="thanal-glass-strong rounded-[32px] p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-[#E05A3F]">
                    Not Just an App · Digital-to-Paper Bridge
                  </span>
                  <h2 className="text-2xl font-bold text-[#0F172A] mt-0.5">
                    {lang === "ml"
                      ? "പ്രിന്റ് ചെയ്യാവുന്ന A4 കാർഡുകളും ക്ലൗഡ് ആർക്കൈവും"
                      : "Printable A4 Routine Strips & Shareable Cloud Archive"}
                  </h2>
                </div>
                {activeRoutine && (
                  <div className="flex flex-wrap gap-2">
                    <Link
                      href={`/print/${activeRoutine.slug}`}
                      className="min-h-11 px-5 rounded-full bg-[#111111] text-white font-semibold text-sm inline-flex items-center gap-2 hover:bg-[#262626]"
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
                      className="min-h-11 px-5 rounded-full bg-blue-50 text-[#2563EB] font-semibold text-sm inline-flex items-center gap-2 border border-blue-200 hover:bg-blue-100"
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
                      className="p-4 rounded-2xl bg-white/90 border border-slate-100 flex flex-col justify-between gap-2"
                    >
                      <div>
                        <p className="font-bold text-sm text-[#0F172A]">{card.titleMl}</p>
                        <p className="text-xs text-slate-500">{card.titleEn}</p>
                      </div>
                      <a
                        href={card.publicUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-xs font-bold text-[#2563EB] inline-flex items-center gap-1 hover:underline"
                      >
                        <span>Open Shareable A4 Link</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-slate-500">
                  {lang === "ml"
                    ? "BUDS സ്കൂൾ കോർഡിനേറ്റർമാർക്ക് പങ്കുവെക്കാനായി 'Archive Current Card to Cloud' ക്ലിക്ക് ചെയ്യുക."
                    : "Click 'Archive Current Card to Cloud' to save a permanent shareable A4 printable card link for BUDS schools and families."}
                </p>
              )}
            </section>

            <section className="thanal-glass-strong rounded-[32px] p-6 space-y-4">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-[#2563EB]">
                  Kerala Ecosystem Fit · Kudumbashree BUDS, DEIC, NISH &amp; PHC
                </span>
                <h2 className="text-2xl font-bold text-[#0F172A] mt-0.5">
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

      <ThanalFooter lang={lang} />
      <CalmModeOverlay open={calmOpen} lang={lang} onClose={() => setCalmOpen(false)} />
    </div>
  );
}
