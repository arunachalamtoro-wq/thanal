import { AuthControl } from "@/components/AuthModeModal";
import { CalmModeOverlay } from "@/components/CalmModeOverlay";
import { CalmVisionTools } from "@/components/CalmVisionTools";
import { KeralaSupportMap } from "@/components/KeralaSupportMap";
import { QrPassportScanner } from "@/components/QrPassportScanner";
import { SmartQrPassportPanel } from "@/components/SmartQrPassportPanel";
import { SocialStoryCoach } from "@/components/SocialStoryCoach";
import { StepIcon } from "@/components/StepIcon";
import { BotId, STITCH_BOTS, ThanalBots } from "@/components/ThanalBots";
import { VoiceDictationButton } from "@/components/VoiceDictationButton";
import { useTheme } from "@/contexts/ThemeContext";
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
  loadNarratorVoice,
  loadPreferredLang,
  NarratorVoice,
  saveLocalLogs,
  saveLocalPassport,
  saveLocalRoutines,
  saveNarratorVoice,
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
  Bot,
  CheckCircle2,
  ChevronDown,
  CloudUpload,
  Contrast,
  Copy,
  ExternalLink,
  HeartHandshake,
  HelpCircle,
  Loader2,
  Map as MapIcon,
  Menu,
  MessageSquare,
  Mic,
  PanelLeftClose,
  PanelLeftOpen,
  Phone,
  PlusSquare,
  Printer,
  RotateCcw,
  Route as RouteIcon,
  Search,
  Settings as SettingsIcon,
  ShieldCheck,
  Sparkles,
  Trash2,
  Users,
  Volume2,
  Wifi,
  WifiOff,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Link, useSearch } from "wouter";

type AppTab =
  | "chat"
  | "guide"
  | "bots"
  | "builder"
  | "care"
  | "map"
  | "settings"
  | "help";

const VALID_TABS: AppTab[] = [
  "chat",
  "guide",
  "bots",
  "builder",
  "care",
  "map",
  "settings",
  "help",
];

function isValidTab(val: string | null): val is AppTab {
  return Boolean(val && VALID_TABS.includes(val as AppTab));
}

export default function CompanionApp() {
  const { theme, toggleTheme } = useTheme();
  const [lang, setLang] = useState<Language>(() => loadPreferredLang());
  const searchString = useSearch();
  const [tab, setTab] = useState<AppTab>(() => {
    if (typeof window !== "undefined") {
      const q = new URLSearchParams(window.location.search).get("tab");
      if (isValidTab(q)) return q;
    }
    return "guide";
  });

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [chatInitialBot, setChatInitialBot] = useState<BotId | null>(null);
  const [newChatTrigger, setNewChatTrigger] = useState(0);
  const [autoPlayVoice, setAutoPlayVoice] = useState(true);
  const [narratorVoice, setNarratorVoice] = useState<NarratorVoice>(() =>
    loadNarratorVoice()
  );
  const [helpSearch, setHelpSearch] = useState("");
  const [mapDistrictFilter, setMapDistrictFilter] = useState<
    "all" | "kochi" | "tvm"
  >("all");
  const [guideSubTool, setGuideSubTool] = useState<"none" | "story" | "vision">(
    "none"
  );

  // Sync deep-link ?tab=... & ?routine=... query params
  useEffect(() => {
    const params = new URLSearchParams(searchString);
    const qTab = params.get("tab");
    if (isValidTab(qTab)) {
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
  const [soundOn, setSoundOn] = useState(() => isSoundEnabled());
  const [reducedMotion, setReducedMotion] = useState(
    () =>
      typeof window !== "undefined" &&
      localStorage.getItem("sahachari_reduced_motion") === "true"
  );
  const [highContrast, setHighContrast] = useState(false);
  const [largeText, setLargeText] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [autoFlow, setAutoFlow] = useState(false);
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== "undefined" ? navigator.onLine : true
  );
  const [simulateOffline, setSimulateOffline] = useState(false);
  const effectiveOnline = isOnline && !simulateOffline;
  const [pendingSyncLogs, setPendingSyncLogs] = useState<TriggerLogItem[]>(
    () => {
      if (typeof window === "undefined") return [];
      try {
        const raw = localStorage.getItem("thanal_pending_sync_logs");
        return raw ? (JSON.parse(raw) as TriggerLogItem[]) : [];
      } catch {
        return [];
      }
    }
  );
  const [visualMode, setVisualMode] = useState<
    "icons" | "text-voice" | "large-buttons"
  >("icons");

  const stepCardRef = useRef<HTMLDivElement>(null);

  const [routines, setRoutines] = useState<RoutineItem[]>(() =>
    loadLocalRoutines()
  );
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
  const [passport, setPassport] = useState<CarePassportData>(() =>
    loadLocalPassport()
  );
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

  const addLogMutation = trpc.care.addLog.useMutation({
    onSuccess: item => {
      const next = [item, ...logs];
      setLogs(next);
      saveLocalLogs(next);
      setLogNote("");
      utils.care.listLogs.invalidate();
      toast.success(
        lang === "ml"
          ? "വിവരങ്ങൾ കെയർ പാസ്‌പോർട്ടിൽ ചേർത്തു!"
          : "Logged to Living Care Passport!"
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
      .catch(() => {});
  }, [effectiveOnline]);

  const buildOfflineFallbackRoutine = (
    promptText: string,
    ctx: RoutineContext
  ): RoutineItem => {
    const lower = promptText.toLowerCase();
    const isSportsDay =
      lower.includes("sports") ||
      lower.includes("day") ||
      lower.includes("സ്പോർട്സ്");
    return {
      slug: `offline-${Date.now().toString(36)}`,
      nameEn: isSportsDay
        ? "School Sports Day Preparation"
        : promptText.slice(0, 64),
      nameMl: isSportsDay
        ? "സ്കൂൾ സ്പോർട്സ് ഡേ തയ്യാറെടുപ്പ്"
        : promptText.slice(0, 64),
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
              transitionWarningEn:
                "Seeing the items ready tonight makes morning calmer.",
              transitionWarningMl:
                "സാധനങ്ങൾ മുൻകൂട്ടി തയ്യാറാക്കിയാൽ രാവിലെ ടെൻഷൻ കുറയും.",
            },
            {
              id: "off-2",
              titleEn: "Expect whistles, claps, and loud announcements",
              titleMl: "വിസിൽ ശബ്ദവും കൈയടിയും ഉണ്ടാകാം — പേടിക്കേണ്ട",
              icon: "headphones",
              transitionWarningEn:
                "Put on headphones anytime the ground feels too loud.",
              transitionWarningMl: "ശബ്ദം കൂടുമ്പോൾ ഹെഡ്ഫോൺ വെക്കാം.",
            },
            {
              id: "off-3",
              titleEn: "Find your quiet shade spot with your teacher",
              titleMl: "ടീച്ചറുടെ കൂടെ തണലുള്ള ശാന്തമായ സ്ഥലം കണ്ടെത്താം",
              icon: "seat",
              transitionWarningEn:
                "You can take a 2-minute quiet break whenever needed.",
              transitionWarningMl:
                "ആവശ്യമുള്ളപ്പോൾ 2 മിനിറ്റ് ശാന്തമായി ഇരിക്കാം.",
            },
            {
              id: "off-4",
              titleEn: "Sip water and return home calmly",
              titleMl: "വെള്ളം കുടിച്ച് സന്തോഷത്തോടെ വീട്ടിലേക്ക് മടങ്ങാം",
              icon: "water",
              transitionWarningEn:
                "Well done! You handled a big school day calmly.",
              transitionWarningMl:
                "വളരെ നന്നായി ചെയ്തു! ഇനി വീട്ടിൽ വിശ്രമിക്കാം.",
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

  const handleNextStep = () => {
    if (!activeRoutine) return;
    playTapChime();
    if (stepIdx < activeRoutine.steps.length - 1) {
      setStepIdx(i => i + 1);
      setCompleted(false);
    } else {
      playRoutineReady();
      setCompleted(true);
    }
  };

  // Auto-speak current step on change when Auto-Voice is on
  useEffect(() => {
    if (tab !== "guide" || !autoSpeak || !currentStep || completed) return;
    const textToRead =
      lang === "ml"
        ? `${currentStep.titleMl}. ${currentStep.transitionWarningMl}`
        : `${currentStep.titleEn}. ${currentStep.transitionWarningEn}`;
    speakText(textToRead, lang);
  }, [stepIdx, selectedSlug, tab, autoSpeak, completed, lang]);

  // Auto-Flow timer: automatically advances to next step after reading
  useEffect(() => {
    if (tab !== "guide" || !autoFlow || !activeRoutine || completed) return;
    const timer = setTimeout(() => {
      handleNextStep();
    }, 6500);
    return () => clearTimeout(timer);
  }, [tab, autoFlow, stepIdx, selectedSlug, completed]);

  // Sensory-safe GSAP transition on step / tab change
  useGSAP(
    () => {
      if (!stepCardRef.current || reducedMotion || prefersReducedMotion()) return;
      gsap.fromTo(
        stepCardRef.current,
        { opacity: 0.35, y: 12 },
        {
          opacity: 1,
          y: 0,
          duration: 0.35,
          ease: "power2.out",
          clearProps: "transform,opacity",
        }
      );
    },
    { dependencies: [stepIdx, selectedSlug, completed, tab] }
  );

  // Global keyboard shortcuts: ⌘K for New Chat, C for Calm Mode, Arrows/V for Guide
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setChatInitialBot(null);
        setNewChatTrigger(n => n + 1);
        setTab("chat");
        return;
      }
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT")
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
      const updated = [
        data.routine,
        ...routines.filter(r => r.slug !== data.routine.slug),
      ];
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
          ? "ഇപ്പോൾ ഓഫ്‌ലൈൻ ആണ്. ഓഫ്‌ലൈൻ റൂട്ടീൻ തയ്യാറാക്കാം."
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
      toast.success(
        lang === "ml" ? "റൂട്ടീൻ നീക്കം ചെയ്തു" : "Custom routine removed"
      );
    },
  });

  const savePassportMutation = trpc.care.savePassport.useMutation({
    onSuccess: data => {
      setPassport(data);
      saveLocalPassport(data);
      toast.success(
        lang === "ml" ? "കെയർ പാസ്‌പോർട്ട് സേവ് ചെയ്തു" : "Care Passport saved"
      );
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
      toast.error(
        "Cloud archive requires internet. Direct A4 printing works offline."
      );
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

  const handleGenerateRoutine = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = aiPrompt.trim();
    if (!trimmed) return;
    if (!effectiveOnline) {
      const offlineRoutine = buildOfflineFallbackRoutine(trimmed, aiContext);
      const updated = [offlineRoutine, ...routines];
      setRoutines(updated);
      saveLocalRoutines(updated);
      setSelectedSlug(offlineRoutine.slug);
      setStepIdx(0);
      setCompleted(false);
      setAiPrompt("");
      setTab("guide");
      playRoutineReady();
      toast.success("Created offline fallback routine!");
      return;
    }
    generateMutation.mutate({ prompt: trimmed, context: aiContext });
  };

  const handleAddTriggerLog = (e: React.FormEvent) => {
    e.preventDefault();
    if (!effectiveOnline) {
      const offlineItem: TriggerLogItem = {
        triggerTag: triggerChoice,
        calmerTag: calmerChoice,
        effectiveness,
        context: logContext,
        loggedBy,
        note: logNote,
        createdAt: new Date().toISOString(),
      };
      const nextLogs = [offlineItem, ...logs];
      setLogs(nextLogs);
      saveLocalLogs(nextLogs);
      const nextQueue = [...pendingSyncLogs, offlineItem];
      setPendingSyncLogs(nextQueue);
      localStorage.setItem(
        "thanal_pending_sync_logs",
        JSON.stringify(nextQueue)
      );
      setLogNote("");
      toast.success("Saved offline — will auto-sync when online!");
      return;
    }
    addLogMutation.mutate({
      triggerTag: triggerChoice,
      calmerTag: calmerChoice,
      effectiveness,
      context: logContext,
      loggedBy,
      note: logNote,
    });
  };

  const navItems: {
    id: AppTab;
    labelEn: string;
    labelMl: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { id: "chat", labelEn: "Chat", labelMl: "ചാറ്റ്", icon: MessageSquare },
    {
      id: "guide",
      labelEn: "Transition Guide",
      labelMl: "വഴികാട്ടി",
      icon: RouteIcon,
    },
    {
      id: "bots",
      labelEn: "3D Bots & Talk",
      labelMl: "3D സഹായികൾ",
      icon: Bot,
    },
    {
      id: "builder",
      labelEn: "AI Builder + Voice",
      labelMl: "AI ബിൽഡർ",
      icon: Mic,
    },
    {
      id: "care",
      labelEn: "Care Circle",
      labelMl: "കെയർ സർക്കിൾ",
      icon: Users,
    },
    {
      id: "map",
      labelEn: "Print & Kerala Map",
      labelMl: "പ്രിന്റ് & മാപ്പ്",
      icon: MapIcon,
    },
  ];

  const pageMeta: Record<AppTab, { titleEn: string; titleMl: string; badge: string }> = {
    chat: { titleEn: "THANAL Chat", titleMl: "തണൽ ചാറ്റ്", badge: "Auto Select" },
    guide: {
      titleEn: "Transition Guide",
      titleMl: "വഴികാട്ടി",
      badge: activeRoutine
        ? `${stepIdx + 1} / ${activeRoutine.steps.length}`
        : "Routine",
    },
    bots: {
      titleEn: "3D Bots & Talk",
      titleMl: "3D സഹായികൾ",
      badge: "4 Companions",
    },
    builder: {
      titleEn: "AI Builder + Voice",
      titleMl: "AI ബിൽഡർ",
      badge: "Sarvam AI",
    },
    care: {
      titleEn: "Care Circle",
      titleMl: "കെയർ സർക്കിൾ",
      badge: "Privacy Protected",
    },
    map: {
      titleEn: "Print & Kerala Map",
      titleMl: "പ്രിന്റ് & മാപ്പ്",
      badge: "₹5 A4 & Map",
    },
    settings: {
      titleEn: "Settings",
      titleMl: "സെറ്റിംഗുകൾ",
      badge: "Workspace",
    },
    help: {
      titleEn: "Help & Support",
      titleMl: "സഹായം",
      badge: "DISHA 1056",
    },
  };

  const initials = (passport.displayName || "TH")
    .replace(/[^A-Za-z\s]/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map(w => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase() || "TH";

  const selectTab = (next: AppTab) => {
    setTab(next);
    setMobileMenuOpen(false);
    playTapChime();
  };

  const openBotInChat = (botId: BotId) => {
    setChatInitialBot(botId);
    setTab("chat");
    setMobileMenuOpen(false);
  };

  const sidebarContent = (isMobile = false) => (
    <div className="flex flex-col justify-between h-full">
      <div className="p-3.5 flex flex-col gap-3">
        {/* Brand Row */}
        <div className="flex items-center justify-between gap-2 px-1">
          <Link
            href="/"
            className="flex items-center gap-2.5 min-w-0 group"
            title="Return to THANAL Homepage"
          >
            <img
              src="/assets/stitch/logo.png"
              alt="THANAL logo"
              className="w-7 h-7 object-contain shrink-0 rounded"
            />
            {(!sidebarCollapsed || isMobile) && (
              <span className="text-[17px] font-semibold tracking-tight text-[#181C1B] dark:text-[#E6EAE8] truncate">
                THANAL
              </span>
            )}
          </Link>
          {isMobile ? (
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Close navigation"
              className="w-8 h-8 rounded-lg flex items-center justify-center text-[#525B58] dark:text-[#9BA5A1] hover:bg-[#EFF2F0] dark:hover:bg-[#1E2321]"
            >
              <X className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setSidebarCollapsed(c => !c)}
              aria-label="Toggle sidebar"
              className="w-8 h-8 rounded-lg flex items-center justify-center text-[#525B58] dark:text-[#9BA5A1] hover:bg-[#EFF2F0] dark:hover:bg-[#1E2321]"
            >
              {sidebarCollapsed ? (
                <PanelLeftOpen className="w-4 h-4" />
              ) : (
                <PanelLeftClose className="w-4 h-4" />
              )}
            </button>
          )}
        </div>

        {/* New Chat Button (⌘K) */}
        <button
          type="button"
          onClick={() => {
            setChatInitialBot(null);
            setNewChatTrigger(n => n + 1);
            selectTab("chat");
          }}
          className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-white dark:bg-[#111413] border border-[#E2E6E4] dark:border-[#2C3331] text-[#181C1B] dark:text-[#E6EAE8] text-sm font-medium hover:bg-[#EFF2F0] dark:hover:bg-[#1E2321] transition-colors"
        >
          <span className="flex items-center gap-2 min-w-0">
            <PlusSquare className="w-4 h-4 text-[#005F55] dark:text-[#7CD6C8] shrink-0" />
            {(!sidebarCollapsed || isMobile) && (
              <span className="truncate">
                {lang === "ml" ? "പുതിയ ചാറ്റ്" : "New chat"}
              </span>
            )}
          </span>
          {(!sidebarCollapsed || isMobile) && (
            <span className="text-[11px] font-mono text-[#525B58] dark:text-[#9BA5A1]">
              ⌘K
            </span>
          )}
        </button>

        {/* Workspace Module Navigation */}
        <nav aria-label="Workspace modules" className="flex flex-col gap-1 pt-1">
          {navItems.map(item => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => selectTab(item.id)}
                title={item.labelEn}
                className={`flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-sm font-medium text-left transition-colors ${
                  active
                    ? "bg-[#E3F2EF] dark:bg-[#0B4D45] text-[#003D36] dark:text-[#BCECE4]"
                    : "text-[#525B58] dark:text-[#9BA5A1] hover:bg-[#EFF2F0] dark:hover:bg-[#1E2321] hover:text-[#181C1B] dark:hover:text-[#E6EAE8]"
                }`}
              >
                <Icon className="w-[18px] h-[18px] shrink-0" />
                {(!sidebarCollapsed || isMobile) && (
                  <span className="truncate">
                    {lang === "ml" ? item.labelMl : item.labelEn}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* 1-Tap Calm Mode Quick Pill */}
        <div className="pt-2">
          <button
            type="button"
            onClick={() => {
              playCalmBell();
              setCalmOpen(true);
              setMobileMenuOpen(false);
            }}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-[#005F55] dark:bg-[#7CD6C8] text-white dark:text-[#00332D] text-sm font-medium hover:opacity-90 transition-opacity"
          >
            <HeartHandshake className="w-4 h-4 shrink-0" />
            {(!sidebarCollapsed || isMobile) && (
              <span className="truncate">
                {lang === "ml" ? "1-ടാപ്പ് ശാന്തത (C)" : "1-Tap Calm Mode"}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Bottom Utility & Profile Footer */}
      <div className="p-3.5 border-t border-[#E2E6E4] dark:border-[#2C3331] flex flex-col gap-1">
        <button
          type="button"
          onClick={() => toggleTheme?.()}
          className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#525B58] dark:text-[#9BA5A1] hover:bg-[#EFF2F0] dark:hover:bg-[#1E2321] hover:text-[#181C1B] dark:hover:text-[#E6EAE8] transition-colors text-left"
        >
          <Contrast className="w-4 h-4 shrink-0" />
          {(!sidebarCollapsed || isMobile) && (
            <span>
              {theme === "dark" ? "Light appearance" : "Dark appearance"}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => selectTab("help")}
          className={`flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors text-left ${
            tab === "help"
              ? "bg-[#E3F2EF] dark:bg-[#0B4D45] text-[#003D36] dark:text-[#BCECE4]"
              : "text-[#525B58] dark:text-[#9BA5A1] hover:bg-[#EFF2F0] dark:hover:bg-[#1E2321] hover:text-[#181C1B] dark:hover:text-[#E6EAE8]"
          }`}
        >
          <HelpCircle className="w-4 h-4 shrink-0" />
          {(!sidebarCollapsed || isMobile) && <span>Help &amp; support</span>}
        </button>

        <button
          type="button"
          onClick={() => selectTab("settings")}
          className={`flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors text-left ${
            tab === "settings"
              ? "bg-[#E3F2EF] dark:bg-[#0B4D45] text-[#003D36] dark:text-[#BCECE4]"
              : "text-[#525B58] dark:text-[#9BA5A1] hover:bg-[#EFF2F0] dark:hover:bg-[#1E2321] hover:text-[#181C1B] dark:hover:text-[#E6EAE8]"
          }`}
        >
          <SettingsIcon className="w-4 h-4 shrink-0" />
          {(!sidebarCollapsed || isMobile) && <span>Settings</span>}
        </button>

        {/* User Profile Row */}
        <div className="flex items-center gap-2.5 pt-2.5 mt-1 border-t border-[#E2E6E4] dark:border-[#2C3331]">
          <div className="w-8 h-8 rounded-full bg-[#E3F2EF] dark:bg-[#0B4D45] text-[#003D36] dark:text-[#BCECE4] flex items-center justify-center text-xs font-semibold shrink-0">
            {initials}
          </div>
          {(!sidebarCollapsed || isMobile) && (
            <div className="flex flex-col min-w-0">
              <span className="text-xs font-semibold text-[#181C1B] dark:text-[#E6EAE8] truncate">
                {passport.displayName || "Thanal Workspace"}
              </span>
              <span className="text-[11px] text-[#525B58] dark:text-[#9BA5A1] flex items-center gap-1 truncate">
                {effectiveOnline ? (
                  <>
                    <Wifi className="w-3 h-3 text-[#005F55] dark:text-[#7CD6C8]" />
                    <span>Online · Synced</span>
                  </>
                ) : (
                  <>
                    <WifiOff className="w-3 h-3 text-[#BA1A1A]" />
                    <span>Offline Mode</span>
                  </>
                )}
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );

  const faqItems = [
    {
      q: "How does Auto Select pick a companion?",
      a: "When Auto Select is active in THANAL Chat, your message is automatically routed to Aasha for grounding, Neela for step-by-step routines, Kutti for Malayalam/Manglish voice building, or Thanal for Care Circle & QR Passports.",
    },
    {
      q: "How does Malayalam / Manglish Voice Recognition work?",
      a: "Every microphone button uses Sarvam AI saaras:v3 (translit mode), so speaking Malayalam, Manglish, or English converts cleanly into readable text for both Chat and the AI Routine Builder.",
    },
    {
      q: "Can I print Transition Guides and Smart Emergency QR Passports?",
      a: "Yes. Open Print & Kerala Map or Care Circle from the sidebar to generate clean ₹5 A4 printable checklists and privacy-protected PIN QR Care Passports.",
    },
    {
      q: "Does THANAL work offline on the Kochi Water Metro or in BUDS schools?",
      a: "Yes. Saved routines, 1-Tap Calm Mode, Care Passport details, and local trigger logs all work offline and automatically sync to the cloud when connectivity returns.",
    },
  ].filter(
    item =>
      !helpSearch.trim() ||
      item.q.toLowerCase().includes(helpSearch.toLowerCase()) ||
      item.a.toLowerCase().includes(helpSearch.toLowerCase())
  );

  return (
    <div
      className={`min-h-screen flex bg-white dark:bg-[#111413] text-[#181C1B] dark:text-[#E6EAE8] ${
        largeText ? "text-[17px]" : ""
      } ${highContrast ? "contrast-125" : ""}`}
    >
      {/* Desktop Left Sidebar */}
      <aside
        className={`hidden md:flex shrink-0 bg-[#F6F8F7] dark:bg-[#171B1A] border-r border-[#E2E6E4] dark:border-[#2C3331] flex-col sticky top-0 h-screen transition-all duration-200 ${
          sidebarCollapsed ? "w-[72px]" : "w-[264px]"
        }`}
      >
        {sidebarContent(false)}
      </aside>

      {/* Mobile Slide-Out Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 w-[272px] max-w-[85vw] h-full bg-[#F6F8F7] dark:bg-[#171B1A] border-r border-[#E2E6E4] dark:border-[#2C3331]">
            {sidebarContent(true)}
          </aside>
        </div>
      )}

      {/* Main Fluid Workspace */}
      <main className="flex-1 min-w-0 min-h-screen flex flex-col bg-white dark:bg-[#111413]">
        {/* Minimal 56px Top Header */}
        <header className="h-14 px-4 sm:px-6 border-b border-[#E2E6E4] dark:border-[#2C3331] flex items-center justify-between gap-3 shrink-0 sticky top-0 z-20 bg-white/95 dark:bg-[#111413]/95 backdrop-blur-sm">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              className="md:hidden w-9 h-9 rounded-lg flex items-center justify-center text-[#181C1B] dark:text-[#E6EAE8] hover:bg-[#F6F8F7] dark:hover:bg-[#171B1A]"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="text-sm sm:text-base font-semibold text-[#181C1B] dark:text-[#E6EAE8] truncate">
              {lang === "ml" ? pageMeta[tab].titleMl : pageMeta[tab].titleEn}
            </span>
            <span className="hidden sm:inline-flex px-2 py-0.5 rounded bg-[#F6F8F7] dark:bg-[#171B1A] border border-[#E2E6E4] dark:border-[#2C3331] text-xs font-medium text-[#525B58] dark:text-[#9BA5A1]">
              {pageMeta[tab].badge}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleLang}
              className="px-2.5 py-1.5 rounded-lg bg-[#F6F8F7] dark:bg-[#171B1A] border border-[#E2E6E4] dark:border-[#2C3331] text-xs font-medium text-[#181C1B] dark:text-[#E6EAE8] hover:bg-[#EFF2F0] dark:hover:bg-[#1E2321]"
            >
              {lang === "ml" ? "English" : "മലയാളം"}
            </button>

            {tab === "guide" && activeRoutine && (
              <Link
                href={`/print/${activeRoutine.slug}`}
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F6F8F7] dark:bg-[#171B1A] border border-[#E2E6E4] dark:border-[#2C3331] text-xs font-medium text-[#181C1B] dark:text-[#E6EAE8] hover:bg-[#EFF2F0] dark:hover:bg-[#1E2321]"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print A4</span>
              </Link>
            )}

            <AuthControl lang={lang} />
          </div>
        </header>

        {/* ================================================================ */}
        {/* SCREEN 1: THANAL CHAT                                            */}
        {/* ================================================================ */}
        {tab === "chat" && (
          <ThanalBots
            lang={lang}
            mode="chat"
            initialBotId={chatInitialBot}
            newChatTrigger={newChatTrigger}
            autoPlayVoice={autoPlayVoice}
            onOpenCalmMode={() => setCalmOpen(true)}
          />
        )}

        {/* ================================================================ */}
        {/* SCREEN 2: TRANSITION GUIDE                                       */}
        {/* ================================================================ */}
        {tab === "guide" && activeRoutine && (
          <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-6 sm:py-8">
            <div className="max-w-3xl mx-auto flex flex-col gap-6">
              {/* Heading + Routine Switcher */}
              <div className="flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h1 className="text-2xl sm:text-[28px] font-semibold tracking-tight text-[#181C1B] dark:text-[#E6EAE8]">
                      {lang === "ml"
                        ? activeRoutine.nameMl
                        : activeRoutine.nameEn}
                    </h1>
                    <p className="text-sm text-[#525B58] dark:text-[#9BA5A1]">
                      {lang === "ml"
                        ? activeRoutine.nameEn
                        : activeRoutine.nameMl}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setAutoSpeak(a => !a)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                        autoSpeak
                          ? "bg-[#E3F2EF] dark:bg-[#0B4D45] border-[#005F55]/30 text-[#003D36] dark:text-[#BCECE4]"
                          : "bg-[#F6F8F7] dark:bg-[#171B1A] border-[#E2E6E4] dark:border-[#2C3331] text-[#525B58] dark:text-[#9BA5A1]"
                      }`}
                    >
                      {autoSpeak ? "Auto-Voice: On" : "Auto-Voice: Off"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setAutoFlow(f => !f)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                        autoFlow
                          ? "bg-[#005F55] dark:bg-[#7CD6C8] border-transparent text-white dark:text-[#00332D]"
                          : "bg-[#F6F8F7] dark:bg-[#171B1A] border-[#E2E6E4] dark:border-[#2C3331] text-[#525B58] dark:text-[#9BA5A1]"
                      }`}
                    >
                      {autoFlow ? "Auto-Advance: On" : "Auto-Advance"}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const next: NarratorVoice =
                          narratorVoice === "woman" ? "man" : "woman";
                        setNarratorVoice(next);
                        saveNarratorVoice(next);
                        toast.success(
                          next === "woman"
                            ? "Narrator switched to Calm Woman (Lily)"
                            : "Narrator switched to Calm Man (Brian)"
                        );
                      }}
                      className="px-2.5 py-1.5 rounded-lg text-xs font-medium border bg-[#F6F8F7] dark:bg-[#171B1A] border-[#E2E6E4] dark:border-[#2C3331] text-[#181C1B] dark:text-[#E6EAE8] hover:bg-[#EFF2F0] dark:hover:bg-[#1E2321]"
                    >
                      {narratorVoice === "woman"
                        ? "Voice: Calm Woman"
                        : "Voice: Calm Man"}
                    </button>
                  </div>
                </div>

                {/* Routine Pills */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {routines.map(r => (
                    <button
                      key={r.slug}
                      type="button"
                      onClick={() => {
                        setSelectedSlug(r.slug);
                        setStepIdx(0);
                        setCompleted(false);
                        playTapChime();
                      }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                        r.slug === activeRoutine.slug
                          ? "bg-[#E3F2EF] dark:bg-[#0B4D45] text-[#003D36] dark:text-[#BCECE4]"
                          : "bg-[#F6F8F7] dark:bg-[#171B1A] border border-[#E2E6E4] dark:border-[#2C3331] text-[#525B58] dark:text-[#9BA5A1] hover:text-[#181C1B] dark:hover:text-[#E6EAE8]"
                      }`}
                    >
                      {lang === "ml" ? r.nameMl : r.nameEn}
                    </button>
                  ))}
                </div>
              </div>

              {/* Progress Bar */}
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between text-xs font-medium text-[#525B58] dark:text-[#9BA5A1]">
                  <span>
                    {completed
                      ? lang === "ml"
                        ? "എല്ലാ പടികളും പൂർത്തിയായി!"
                        : "All steps completed"
                      : `Step ${stepIdx + 1} of ${activeRoutine.steps.length}`}
                  </span>
                  <span className="font-mono">
                    {Math.round(
                      ((completed ? activeRoutine.steps.length : stepIdx + 1) /
                        activeRoutine.steps.length) *
                        100
                    )}
                    %
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-[#EFF2F0] dark:bg-[#1E2321] overflow-hidden">
                  <div
                    className="h-full bg-[#005F55] dark:bg-[#7CD6C8] transition-all duration-300"
                    style={{
                      width: `${
                        ((completed ? activeRoutine.steps.length : stepIdx + 1) /
                          activeRoutine.steps.length) *
                        100
                      }%`,
                    }}
                  />
                </div>
              </div>

              {/* Active Step Card */}
              <div
                ref={stepCardRef}
                className="p-6 rounded-xl bg-[#F6F8F7] dark:bg-[#171B1A] border border-[#E2E6E4] dark:border-[#2C3331] flex flex-col gap-5"
              >
                {completed ? (
                  <div className="py-6 text-center flex flex-col items-center gap-3">
                    <div className="w-12 h-12 rounded-full bg-[#E3F2EF] dark:bg-[#0B4D45] text-[#005F55] dark:text-[#7CD6C8] flex items-center justify-center">
                      <CheckCircle2 className="w-6 h-6" />
                    </div>
                    <h2 className="text-xl font-semibold">
                      {lang === "ml"
                        ? "വളരെ നന്നായി ചെയ്തു!"
                        : "Well done — routine complete!"}
                    </h2>
                    <p className="text-sm text-[#525B58] dark:text-[#9BA5A1] max-w-md">
                      {lang === "ml"
                        ? "ഓരോ പടിയും ശാന്തമായി പൂർത്തിയാക്കി. ഇനി അല്പം വിശ്രമിക്കാം."
                        : "You completed every step calmly. Take a short rest or start another guide."}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setStepIdx(0);
                        setCompleted(false);
                      }}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#005F55] dark:bg-[#7CD6C8] text-white dark:text-[#00332D] text-sm font-medium"
                    >
                      <RotateCcw className="w-4 h-4" />
                      <span>Start again</span>
                    </button>
                  </div>
                ) : (
                  currentStep && (
                    <>
                      <div className="flex items-start gap-4">
                        {visualMode !== "text-voice" && (
                          <div className="w-12 h-12 rounded-xl bg-white dark:bg-[#111413] border border-[#E2E6E4] dark:border-[#2C3331] text-[#005F55] dark:text-[#7CD6C8] flex items-center justify-center shrink-0">
                            <StepIcon
                              icon={currentStep.icon}
                              className="w-6 h-6"
                            />
                          </div>
                        )}
                        <div className="flex-1 min-w-0">
                          <span className="text-xs font-medium text-[#005F55] dark:text-[#7CD6C8]">
                            {lang === "ml"
                              ? `ഇപ്പോൾ · പടി ${stepIdx + 1}`
                              : `Now · Step ${stepIdx + 1}`}
                          </span>
                          <h2
                            className={`font-semibold text-[#181C1B] dark:text-[#E6EAE8] mt-0.5 ${
                              visualMode === "large-buttons"
                                ? "text-2xl"
                                : "text-xl"
                            }`}
                          >
                            {lang === "ml"
                              ? currentStep.titleMl
                              : currentStep.titleEn}
                          </h2>
                          <p className="text-sm text-[#525B58] dark:text-[#9BA5A1] mt-1">
                            {lang === "ml"
                              ? currentStep.titleEn
                              : currentStep.titleMl}
                          </p>
                        </div>
                      </div>

                      {/* Gentle Transition Cue */}
                      <div className="p-3.5 rounded-lg bg-white dark:bg-[#111413] border border-[#E2E6E4] dark:border-[#2C3331] text-sm text-[#525B58] dark:text-[#9BA5A1]">
                        <span className="font-medium text-[#181C1B] dark:text-[#E6EAE8]">
                          {lang === "ml" ? "സൂചന: " : "Gentle cue: "}
                        </span>
                        {lang === "ml"
                          ? currentStep.transitionWarningMl
                          : currentStep.transitionWarningEn}
                      </div>

                      {/* First -> Then Preview */}
                      {activeRoutine.steps[stepIdx + 1] && (
                        <div className="flex items-center gap-2 text-xs text-[#525B58] dark:text-[#9BA5A1]">
                          <span className="px-2 py-0.5 rounded bg-[#E3F2EF] dark:bg-[#0B4D45] text-[#003D36] dark:text-[#BCECE4] font-medium">
                            {lang === "ml" ? "അടുത്തത്" : "Next"}
                          </span>
                          <span className="truncate">
                            {lang === "ml"
                              ? activeRoutine.steps[stepIdx + 1].titleMl
                              : activeRoutine.steps[stepIdx + 1].titleEn}
                          </span>
                        </div>
                      )}

                      {/* Action Row matching Stitch Transition Guide */}
                      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={stepIdx === 0}
                            onClick={() => {
                              setStepIdx(i => Math.max(0, i - 1));
                              setCompleted(false);
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white dark:bg-[#111413] border border-[#E2E6E4] dark:border-[#2C3331] text-sm font-medium disabled:opacity-40"
                          >
                            <ArrowLeft className="w-4 h-4" />
                            <span>Back</span>
                          </button>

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
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white dark:bg-[#111413] border border-[#E2E6E4] dark:border-[#2C3331] text-sm font-medium hover:bg-[#EFF2F0] dark:hover:bg-[#1E2321]"
                          >
                            <Volume2 className="w-4 h-4 text-[#005F55] dark:text-[#7CD6C8]" />
                            <span>{lang === "ml" ? "കേൾക്കാം" : "Speak"}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => openBotInChat("neela")}
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white dark:bg-[#111413] border border-[#E2E6E4] dark:border-[#2C3331] text-sm font-medium hover:bg-[#EFF2F0] dark:hover:bg-[#1E2321]"
                          >
                            <img
                              src="/assets/stitch/neela.png"
                              alt="Neela"
                              className="w-4 h-4 rounded-full object-cover"
                            />
                            <span>Ask Neela</span>
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={handleNextStep}
                          className={`inline-flex items-center gap-2 rounded-lg bg-[#005F55] dark:bg-[#7CD6C8] text-white dark:text-[#00332D] font-medium hover:opacity-90 transition-opacity ${
                            visualMode === "large-buttons"
                              ? "px-6 py-3 text-base"
                              : "px-4 py-2 text-sm"
                          }`}
                        >
                          <span>
                            {stepIdx === activeRoutine.steps.length - 1
                              ? lang === "ml"
                                ? "പൂർത്തിയാക്കാം"
                                : "Finish routine"
                              : lang === "ml"
                                ? "അടുത്ത പടി"
                                : "Next step"}
                          </span>
                          <ArrowRight className="w-4 h-4" />
                        </button>
                      </div>
                    </>
                  )
                )}
              </div>

              {/* Clean Checklist of All Steps */}
              <div className="rounded-xl border border-[#E2E6E4] dark:border-[#2C3331] divide-y divide-[#E2E6E4] dark:divide-[#2C3331]">
                {activeRoutine.steps.map((s, idx) => {
                  const isCurrent = !completed && idx === stepIdx;
                  const isDone = completed || idx < stepIdx;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => {
                        setStepIdx(idx);
                        setCompleted(false);
                      }}
                      className={`w-full p-3.5 flex items-center justify-between gap-3 text-left transition-colors ${
                        isCurrent
                          ? "bg-[#E3F2EF]/60 dark:bg-[#0B4D45]/40"
                          : "hover:bg-[#F6F8F7] dark:hover:bg-[#171B1A]"
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`w-6 h-6 rounded-full text-xs font-mono flex items-center justify-center shrink-0 ${
                            isDone
                              ? "bg-[#005F55] dark:bg-[#7CD6C8] text-white dark:text-[#00332D]"
                              : isCurrent
                                ? "border-2 border-[#005F55] dark:border-[#7CD6C8] text-[#005F55] dark:text-[#7CD6C8]"
                                : "bg-[#EFF2F0] dark:bg-[#1E2321] text-[#525B58] dark:text-[#9BA5A1]"
                          }`}
                        >
                          {idx + 1}
                        </span>
                        <span className="text-sm font-medium text-[#181C1B] dark:text-[#E6EAE8] truncate">
                          {lang === "ml" ? s.titleMl : s.titleEn}
                        </span>
                      </div>
                      <span className="text-xs text-[#525B58] dark:text-[#9BA5A1] shrink-0">
                        {isDone ? "Done" : isCurrent ? "Active" : "Up next"}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Open-Source Interactive Extensions (inkjs Social Story + MediaPipe/MindAR Calm Vision) */}
              <div className="flex flex-col gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setGuideSubTool(prev =>
                        prev === "story" ? "none" : "story"
                      )
                    }
                    className={`px-3.5 py-2 rounded-lg text-xs font-medium border transition-colors ${
                      guideSubTool === "story"
                        ? "bg-[#E3F2EF] dark:bg-[#0B4D45] border-[#005F55]/30 text-[#003D36] dark:text-[#BCECE4]"
                        : "bg-[#F6F8F7] dark:bg-[#171B1A] border-[#E2E6E4] dark:border-[#2C3331] text-[#181C1B] dark:text-[#E6EAE8]"
                    }`}
                  >
                    Interactive Social Story (inkjs)
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setGuideSubTool(prev =>
                        prev === "vision" ? "none" : "vision"
                      )
                    }
                    className={`px-3.5 py-2 rounded-lg text-xs font-medium border transition-colors ${
                      guideSubTool === "vision"
                        ? "bg-[#E3F2EF] dark:bg-[#0B4D45] border-[#005F55]/30 text-[#003D36] dark:text-[#BCECE4]"
                        : "bg-[#F6F8F7] dark:bg-[#171B1A] border-[#E2E6E4] dark:border-[#2C3331] text-[#181C1B] dark:text-[#E6EAE8]"
                    }`}
                  >
                    Calm Vision &amp; AR Card Tools (MediaPipe + MindAR)
                  </button>
                </div>

                {guideSubTool === "story" && (
                  <div className="rounded-xl border border-[#E2E6E4] dark:border-[#2C3331] p-4 bg-[#F6F8F7] dark:bg-[#171B1A]">
                    <SocialStoryCoach lang={lang} />
                  </div>
                )}

                {guideSubTool === "vision" && (
                  <div className="rounded-xl border border-[#E2E6E4] dark:border-[#2C3331] p-4 bg-[#F6F8F7] dark:bg-[#171B1A]">
                    <CalmVisionTools
                      lang={lang}
                      onTriggerCalmMode={() => setCalmOpen(true)}
                    />
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ================================================================ */}
        {/* SCREEN 3: 3D BOTS & TALK                                         */}
        {/* ================================================================ */}
        {tab === "bots" && (
          <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-6 sm:py-8">
            <ThanalBots
              lang={lang}
              mode="studio"
              onOpenInChat={openBotInChat}
              onOpenCalmMode={() => setCalmOpen(true)}
            />
          </div>
        )}

        {/* ================================================================ */}
        {/* SCREEN 4: AI BUILDER + VOICE (Sarvam AI saaras:v3 + Routine AI)  */}
        {/* ================================================================ */}
        {tab === "builder" && (
          <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-6 sm:py-8">
            <div className="max-w-2xl mx-auto flex flex-col gap-6">
              <div>
                <h1 className="text-2xl sm:text-[28px] font-semibold tracking-tight text-[#181C1B] dark:text-[#E6EAE8]">
                  {lang === "ml"
                    ? "മലയാളം വോയിസ് AI റൂട്ടീൻ ബിൽഡർ"
                    : "AI Builder + Voice"}
                </h1>
                <p className="text-sm text-[#525B58] dark:text-[#9BA5A1] mt-1">
                  {lang === "ml"
                    ? "മലയാളത്തിലോ മംഗ്ലീഷിലോ ഇംഗ്ലീഷിലോ സംസാരിക്കൂ — Sarvam AI അത് വ്യക്തമായി എഴുതി ചെറിയ പടികളാക്കും."
                    : "Speak naturally in Malayalam, Manglish, or English. Sarvam AI transcribes your voice and builds a calm visual routine."}
                </p>
              </div>

              <form
                onSubmit={handleGenerateRoutine}
                className="p-5 sm:p-6 rounded-xl bg-[#F6F8F7] dark:bg-[#171B1A] border border-[#E2E6E4] dark:border-[#2C3331] flex flex-col gap-4"
              >
                {/* Context Selector */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: "transit", label: "Transit / Travel" },
                      { id: "school", label: "School / BUDS" },
                      { id: "clinic", label: "Hospital / Clinic" },
                      { id: "home", label: "Home / Daily" },
                    ] as { id: RoutineContext; label: string }[]
                  ).map(c => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setAiContext(c.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                        aiContext === c.id
                          ? "bg-[#E3F2EF] dark:bg-[#0B4D45] text-[#003D36] dark:text-[#BCECE4]"
                          : "bg-white dark:bg-[#111413] border border-[#E2E6E4] dark:border-[#2C3331] text-[#525B58] dark:text-[#9BA5A1]"
                      }`}
                    >
                      {c.label}
                    </button>
                  ))}
                </div>

                {/* Sarvam AI Direct Voice Dictation */}
                <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-lg bg-white dark:bg-[#111413] border border-[#E2E6E4] dark:border-[#2C3331]">
                  <div className="flex items-center gap-2.5">
                    <img
                      src="/assets/stitch/kutti.png"
                      alt="Kutti"
                      className="w-8 h-8 rounded-full object-cover border border-[#E2E6E4] dark:border-[#2C3331]"
                    />
                    <div>
                      <p className="text-xs font-semibold text-[#181C1B] dark:text-[#E6EAE8]">
                        Speak with Kutti · Sarvam AI
                      </p>
                      <p className="text-[11px] text-[#525B58] dark:text-[#9BA5A1]">
                        Malayalam → Manglish or English automatically
                      </p>
                    </div>
                  </div>
                  <VoiceDictationButton
                    lang={lang}
                    onTranscript={text =>
                      setAiPrompt(prev => (prev ? `${prev} ${text}` : text))
                    }
                  />
                </div>

                {/* Prompt Input */}
                <textarea
                  rows={4}
                  value={aiPrompt}
                  onChange={e => setAiPrompt(e.target.value)}
                  placeholder={
                    lang === "ml"
                      ? 'ഉദാഹരണം: "Naale schoolil sports day undu. Prepare cheyyanam."'
                      : 'Example: "Naale schoolil sports day undu. Prepare cheyyanam." or "Dental checkup tomorrow morning"'
                  }
                  className="w-full rounded-lg bg-white dark:bg-[#111413] border border-[#E2E6E4] dark:border-[#2C3331] p-3.5 text-sm text-[#181C1B] dark:text-[#E6EAE8] placeholder:text-[#525B58] dark:placeholder:text-[#9BA5A1] focus:outline-none focus:border-[#005F55] dark:focus:border-[#7CD6C8]"
                  required
                />

                {/* Quick Example Chips */}
                <div className="flex flex-wrap gap-1.5">
                  {[
                    "Naale schoolil sports day undu. Prepare cheyyanam.",
                    "Kochi Water Metro trip from Vyttila to Kakkanad",
                    "Morning dental checkup at Ernakulam clinic",
                  ].map(example => (
                    <button
                      key={example}
                      type="button"
                      onClick={() => setAiPrompt(example)}
                      className="text-xs px-2.5 py-1 rounded-md bg-white dark:bg-[#111413] border border-[#E2E6E4] dark:border-[#2C3331] text-[#525B58] dark:text-[#9BA5A1] hover:text-[#181C1B] dark:hover:text-[#E6EAE8]"
                    >
                      {example}
                    </button>
                  ))}
                </div>

                <div className="flex items-center justify-end pt-1">
                  <button
                    type="submit"
                    disabled={generateMutation.isPending || !aiPrompt.trim()}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#005F55] dark:bg-[#7CD6C8] text-white dark:text-[#00332D] text-sm font-medium hover:opacity-90 disabled:opacity-40"
                  >
                    {generateMutation.isPending ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Sparkles className="w-4 h-4" />
                    )}
                    <span>
                      {generateMutation.isPending
                        ? "Building steps..."
                        : lang === "ml"
                          ? "റൂട്ടീൻ തയ്യാറാക്കാം"
                          : "Generate visual routine"}
                    </span>
                  </button>
                </div>
              </form>

              {/* Saved Custom Routines */}
              <div className="flex flex-col gap-2">
                <h2 className="text-sm font-semibold text-[#181C1B] dark:text-[#E6EAE8]">
                  Saved routines ({routines.length})
                </h2>
                <div className="rounded-xl border border-[#E2E6E4] dark:border-[#2C3331] divide-y divide-[#E2E6E4] dark:divide-[#2C3331]">
                  {routines.map(r => (
                    <div
                      key={r.slug}
                      className="p-3.5 flex items-center justify-between gap-3"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedSlug(r.slug);
                          setStepIdx(0);
                          setCompleted(false);
                          setTab("guide");
                        }}
                        className="text-left min-w-0 flex-1"
                      >
                        <p className="text-sm font-medium text-[#181C1B] dark:text-[#E6EAE8] truncate">
                          {lang === "ml" ? r.nameMl : r.nameEn}
                        </p>
                        <p className="text-xs text-[#525B58] dark:text-[#9BA5A1]">
                          {r.steps.length} steps · {r.context}
                        </p>
                      </button>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <Link
                          href={`/print/${r.slug}`}
                          className="p-2 rounded-lg text-[#525B58] dark:text-[#9BA5A1] hover:bg-[#F6F8F7] dark:hover:bg-[#171B1A]"
                          title="Print A4 card"
                        >
                          <Printer className="w-4 h-4" />
                        </Link>
                        {r.createdBy !== "preset" && (
                          <button
                            type="button"
                            onClick={() =>
                              deleteRoutineMutation.mutate({ slug: r.slug })
                            }
                            className="p-2 rounded-lg text-[#525B58] hover:text-[#BA1A1A] hover:bg-[#F6F8F7] dark:hover:bg-[#171B1A]"
                            title="Delete routine"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ================================================================ */}
        {/* SCREEN 5: CARE CIRCLE (Passport, Handoff, Triggers, Smart QR)    */}
        {/* ================================================================ */}
        {tab === "care" && (
          <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-6 sm:py-8">
            <div className="max-w-5xl mx-auto flex flex-col gap-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="text-2xl sm:text-[28px] font-semibold tracking-tight text-[#181C1B] dark:text-[#E6EAE8]">
                    {lang === "ml"
                      ? "കെയർ സർക്കിൾ & എമർജൻസി QR പാസ്‌പോർട്ട്"
                      : "Care Circle & Living Care Passport"}
                  </h1>
                  <p className="text-sm text-[#525B58] dark:text-[#9BA5A1] mt-0.5">
                    {lang === "ml"
                      ? "കുടുംബാംഗങ്ങൾക്കും അധ്യാപകർക്കും സുരക്ഷിതമായി വിവരങ്ങൾ പങ്കിടാം."
                      : "Keep family, BUDS teachers, and helpers aligned with privacy-protected preferences."}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(handoffMessage);
                    toast.success("Care Handoff note copied!");
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#005F55] dark:bg-[#7CD6C8] text-white dark:text-[#00332D] text-sm font-medium"
                >
                  <Copy className="w-4 h-4" />
                  <span>Copy WhatsApp Handoff</span>
                </button>
              </div>

              {/* Observation-based Trigger Intelligence Banner */}
              {triggerInsight && (
                <div className="p-4 rounded-xl bg-[#E3F2EF] dark:bg-[#0B4D45] text-[#003D36] dark:text-[#BCECE4] flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <Sparkles className="w-5 h-5 shrink-0 mt-0.5" />
                    <div>
                      <p className="text-sm font-semibold">
                        Observation-based Insight ({triggerInsight.totalLogs}{" "}
                        recorded notes)
                      </p>
                      <p className="text-xs opacity-90 mt-0.5">
                        “{triggerInsight.topCalmer}” was reported helpful{" "}
                        {triggerInsight.topCalmerCount} time(s), especially when
                        “{triggerInsight.topTrigger}” occurred. Based strictly on
                        caregiver observations, not medical diagnosis.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                {/* Left Column: Living Care Passport Editor + Trigger Logger */}
                <div className="lg:col-span-6 flex flex-col gap-5">
                  <section className="p-5 rounded-xl bg-[#F6F8F7] dark:bg-[#171B1A] border border-[#E2E6E4] dark:border-[#2C3331] flex flex-col gap-3.5">
                    <div className="flex items-center justify-between">
                      <h2 className="text-base font-semibold">
                        Living Care Passport
                      </h2>
                      <button
                        type="button"
                        disabled={savePassportMutation.isPending}
                        onClick={() => savePassportMutation.mutate(passport)}
                        className="px-3 py-1.5 rounded-lg bg-[#005F55] dark:bg-[#7CD6C8] text-white dark:text-[#00332D] text-xs font-medium"
                      >
                        {savePassportMutation.isPending ? "Saving..." : "Save"}
                      </button>
                    </div>

                    <label className="flex flex-col gap-1">
                      <span className="text-xs font-medium text-[#525B58] dark:text-[#9BA5A1]">
                        Display Name
                      </span>
                      <input
                        type="text"
                        value={passport.displayName}
                        onChange={e =>
                          setPassport({ ...passport, displayName: e.target.value })
                        }
                        className="rounded-lg bg-white dark:bg-[#111413] border border-[#E2E6E4] dark:border-[#2C3331] px-3 py-2 text-sm"
                      />
                    </label>

                    <label className="flex flex-col gap-1">
                      <span className="text-xs font-medium text-[#525B58] dark:text-[#9BA5A1]">
                        Communication Style (English)
                      </span>
                      <input
                        type="text"
                        value={passport.communicationStyleEn}
                        onChange={e =>
                          setPassport({
                            ...passport,
                            communicationStyleEn: e.target.value,
                          })
                        }
                        className="rounded-lg bg-white dark:bg-[#111413] border border-[#E2E6E4] dark:border-[#2C3331] px-3 py-2 text-sm"
                      />
                    </label>

                    <label className="flex flex-col gap-1">
                      <span className="text-xs font-medium text-[#525B58] dark:text-[#9BA5A1]">
                        Communication Style (മലയാളം)
                      </span>
                      <input
                        type="text"
                        value={passport.communicationStyleMl}
                        onChange={e =>
                          setPassport({
                            ...passport,
                            communicationStyleMl: e.target.value,
                          })
                        }
                        className="rounded-lg bg-white dark:bg-[#111413] border border-[#E2E6E4] dark:border-[#2C3331] px-3 py-2 text-sm"
                      />
                    </label>

                    <label className="flex flex-col gap-1">
                      <span className="text-xs font-medium text-[#525B58] dark:text-[#9BA5A1]">
                        Emergency Caregiver Contact
                      </span>
                      <input
                        type="text"
                        value={passport.emergencyContact}
                        onChange={e =>
                          setPassport({
                            ...passport,
                            emergencyContact: e.target.value,
                          })
                        }
                        className="rounded-lg bg-white dark:bg-[#111413] border border-[#E2E6E4] dark:border-[#2C3331] px-3 py-2 text-sm"
                      />
                    </label>
                  </section>

                  {/* Quick Trigger & Calmer Observation Logger */}
                  <form
                    onSubmit={handleAddTriggerLog}
                    className="p-5 rounded-xl bg-[#F6F8F7] dark:bg-[#171B1A] border border-[#E2E6E4] dark:border-[#2C3331] flex flex-col gap-3.5"
                  >
                    <h2 className="text-base font-semibold">
                      Log Trigger &amp; Helpful Response
                    </h2>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <label className="flex flex-col gap-1">
                        <span className="text-xs font-medium text-[#525B58] dark:text-[#9BA5A1]">
                          Trigger observed
                        </span>
                        <select
                          value={triggerChoice}
                          onChange={e => setTriggerChoice(e.target.value)}
                          className="rounded-lg bg-white dark:bg-[#111413] border border-[#E2E6E4] dark:border-[#2C3331] px-3 py-2 text-sm"
                        >
                          {TRIGGER_OPTIONS.map(o => (
                            <option key={o.en} value={o.en}>
                              {lang === "ml" ? o.ml : o.en}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="flex flex-col gap-1">
                        <span className="text-xs font-medium text-[#525B58] dark:text-[#9BA5A1]">
                          What helped calm
                        </span>
                        <select
                          value={calmerChoice}
                          onChange={e => setCalmerChoice(e.target.value)}
                          className="rounded-lg bg-white dark:bg-[#111413] border border-[#E2E6E4] dark:border-[#2C3331] px-3 py-2 text-sm"
                        >
                          {CALMER_OPTIONS.map(o => (
                            <option key={o.en} value={o.en}>
                              {lang === "ml" ? o.ml : o.en}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <select
                        value={logContext}
                        onChange={e =>
                          setLogContext(e.target.value as RoutineContext)
                        }
                        className="rounded-lg bg-white dark:bg-[#111413] border border-[#E2E6E4] dark:border-[#2C3331] px-3 py-2 text-sm"
                      >
                        <option value="school">School / BUDS</option>
                        <option value="transit">Transit</option>
                        <option value="clinic">Clinic</option>
                        <option value="home">Home</option>
                      </select>
                      <input
                        type="text"
                        value={loggedBy}
                        onChange={e => setLoggedBy(e.target.value)}
                        placeholder="Logged by (e.g. Mother)"
                        className="rounded-lg bg-white dark:bg-[#111413] border border-[#E2E6E4] dark:border-[#2C3331] px-3 py-2 text-sm"
                      />
                    </div>

                    <input
                      type="text"
                      value={logNote}
                      onChange={e => setLogNote(e.target.value)}
                      placeholder="Short caregiver note (optional)..."
                      className="rounded-lg bg-white dark:bg-[#111413] border border-[#E2E6E4] dark:border-[#2C3331] px-3 py-2 text-sm"
                    />

                    <button
                      type="submit"
                      disabled={addLogMutation.isPending}
                      className="self-start px-4 py-2 rounded-lg bg-[#005F55] dark:bg-[#7CD6C8] text-white dark:text-[#00332D] text-sm font-medium"
                    >
                      {addLogMutation.isPending
                        ? "Saving..."
                        : "Save observation"}
                    </button>

                    {logs.length > 0 && (
                      <div className="pt-2 border-t border-[#E2E6E4] dark:border-[#2C3331] flex flex-col gap-2 max-h-56 overflow-y-auto">
                        {logs.slice(0, 6).map((l, idx) => (
                          <div
                            key={idx}
                            className="p-2.5 rounded-lg bg-white dark:bg-[#111413] border border-[#E2E6E4] dark:border-[#2C3331] text-xs"
                          >
                            <div className="flex items-center justify-between font-medium">
                              <span>
                                {l.triggerTag} → {l.calmerTag}
                              </span>
                              <span className="text-[#525B58] dark:text-[#9BA5A1]">
                                {l.loggedBy}
                              </span>
                            </div>
                            {l.note && (
                              <p className="text-[#525B58] dark:text-[#9BA5A1] mt-0.5">
                                {l.note}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </form>
                </div>

                {/* Right Column: Smart Emergency QR Care Passport + Live QR Scanner */}
                <div className="lg:col-span-6 flex flex-col gap-5">
                  <div className="rounded-xl border border-[#E2E6E4] dark:border-[#2C3331] bg-[#F6F8F7] dark:bg-[#171B1A] p-1">
                    <SmartQrPassportPanel
                      lang={lang}
                      passport={passport}
                      topTriggers={topTriggers}
                      topCalmers={topCalmers}
                    />
                  </div>
                  <div className="rounded-xl border border-[#E2E6E4] dark:border-[#2C3331] bg-[#F6F8F7] dark:bg-[#171B1A] p-4">
                    <QrPassportScanner lang={lang} />
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ================================================================ */}
        {/* SCREEN 6: PRINT & KERALA MAP                                     */}
        {/* ================================================================ */}
        {tab === "map" && (
          <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-6 sm:py-8">
            <div className="max-w-5xl mx-auto flex flex-col gap-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="text-2xl sm:text-[28px] font-semibold tracking-tight text-[#181C1B] dark:text-[#E6EAE8]">
                    {lang === "ml"
                      ? "കേരള സഹായ കേന്ദ്രങ്ങളും A4 പ്രിന്റ് കാർഡുകളും"
                      : "Kerala support & resource map"}
                  </h1>
                  <p className="text-sm text-[#525B58] dark:text-[#9BA5A1]">
                    {lang === "ml"
                      ? "BUDS സ്കൂളുകൾ, DEIC, NISH കേന്ദ്രങ്ങളും ₹5 A4 പ്രിന്റ് കാർഡുകളും."
                      : "Local BUDS schools, DEIC clinics, NISH centers, and ₹5 printable A4 routine strips."}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  {(
                    [
                      { id: "all", label: "All Kerala" },
                      { id: "kochi", label: "Kochi" },
                      { id: "tvm", label: "Thiruvananthapuram" },
                    ] as const
                  ).map(d => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => setMapDistrictFilter(d.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
                        mapDistrictFilter === d.id
                          ? "bg-[#E3F2EF] dark:bg-[#0B4D45] text-[#003D36] dark:text-[#BCECE4]"
                          : "bg-[#F6F8F7] dark:bg-[#171B1A] border border-[#E2E6E4] dark:border-[#2C3331] text-[#525B58] dark:text-[#9BA5A1]"
                      }`}
                    >
                      {d.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Live OpenStreetMap Kerala Support Map */}
              <div className="rounded-xl border border-[#E2E6E4] dark:border-[#2C3331] overflow-hidden bg-[#F6F8F7] dark:bg-[#171B1A] p-4">
                <KeralaSupportMap lang={lang} />
              </div>

              {/* Printable A4 Cards & Cloud Archive */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {routines.slice(0, 4).map(r => (
                  <div
                    key={r.slug}
                    className="p-4 rounded-xl bg-[#F6F8F7] dark:bg-[#171B1A] border border-[#E2E6E4] dark:border-[#2C3331] flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#181C1B] dark:text-[#E6EAE8] truncate">
                        {lang === "ml" ? r.nameMl : r.nameEn}
                      </p>
                      <p className="text-xs text-[#525B58] dark:text-[#9BA5A1]">
                        Formatted for ₹5 A4 paper + QR voice code
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        disabled={saveArchiveMutation.isPending}
                        onClick={() =>
                          saveArchiveMutation.mutate({
                            titleEn: r.nameEn,
                            titleMl: r.nameMl,
                            routineSlug: r.slug,
                            steps: r.steps,
                            displayName: passport.displayName,
                            communicationStyleEn: passport.communicationStyleEn,
                            communicationStyleMl: passport.communicationStyleMl,
                            emergencyContact: passport.emergencyContact,
                          })
                        }
                        title="Save to Cloud Archive"
                        className="p-2 rounded-lg bg-white dark:bg-[#111413] border border-[#E2E6E4] dark:border-[#2C3331] text-[#005F55] dark:text-[#7CD6C8]"
                      >
                        <CloudUpload className="w-4 h-4" />
                      </button>
                      <Link
                        href={`/print/${r.slug}`}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#005F55] dark:bg-[#7CD6C8] text-white dark:text-[#00332D] text-xs font-medium"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        <span>Print A4</span>
                      </Link>
                    </div>
                  </div>
                ))}
              </div>

              {archiveQuery.data && archiveQuery.data.length > 0 && (
                <div className="rounded-xl border border-[#E2E6E4] dark:border-[#2C3331] p-4 flex flex-col gap-2">
                  <h2 className="text-sm font-semibold">
                    Cloud-Archived Printable Cards
                  </h2>
                  <div className="flex flex-wrap gap-2">
                    {archiveQuery.data.slice(0, 6).map(card => (
                      <a
                        key={card.id}
                        href={card.publicUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F6F8F7] dark:bg-[#171B1A] border border-[#E2E6E4] dark:border-[#2C3331] text-xs font-medium text-[#005F55] dark:text-[#7CD6C8] hover:underline"
                      >
                        <span>{card.titleEn}</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ================================================================ */}
        {/* SCREEN 7: SETTINGS (Theme, Sensory Comfort, Offline Demo, Voice) */}
        {/* ================================================================ */}
        {tab === "settings" && (
          <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-6 sm:py-8">
            <div className="max-w-[760px] mx-auto flex flex-col gap-6">
              <div>
                <h1 className="text-2xl sm:text-[28px] font-semibold tracking-tight text-[#181C1B] dark:text-[#E6EAE8]">
                  Workspace &amp; companion preferences
                </h1>
                <p className="text-sm text-[#525B58] dark:text-[#9BA5A1] mt-1">
                  Manage your calm reading preferences, voice defaults, sensory
                  adaptations, and offline mode.
                </p>
              </div>

              {/* Appearance & Reading Comfort */}
              <section className="flex flex-col gap-3">
                <h2 className="text-base font-semibold">
                  Appearance &amp; sensory comfort
                </h2>
                <div className="rounded-xl bg-[#F6F8F7] dark:bg-[#171B1A] border border-[#E2E6E4] dark:border-[#2C3331] divide-y divide-[#E2E6E4] dark:divide-[#2C3331]">
                  <div className="p-4 flex items-center justify-between gap-4 flex-wrap">
                    <div>
                      <span className="block text-sm font-medium">Theme</span>
                      <span className="block text-xs text-[#525B58] dark:text-[#9BA5A1]">
                        Choose crisp light paper or low-glare dark charcoal.
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleTheme?.()}
                      className="px-3.5 py-1.5 rounded-lg bg-[#E3F2EF] dark:bg-[#0B4D45] text-[#003D36] dark:text-[#BCECE4] text-xs font-medium"
                    >
                      Current: {theme === "dark" ? "Dark" : "Light"} (Switch)
                    </button>
                  </div>

                  <div className="p-4 flex items-center justify-between gap-4 flex-wrap">
                    <div>
                      <span className="block text-sm font-medium">
                        Adaptive Visual Routine Mode
                      </span>
                      <span className="block text-xs text-[#525B58] dark:text-[#9BA5A1]">
                        Choose how Transition Guide steps are presented.
                      </span>
                    </div>
                    <select
                      value={visualMode}
                      onChange={e =>
                        setVisualMode(
                          e.target.value as "icons" | "text-voice" | "large-buttons"
                        )
                      }
                      className="rounded-lg bg-white dark:bg-[#111413] border border-[#E2E6E4] dark:border-[#2C3331] px-3 py-1.5 text-xs"
                    >
                      <option value="icons">Pictures &amp; Icons</option>
                      <option value="text-voice">Text &amp; Voice Only</option>
                      <option value="large-buttons">Large-Button Mode</option>
                    </select>
                  </div>

                  <label className="p-4 flex items-center justify-between gap-4 cursor-pointer">
                    <div>
                      <span className="block text-sm font-medium">
                        Reduce motion
                      </span>
                      <span className="block text-xs text-[#525B58] dark:text-[#9BA5A1]">
                        Keep transitions minimal across chats and Transition Guide.
                      </span>
                    </div>
                    <input
                      type="checkbox"
                      checked={reducedMotion}
                      onChange={toggleReducedMotion}
                      className="w-4 h-4 accent-[#005F55]"
                    />
                  </label>

                  <label className="p-4 flex items-center justify-between gap-4 cursor-pointer">
                    <div>
                      <span className="block text-sm font-medium">
                        Large text
                      </span>
                      <span className="block text-xs text-[#525B58] dark:text-[#9BA5A1]">
                        Increase body font size for easier reading.
                      </span>
                    </div>
                    <input
                      type="checkbox"
                      checked={largeText}
                      onChange={() => setLargeText(v => !v)}
                      className="w-4 h-4 accent-[#005F55]"
                    />
                  </label>

                  <label className="p-4 flex items-center justify-between gap-4 cursor-pointer">
                    <div>
                      <span className="block text-sm font-medium">
                        High contrast
                      </span>
                      <span className="block text-xs text-[#525B58] dark:text-[#9BA5A1]">
                        Boost visual contrast for bright outdoor glare.
                      </span>
                    </div>
                    <input
                      type="checkbox"
                      checked={highContrast}
                      onChange={() => setHighContrast(v => !v)}
                      className="w-4 h-4 accent-[#005F55]"
                    />
                  </label>
                </div>
              </section>

              {/* Companions & Voice */}
              <section className="flex flex-col gap-3">
                <h2 className="text-base font-semibold">
                  Companions, voice &amp; offline demo
                </h2>
                <div className="rounded-xl bg-[#F6F8F7] dark:bg-[#171B1A] border border-[#E2E6E4] dark:border-[#2C3331] divide-y divide-[#E2E6E4] dark:divide-[#2C3331]">
                  <div className="p-4 flex items-center justify-between gap-4 flex-wrap">
                    <div>
                      <span className="block text-sm font-medium">
                        App-wide Calm Narrator Voice (non-bot regions)
                      </span>
                      <span className="block text-xs text-[#525B58] dark:text-[#9BA5A1]">
                        Used for Transition Guide, 1-Tap Calm Mode, Care Passport, and Social Stories. The 4 bots keep their own exact cloned voices.
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="flex items-center gap-1 bg-white dark:bg-[#111413] p-1 rounded-lg border border-[#E2E6E4] dark:border-[#2C3331]">
                        <button
                          type="button"
                          onClick={() => {
                            setNarratorVoice("woman");
                            saveNarratorVoice("woman");
                          }}
                          className={`px-2.5 py-1 rounded text-xs font-medium ${
                            narratorVoice === "woman"
                              ? "bg-[#E3F2EF] dark:bg-[#0B4D45] text-[#003D36] dark:text-[#BCECE4]"
                              : "text-[#525B58] dark:text-[#9BA5A1]"
                          }`}
                        >
                          Calm Woman (Lily)
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setNarratorVoice("man");
                            saveNarratorVoice("man");
                          }}
                          className={`px-2.5 py-1 rounded text-xs font-medium ${
                            narratorVoice === "man"
                              ? "bg-[#E3F2EF] dark:bg-[#0B4D45] text-[#003D36] dark:text-[#BCECE4]"
                              : "text-[#525B58] dark:text-[#9BA5A1]"
                          }`}
                        >
                          Calm Man (Brian)
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          speakText(
                            lang === "ml"
                              ? "നമസ്കാരം, ഞാൻ തണൽ. നമുക്ക് പതുക്കെ ശ്വസിക്കാം, ഒരു സമയം ഒരു പടി മാത്രം."
                              : "Namaskaram. Take one slow breath, you are safe and we will go one calm step at a time.",
                            lang,
                            narratorVoice
                          )
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#005F55] dark:bg-[#7CD6C8] text-white dark:text-[#00332D] text-xs font-medium"
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                        <span>Test</span>
                      </button>
                    </div>
                  </div>

                  <label className="p-4 flex items-center justify-between gap-4 cursor-pointer">
                    <div>
                      <span className="block text-sm font-medium">
                        Auto-play ElevenLabs voice replies
                      </span>
                      <span className="block text-xs text-[#525B58] dark:text-[#9BA5A1]">
                        Automatically speak companion replies with their exact cloned voice.
                      </span>
                    </div>
                    <input
                      type="checkbox"
                      checked={autoPlayVoice}
                      onChange={() => setAutoPlayVoice(v => !v)}
                      className="w-4 h-4 accent-[#005F55]"
                    />
                  </label>

                  <label className="p-4 flex items-center justify-between gap-4 cursor-pointer">
                    <div>
                      <span className="block text-sm font-medium">
                        Gentle tap chimes &amp; feedback
                      </span>
                      <span className="block text-xs text-[#525B58] dark:text-[#9BA5A1]">
                        Play soft sensory chimes when completing steps.
                      </span>
                    </div>
                    <input
                      type="checkbox"
                      checked={soundOn}
                      onChange={() => {
                        const next = !soundOn;
                        setSoundOn(next);
                        setSoundEnabled(next);
                      }}
                      className="w-4 h-4 accent-[#005F55]"
                    />
                  </label>

                  <label className="p-4 flex items-center justify-between gap-4 cursor-pointer">
                    <div>
                      <span className="block text-sm font-medium">
                        Offline Demo Mode (simulate no internet)
                      </span>
                      <span className="block text-xs text-[#525B58] dark:text-[#9BA5A1]">
                        Test offline routines, Calm Mode, and local log queueing + auto-sync.
                      </span>
                    </div>
                    <input
                      type="checkbox"
                      checked={simulateOffline}
                      onChange={() => setSimulateOffline(v => !v)}
                      className="w-4 h-4 accent-[#005F55]"
                    />
                  </label>
                </div>
              </section>
            </div>
          </div>
        )}

        {/* ================================================================ */}
        {/* SCREEN 8: HELP & SUPPORT                                         */}
        {/* ================================================================ */}
        {tab === "help" && (
          <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-6 sm:py-8">
            <div className="max-w-[780px] mx-auto flex flex-col gap-6">
              <div className="flex flex-col gap-3">
                <div>
                  <h1 className="text-2xl sm:text-[28px] font-semibold tracking-tight text-[#181C1B] dark:text-[#E6EAE8]">
                    How can we support you today?
                  </h1>
                  <p className="text-sm text-[#525B58] dark:text-[#9BA5A1] mt-1">
                    Learn how THANAL companions work, manage your Care Circle, or
                    reach local Kerala support.
                  </p>
                </div>

                <div className="relative flex items-center">
                  <Search className="w-4 h-4 text-[#525B58] dark:text-[#9BA5A1] absolute left-3.5 pointer-events-none" />
                  <input
                    type="search"
                    value={helpSearch}
                    onChange={e => setHelpSearch(e.target.value)}
                    placeholder="Search guides, companions, or shortcuts..."
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#F6F8F7] dark:bg-[#171B1A] border border-[#E2E6E4] dark:border-[#2C3331] text-sm focus:outline-none focus:border-[#005F55] dark:focus:border-[#7CD6C8]"
                  />
                </div>
              </div>

              {/* Meet Your Four THANAL Companions */}
              <section className="flex flex-col gap-3">
                <h2 className="text-base font-semibold">
                  Meet your four THANAL companions
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {STITCH_BOTS.map(bot => (
                    <button
                      key={bot.id}
                      type="button"
                      onClick={() => openBotInChat(bot.id)}
                      className="p-4 rounded-xl bg-[#F6F8F7] dark:bg-[#171B1A] border border-[#E2E6E4] dark:border-[#2C3331] flex items-start gap-3 text-left hover:bg-[#EFF2F0] dark:hover:bg-[#1E2321] transition-colors"
                    >
                      <img
                        src={bot.image}
                        alt={bot.name}
                        className="w-11 h-11 rounded-full object-cover shrink-0 border border-[#E2E6E4] dark:border-[#2C3331]"
                      />
                      <div className="min-w-0">
                        <span className="block text-sm font-semibold">
                          {bot.name} · {bot.nameMl}
                        </span>
                        <span className="block text-xs text-[#525B58] dark:text-[#9BA5A1] mt-0.5">
                          {bot.roleEn} — {bot.descEn}
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              </section>

              {/* Common Questions */}
              <section className="flex flex-col gap-3">
                <h2 className="text-base font-semibold">Common questions</h2>
                <div className="rounded-xl bg-[#F6F8F7] dark:bg-[#171B1A] border border-[#E2E6E4] dark:border-[#2C3331] divide-y divide-[#E2E6E4] dark:divide-[#2C3331]">
                  {faqItems.map((item, i) => (
                    <details key={item.q} className="p-4 group" open={i === 0}>
                      <summary className="flex items-center justify-between gap-3 cursor-pointer list-none text-sm font-medium">
                        <span>{item.q}</span>
                        <ChevronDown className="w-4 h-4 text-[#525B58] dark:text-[#9BA5A1] shrink-0" />
                      </summary>
                      <p className="text-xs text-[#525B58] dark:text-[#9BA5A1] pt-2 leading-relaxed">
                        {item.a}
                      </p>
                    </details>
                  ))}
                </div>
              </section>

              {/* Kerala 24/7 Helpline Banner */}
              <section className="p-4 rounded-xl bg-[#E3F2EF] dark:bg-[#0B4D45] text-[#003D36] dark:text-[#BCECE4] flex items-center justify-between gap-4 flex-wrap">
                <div className="flex items-start gap-3">
                  <ShieldCheck className="w-5 h-5 shrink-0 mt-0.5" />
                  <div>
                    <h2 className="text-sm font-semibold">
                      Kerala 24/7 Care &amp; Support Helpline
                    </h2>
                    <p className="text-xs opacity-90 mt-0.5">
                      For immediate human guidance in Kerala, call DISHA at 1056
                      or emergency services at 112.
                    </p>
                  </div>
                </div>
                <a
                  href="tel:1056"
                  className="inline-flex items-center gap-1.5 text-xs font-mono font-semibold px-3 py-1.5 rounded-lg bg-white dark:bg-[#111413] text-[#181C1B] dark:text-[#E6EAE8]"
                >
                  <Phone className="w-3.5 h-3.5" />
                  <span>DISHA · 1056</span>
                </a>
              </section>
            </div>
          </div>
        )}
      </main>

      {/* 1-Tap Calm Mode Overlay */}
      <CalmModeOverlay
        open={calmOpen}
        lang={lang}
        onClose={() => setCalmOpen(false)}
      />
    </div>
  );
}
