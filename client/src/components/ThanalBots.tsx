import { gsap, prefersReducedMotion } from "@/lib/gsapSetup";
import { VoiceDictationButton } from "@/components/VoiceDictationButton";
import { playCalmBell, playRoutineReady, playTapChime } from "@/lib/sensoryFeedback";
import { speakText } from "@/lib/speech";
import { trpc } from "@/lib/trpc";
import { Language } from "@shared/sahachariData";
import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Loader2,
  Lock,
  Pause,
  Send,
  ShieldCheck,
  Sparkles,
  Unlock,
  Volume2,
  Wind,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useLocation } from "wouter";

interface ThanalBotsProps {
  lang: Language;
  onOpenCalmMode: () => void;
  compact?: boolean;
}

const BOTS = [
  {
    id: "aasha",
    index: "01",
    name: "Aasha",
    nameMl: "ആശ",
    voicePersona: "Gentle Soothing Voice",
    audioSrc: "/assets/voices/aasha.mp3",
    image: "/manus-storage/public/async-images/B8ksOdKUb9Vr59ixqEDiJw/image-1.webp",
    accent: "text-[#E05A3F]",
    glow: "rgba(224, 90, 63, 0.16)",
    badgeBg: "bg-orange-50/90 border-orange-200/80",
    taskEn: "Instant Calm Mode",
    taskMl: "ഉടൻ ശാന്തമാകൂ",
    taglineEn: "Breathe slower. Feel safe.",
    taglineMl: "പതുക്കെ ശ്വസിക്കാം, പേടിക്കേണ്ട.",
    voiceMl: "നമസ്കാരം, ഞാൻ ആശ. ശബ്ദം കൂടുമ്പോൾ നമുക്ക് പതുക്കെ ശ്വസിക്കാം.",
    voiceEn: "Namaskaram, I am Aasha. Whenever crowds or loud sounds feel too much, breathe slowly with me.",
    descEn:
      "Clears screen noise into an 8-second breathing ring and 4 tap-to-speak Malayalam crisis cards.",
    descMl:
      "ശബ്ദവും തിരക്കും കൂടുമ്പോൾ ശ്വാസോച്ഛ്വാസ വളയവും 4 മലയാളം കാർഡുകളും തുറക്കുന്നു.",
    actionEn: "Launch Calm Mode",
    actionMl: "ശാന്തമാകൂ തുറക്കാം",
    route: "calm",
  },
  {
    id: "neela",
    index: "02",
    name: "Neela",
    nameMl: "നീല",
    voicePersona: "Clear Friendly Guide",
    audioSrc: "/assets/voices/neela.mp3",
    image: "/manus-storage/public/async-images/B8ksOdKUb9Vr59ixqEDiJw/image-2.webp",
    accent: "text-[#2563EB]",
    glow: "rgba(37, 99, 235, 0.16)",
    badgeBg: "bg-blue-50/90 border-blue-200/80",
    taskEn: "Step Navigator",
    taskMl: "അടുത്ത പടി സഹായി",
    taglineEn: "One calm step at a time.",
    taglineMl: "ഒരു സമയം ഒരു പടി മാത്രം.",
    voiceMl: "നമസ്കാരം, ഞാൻ നീല. വാട്ടർ മെട്രോയും ബസ്സും ഓരോ പടിയായി നമുക്ക് പോകാം.",
    voiceEn: "Hello, I am Neela, your step navigator. We take just one calm step at a time.",
    descEn:
      "Guides Water Metro, bus, BUDS school, and PHC hospital transitions one calm picture at a time.",
    descMl:
      "വാട്ടർ മെട്രോ, ബസ്, BUDS സ്കൂൾ, ആശുപത്രി യാത്രകൾ ഓരോ പടിയായി നയിക്കുന്നു.",
    actionEn: "Open Step Guide",
    actionMl: "പടികൾ കാണാം",
    route: "/app?tab=guide",
  },
  {
    id: "kutti",
    index: "03",
    name: "Kutti",
    nameMl: "കുട്ടി",
    voicePersona: "Bright Youthful Buddy",
    audioSrc: "/assets/voices/kutti.mp3",
    image: "/manus-storage/public/async-images/B8ksOdKUb9Vr59ixqEDiJw/image-3.webp",
    accent: "text-violet-600",
    glow: "rgba(124, 58, 237, 0.16)",
    badgeBg: "bg-violet-50/90 border-violet-200/80",
    taskEn: "Malayalam Voice AI",
    taskMl: "മലയാളം ശബ്ദ AI",
    taglineEn: "Speak it. We break it down.",
    taglineMl: "പറയൂ, ചെറിയ പടികളാക്കാം.",
    voiceMl: "നമസ്കാരം, ഞാൻ കുട്ടി. മലയാളത്തിലോ മംഗ്ലീഷിലോ പറയൂ, ഞാൻ സ്റ്റെപ്പുകൾ ഉണ്ടാക്കിത്തരാം.",
    voiceEn: "Hi! I am Kutti, your Malayalam and Manglish voice buddy! Tell me tomorrow's plan.",
    descEn:
      "Listens to Malayalam or Manglish speech with gentle chimes & haptics and builds 4–5 calm steps.",
    descMl:
      "മലയാളത്തിലോ മംഗ്ലീഷിലോ പറയുന്നത് കേട്ട് ചെറിയ പടികളാക്കി മാറ്റുന്നു.",
    actionEn: "Try Voice Builder",
    actionMl: "ശബ്ദം പരീക്ഷിക്കാം",
    route: "/app?tab=builder",
  },
  {
    id: "thanal",
    index: "04",
    name: "Thanal",
    nameMl: "തണൽ",
    voicePersona: "Warm Guardian Voice",
    audioSrc: "/assets/voices/thanal.mp3",
    image: "/manus-storage/public/async-images/B8ksOdKUb9Vr59ixqEDiJw/image-4.webp",
    accent: "text-emerald-600",
    glow: "rgba(5, 150, 105, 0.16)",
    badgeBg: "bg-emerald-50/90 border-emerald-200/80",
    taskEn: "Care & Smart QR",
    taskMl: "കെയർ & QR പാസ്‌പോർട്ട്",
    taglineEn: "Share care, protect privacy.",
    taglineMl: "WhatsApp + സുരക്ഷിത QR.",
    voiceMl: "നമസ്കാരം, ഞാൻ തണൽ. നിങ്ങളുടെ കെയർ പാസ്‌പോർട്ടും സുരക്ഷിത QR കോഡും ഞാൻ സൂക്ഷിക്കാം.",
    voiceEn: "Welcome, I am Thanal, your care guardian. I protect your Smart Emergency QR code.",
    descEn:
      "Remembers what calms best, sends WhatsApp Care Passports, and guards consent-based Emergency QRs.",
    descMl:
      "WhatsApp ഹാൻഡ്ഓഫും സമ്മതത്തോടെയുള്ള സുരക്ഷിത QR പാസ്‌പോർട്ടും ഒരുക്കുന്നു.",
    actionEn: "Open Care Circle",
    actionMl: "കെയർ ഹാൻഡ്ഓഫ്",
    route: "/app?tab=care",
  },
] as const;

const NEELA_MINI_STEPS = [
  { ml: "1. QR ടിക്കറ്റ് കൈയിൽ പിടിക്കാം", en: "Hold Kochi Water Metro QR ticket" },
  { ml: "2. ജനലിന് അടുത്തുള്ള ശാന്തമായ സീറ്റ്", en: "Sit by the calm window seat" },
  { ml: "3. 2 മിനിറ്റ് മുൻകൂട്ടി ഇറങ്ങാൻ സൂചന", en: "Gentle 2-minute arrival warning" },
];

const KUTTI_MINI_DEMOS = {
  sports: {
    prompt: "Naale schoolil sports day undu. Prepare cheyyanam.",
    steps: [
      "വെള്ളക്കുപ്പിയും ഹെഡ്ഫോണും ബാഗിൽ വെക്കാം · Pack water & ear defenders",
      "വിസിൽ ശബ്ദം ഉണ്ടാകാം — പേടിക്കേണ്ട · Expect whistles & claps",
      "ടീച്ചറുടെ കൂടെ തണലുള്ള സ്ഥലം കണ്ടെത്താം · Find a quiet shade spot",
    ],
  },
  hospital: {
    prompt: "Kakkanad PHC asupathriyil blood testinu pokanam.",
    steps: [
      "ടോക്കൺ എടുത്ത് ശാന്തമായി ഇരിക്കാം · Take token & sit calmly",
      "പേരു വിളിക്കുമ്പോൾ 2 മിനിറ്റ് സൂചന · 2-minute cue before turn",
      "കഴിഞ്ഞാലുടൻ വെള്ളം കുടിച്ച് വീട്ടിലേക്ക് · Sip water & head home",
    ],
  },
};

export function ThanalBots({ lang, onOpenCalmMode, compact = false }: ThanalBotsProps) {
  const [, setLocation] = useLocation();
  const [activeId, setActiveId] = useState<(typeof BOTS)[number]["id"]>("aasha");
  const [speakingBotId, setSpeakingBotId] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const [aashaBreathing, setAashaBreathing] = useState(false);
  const [aashaPhase, setAashaPhase] = useState<"in" | "out">("in");
  const [neelaStep, setNeelaStep] = useState(0);
  const [kuttiPreset, setKuttiPreset] = useState<"sports" | "hospital">("sports");
  const [thanalShowEmergency, setThanalShowEmergency] = useState(false);
  const [talkInput, setTalkInput] = useState("");
  const [botReply, setBotReply] = useState<{
    userText: string;
    replyText: string;
    badge?: string;
  } | null>(null);

  const activeBot = BOTS.find(b => b.id === activeId) ?? BOTS[0];
  const converseMutation = trpc.bots.converse.useMutation();

  const QUICK_PROMPTS: Record<(typeof BOTS)[number]["id"], string[]> = {
    aasha: ["Too loud on the Kochi Water Metro", "Help me breathe slowly right now"],
    neela: ["Next step for boarding the ferry", "Give me a 2-minute BUDS transition cue"],
    kutti: ["Naale schoolil sports day undu", "PHC hospital blood test tomorrow"],
    thanal: ["How does the Smart Emergency QR protect privacy?", "Prepare WhatsApp handoff for teacher"],
  };

  const playBase64Audio = (b64: string, mime: string, fallbackText: string) => {
    stopVoice();
    setSpeakingBotId(activeBot.id);
    const audio = new Audio(`data:${mime};base64,${b64}`);
    audioRef.current = audio;
    audio.onended = () => setSpeakingBotId(null);
    audio.onerror = () => {
      setSpeakingBotId(null);
      speakText(fallbackText, lang);
    };
    audio.play().catch(() => {
      setSpeakingBotId(null);
      speakText(fallbackText, lang);
    });
  };

  const handleTalkSubmit = async (rawText: string) => {
    const cleaned = rawText.trim();
    if (!cleaned) return;
    const lower = cleaned.toLowerCase();

    if (activeBot.id === "aasha") {
      setAashaBreathing(true);
      setAashaPhase("in");
      playCalmBell();
    } else if (activeBot.id === "neela") {
      setNeelaStep(s => (s + 1) % NEELA_MINI_STEPS.length);
      playTapChime();
    } else if (activeBot.id === "kutti") {
      if (lower.includes("hospital") || lower.includes("phc") || lower.includes("ആശുപത്രി")) {
        setKuttiPreset("hospital");
      } else {
        setKuttiPreset("sports");
      }
      playRoutineReady();
    } else {
      if (lower.includes("emergency") || lower.includes("call") || lower.includes("contact")) {
        setThanalShowEmergency(true);
      }
      playTapChime();
    }

    setTalkInput("");
    try {
      const res = await converseMutation.mutateAsync({
        botId: activeBot.id,
        message: cleaned,
        lang,
        speak: true,
      });
      setBotReply({
        userText: cleaned,
        replyText: res.replyText,
        badge: `${res.provider} · ${res.voiceProvider} (${res.voiceName})`,
      });
      if (res.audioBase64 && res.audioMimeType) {
        playBase64Audio(res.audioBase64, res.audioMimeType, res.replyText);
      } else {
        // Play the bot's signature saved studio voice clip (e.g. Kutti's voice!) cleanly
        handleVoiceGreet(activeBot);
      }
    } catch {
      const fallback =
        lang === "ml"
          ? `ഞാൻ കൂടെയുണ്ട്. "${cleaned}" — നമുക്ക് പതുക്കെ ഒരു പടി മാത്രം മുന്നോട്ട് പോകാം.`
          : `I hear you: "${cleaned}". Let us take one slow breath and move one calm step at a time.`;
      setBotReply({ userText: cleaned, replyText: fallback, badge: "Offline Calm Fallback" });
      speakText(fallback, lang);
    }
  };

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!aashaBreathing) return;
    const timer = window.setInterval(() => {
      setAashaPhase(p => (p === "in" ? "out" : "in"));
    }, 3500);
    return () => window.clearInterval(timer);
  }, [aashaBreathing]);

  const handleLaunch = (route: string) => {
    if (route === "calm") {
      playCalmBell();
      onOpenCalmMode();
      return;
    }
    playTapChime();
    setLocation(route);
  };

  const stopVoice = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    setSpeakingBotId(null);
  };

  const handleVoiceGreet = (bot: (typeof BOTS)[number], e?: React.MouseEvent) => {
    e?.stopPropagation();
    setActiveId(bot.id);

    if (speakingBotId === bot.id) {
      stopVoice();
      return;
    }

    stopVoice();
    setSpeakingBotId(bot.id);

    if (!prefersReducedMotion()) {
      const img = document.getElementById(`bot-img-${bot.id}`);
      if (img) {
        gsap.fromTo(
          img,
          { scale: 0.9, rotation: -6 },
          { scale: 1.08, rotation: 0, duration: 0.65, ease: "elastic.out(1, 0.45)" }
        );
      }
    }

    const audio = new Audio(bot.audioSrc);
    audioRef.current = audio;
    audio.onended = () => setSpeakingBotId(null);
    audio.onerror = () => {
      setSpeakingBotId(null);
      speakText(lang === "ml" ? bot.voiceMl : bot.voiceEn, lang);
    };
    audio.play().catch(() => {
      setSpeakingBotId(null);
      speakText(lang === "ml" ? bot.voiceMl : bot.voiceEn, lang);
    });
  };

  const handlePointerMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (prefersReducedMotion()) return;
    const card = e.currentTarget;
    const rect = card.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    card.style.transform = `rotateY(${x * 14}deg) rotateX(${-y * 14}deg) translateY(-6px)`;
  };

  const handlePointerLeave = (e: React.MouseEvent<HTMLDivElement>) => {
    e.currentTarget.style.transform = "rotateY(0deg) rotateX(0deg) translateY(0px)";
  };

  return (
    <div className="space-y-6">
      {/* 4 Interactive 3D Perspective Tilt Bot Cards */}
      <div className="thanal-perspective grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 text-left">
        {BOTS.map(bot => {
          const selected = bot.id === activeId;
          const isSpeaking = speakingBotId === bot.id;
          return (
            <div
              key={bot.id}
              onMouseMove={handlePointerMove}
              onMouseLeave={handlePointerLeave}
              onClick={() => {
                setActiveId(bot.id);
                playTapChime();
              }}
              className={`bot-card thanal-3d-card relative overflow-hidden rounded-[30px] p-5 thanal-glass-strong flex flex-col justify-between gap-4 cursor-pointer ${
                selected ? "ring-2 ring-[#2563EB]/45 shadow-xl" : "hover:shadow-lg"
              }`}
              style={{
                backgroundImage: `radial-gradient(circle at 80% 15%, ${bot.glow} 0%, transparent 60%)`,
              }}
            >
              <span
                aria-hidden="true"
                className="pointer-events-none select-none font-editorial italic text-7xl text-slate-900/[0.045] absolute -top-2 right-3 leading-none"
              >
                {bot.index}
              </span>

              <div className="relative z-10">
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span
                    className={`text-[11px] font-bold px-2.5 py-1 rounded-full border ${bot.badgeBg} ${bot.accent}`}
                  >
                    {lang === "ml" ? bot.taskMl : bot.taskEn}
                  </span>
                  <button
                    type="button"
                    onClick={e => handleVoiceGreet(bot, e)}
                    title={isSpeaking ? "Stop voice" : `Play ${bot.name}'s studio voice`}
                    className={`w-8 h-8 rounded-full border flex items-center justify-center transition-colors ${
                      isSpeaking
                        ? "bg-[#2563EB] border-[#2563EB] text-white animate-pulse"
                        : "bg-white/90 border-slate-200/80 text-slate-700 hover:text-[#2563EB] hover:border-[#2563EB]"
                    }`}
                    aria-label={`Play ${bot.name} studio voice`}
                  >
                    {isSpeaking ? <Pause className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                  </button>
                </div>

                <div className="thanal-3d-pop w-36 h-36 mx-auto my-1 flex items-center justify-center">
                  <img
                    id={`bot-img-${bot.id}`}
                    src={bot.image}
                    alt={`${bot.name} 3D companion bot`}
                    className="glass-float w-36 h-36 object-contain drop-shadow-[0_18px_20px_rgba(15,23,42,0.14)]"
                  />
                </div>

                <div className="text-center mt-2">
                  <h3 className="font-bold text-xl text-[#0F172A] tracking-tight">
                    {bot.name}{" "}
                    <span className="font-editorial italic font-normal text-slate-500">
                      · {bot.nameMl}
                    </span>
                  </h3>
                  <p className={`text-[11px] font-bold mt-0.5 ${bot.accent}`}>
                    {bot.voicePersona}
                  </p>
                  <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
                    {lang === "ml" ? bot.descMl : bot.descEn}
                  </p>
                </div>
              </div>

              <div className="relative z-10 pt-3 border-t border-slate-200/60 flex items-center justify-between">
                <button
                  type="button"
                  onClick={e => {
                    e.stopPropagation();
                    handleLaunch(bot.route);
                  }}
                  className={`text-xs font-bold inline-flex items-center gap-1 ${bot.accent} hover:underline`}
                >
                  <span>{lang === "ml" ? bot.actionMl : bot.actionEn}</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  {isSpeaking ? "Speaking..." : "Tap to Try"}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* INTERACTIVE LIVE BOT WORKSPACE */}
      {compact ? (
        <div className="thanal-glass-strong rounded-[26px] p-4 sm:p-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-left">
          <div className="flex items-center gap-3">
            <img
              src={activeBot.image}
              alt={activeBot.name}
              className="w-12 h-12 rounded-2xl object-contain bg-slate-50 p-1 shrink-0"
            />
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#2563EB]">
                {activeBot.name} ({activeBot.nameMl}) · {activeBot.voicePersona}
              </p>
              <p className="text-sm font-semibold text-[#0F172A]">
                {lang === "ml"
                  ? "ആപ്പിനുള്ളിൽ 4 സഹായികളോടും സംസാരിക്കുകയും ലൈവ് ടൂളുകൾ ഉപയോഗിക്കുകയും ചെയ്യാം."
                  : "Talk back to all 4 companions and use their live interactive tools inside the Thanal App."}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => handleLaunch("/app?tab=bots")}
            className="h-10 px-5 rounded-full bg-[#111111] text-white font-bold text-xs inline-flex items-center gap-1.5 hover:bg-[#262626] shrink-0"
          >
            <span>{lang === "ml" ? "ബോട്ട് സ്റ്റുഡിയോ തുറക്കാം" : "Open Bot Studio in App"}</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>
      ) : (
      <div className="thanal-glass-strong rounded-[30px] p-5 sm:p-6 text-left space-y-4">
        {/* Live Provider & ElevenLabs / Studio Voice Status Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200/70">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200/80 text-[11px] font-bold text-emerald-800">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>Live Provider: Manus AI Agent · OpenRouter Ready</span>
          </div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-violet-50 border border-violet-200/80 text-[11px] font-bold text-violet-800">
            <Volume2 className="w-3.5 h-3.5" />
            <span>Voice Engine: {activeBot.name} Studio Voice · ElevenLabs Ready</span>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200/70">
          <div className="flex items-center gap-3.5">
            <img
              src={activeBot.image}
              alt={activeBot.name}
              className="w-14 h-14 rounded-2xl object-contain bg-slate-50/90 p-1 shrink-0"
            />
            <div>
              <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#2563EB]">
                <Sparkles className="w-3.5 h-3.5" />
                <span>
                  Live Interactive Stage · {activeBot.name} ({activeBot.nameMl}) ·{" "}
                  {activeBot.voicePersona}
                </span>
              </div>
              <p className="text-sm font-semibold text-[#0F172A] mt-0.5">
                "{lang === "ml" ? activeBot.voiceMl : activeBot.voiceEn}"
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={e => handleVoiceGreet(activeBot, e)}
              className={`h-10 px-4 rounded-full font-bold text-xs inline-flex items-center gap-1.5 transition-colors ${
                speakingBotId === activeBot.id
                  ? "bg-[#2563EB] text-white"
                  : "bg-blue-50 text-[#2563EB] hover:bg-blue-100"
              }`}
            >
              {speakingBotId === activeBot.id ? (
                <>
                  <Pause className="w-3.5 h-3.5" />
                  <span>Stop Voice</span>
                </>
              ) : (
                <>
                  <Volume2 className="w-3.5 h-3.5" />
                  <span>Play {activeBot.name}'s Voice</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => handleLaunch(activeBot.route)}
              className="h-10 px-5 rounded-full bg-[#111111] text-white font-bold text-xs inline-flex items-center gap-1.5 hover:bg-[#262626]"
            >
              <span>{lang === "ml" ? activeBot.actionMl : activeBot.actionEn}</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* BOT 1: Aasha's Live Guided Breathing Ring */}
        {activeBot.id === "aasha" && (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 bg-orange-50/50 rounded-2xl p-4 border border-orange-200/60">
            <div className="flex items-center gap-4">
              <div
                className={`w-16 h-16 rounded-full flex items-center justify-center font-bold text-xs text-white transition-all duration-[3500ms] ${
                  aashaBreathing
                    ? aashaPhase === "in"
                      ? "bg-[#E05A3F] scale-115 shadow-lg shadow-orange-300/60"
                      : "bg-orange-400 scale-90"
                    : "bg-[#E05A3F]/85"
                }`}
              >
                <Wind className="w-6 h-6" />
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#E05A3F]">
                  Aasha's Live Breathing Preview
                </p>
                <p className="text-base font-bold text-[#0F172A]">
                  {aashaBreathing
                    ? aashaPhase === "in"
                      ? lang === "ml"
                        ? "പതുക്കെ ശ്വാസം ഉള്ളിലേക്ക്... (4s)"
                        : "Breathe in slowly... (4s)"
                      : lang === "ml"
                      ? "സാവധാനം പുറത്തേക്ക്... (4s)"
                      : "Breathe out gently... (4s)"
                    : lang === "ml"
                    ? "ഒരു ശാന്തമായ ശ്വാസം ഇവിടെ തന്നെ പരീക്ഷിക്കാം"
                    : "Try one slow sensory-safe breath right here"}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                playCalmBell();
                setAashaBreathing(b => !b);
                setAashaPhase("in");
              }}
              className="h-10 px-5 rounded-full bg-[#E05A3F] text-white font-bold text-xs hover:bg-[#C94B32] shrink-0"
            >
              {aashaBreathing ? "Pause Breath" : "Start Calm Breath"}
            </button>
          </div>
        )}

        {/* BOT 2: Neela's Live 3-Step Water Metro Mini-Navigator */}
        {activeBot.id === "neela" && (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 bg-blue-50/50 rounded-2xl p-4 border border-blue-200/60">
            <div className="space-y-1">
              <p className="text-xs font-bold uppercase tracking-wider text-[#2563EB]">
                Neela's Live Water Metro Mini-Guide ({neelaStep + 1}/3)
              </p>
              <p className="text-base font-bold text-[#0F172A]">
                {NEELA_MINI_STEPS[neelaStep].ml}
              </p>
              <p className="text-xs text-slate-600">{NEELA_MINI_STEPS[neelaStep].en}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                playTapChime();
                setNeelaStep(s => (s + 1) % NEELA_MINI_STEPS.length);
              }}
              className="h-10 px-5 rounded-full bg-[#2563EB] text-white font-bold text-xs inline-flex items-center gap-1.5 hover:bg-[#1D4ED8] shrink-0"
            >
              <span>Next Step</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* BOT 3: Kutti's 1-Tap Manglish-to-Steps Mini-Builder */}
        {activeBot.id === "kutti" && (
          <div className="bg-violet-50/50 rounded-2xl p-4 border border-violet-200/60 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-bold uppercase tracking-wider text-violet-700">
                Kutti's Instant Manglish → Bilingual Steps Demo
              </p>
              <div className="flex gap-1.5">
                {(["sports", "hospital"] as const).map(key => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      playRoutineReady();
                      setKuttiPreset(key);
                    }}
                    className={`h-7 px-3 rounded-full text-[11px] font-bold border ${
                      kuttiPreset === key
                        ? "bg-violet-600 text-white border-violet-600"
                        : "bg-white text-violet-700 border-violet-200"
                    }`}
                  >
                    {key === "sports" ? "Sports Day (Manglish)" : "PHC Visit (Manglish)"}
                  </button>
                ))}
              </div>
            </div>
            <p className="text-xs italic text-slate-600">
              Caregiver spoke: "{KUTTI_MINI_DEMOS[kuttiPreset].prompt}"
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {KUTTI_MINI_DEMOS[kuttiPreset].steps.map((s, i) => (
                <div
                  key={i}
                  className="bg-white/90 rounded-xl p-2.5 border border-violet-100 text-xs font-semibold text-[#0F172A] flex items-start gap-2"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 text-violet-600 shrink-0 mt-0.5" />
                  <span>{s}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* BOT 4: Thanal's Live Privacy-Protected QR Consent Simulator */}
        {activeBot.id === "thanal" && (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 bg-emerald-50/50 rounded-2xl p-4 border border-emerald-200/60">
            <div className="space-y-1">
              <p className="text-xs font-bold uppercase tracking-wider text-emerald-700 flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5" />
                Thanal's Live QR Privacy Preview
              </p>
              <p className="text-sm font-bold text-[#0F172A]">
                Calm cue: 2-minute visual warning · Quiet shade spot
              </p>
              <p className="text-xs text-slate-600">
                Emergency Contact:{" "}
                {thanalShowEmergency ? (
                  <span className="font-bold text-emerald-700">
                    Amma · +91 98470 00000 (Consented)
                  </span>
                ) : (
                  <span className="font-semibold text-slate-500">
                    Hidden by default until caregiver consents
                  </span>
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                playTapChime();
                setThanalShowEmergency(v => !v);
              }}
              className="h-10 px-4 rounded-full bg-emerald-600 text-white font-bold text-xs inline-flex items-center gap-1.5 hover:bg-emerald-700 shrink-0"
            >
              {thanalShowEmergency ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
              <span>{thanalShowEmergency ? "Hide Contact" : "Test Consent Toggle"}</span>
            </button>
          </div>
        )}

        {/* REAL-TIME SPEECH-TO-TEXT: TALK BACK TO THE BOTS */}
        <div className="pt-3 border-t border-slate-200/70 space-y-3">
          {/* Per-Agent 1-Tap Quick Prompt Chips */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mr-1">
              Quick Ask {activeBot.name}:
            </span>
            {QUICK_PROMPTS[activeBot.id].map(q => (
              <button
                key={q}
                type="button"
                onClick={() => handleTalkSubmit(q)}
                className="text-[11px] font-semibold px-3 py-1 rounded-full bg-white/90 border border-slate-200 text-slate-700 hover:border-[#2563EB] hover:text-[#2563EB] transition-colors"
              >
                {q}
              </button>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <VoiceDictationButton
              lang={lang}
              label={lang === "ml" ? `${activeBot.nameMl}-നോട് സംസാരിക്കാം` : `Speak to ${activeBot.name}`}
              onTranscript={text => {
                setTalkInput(text);
                handleTalkSubmit(text);
              }}
            />
            <form
              onSubmit={e => {
                e.preventDefault();
                handleTalkSubmit(talkInput);
              }}
              className="flex-1 flex items-center gap-2"
            >
              <input
                type="text"
                value={talkInput}
                onChange={e => setTalkInput(e.target.value)}
                placeholder={
                  lang === "ml"
                    ? `${activeBot.nameMl}-നോട് പറയൂ (ഉദാ: ശബ്ദം കൂടുതലാണ് / സ്പോർട്സ് ഡേ)...`
                    : `Talk or type to ${activeBot.name} (e.g. "Too loud on the ferry" or "Sports day tomorrow")...`
                }
                className="flex-1 h-11 rounded-full border border-slate-200 bg-white/95 px-4 text-xs sm:text-sm text-[#0F172A] focus:outline-none focus:border-[#2563EB]"
              />
              <button
                type="submit"
                disabled={!talkInput.trim() || converseMutation.isPending}
                className="h-11 px-4 rounded-full bg-[#111111] text-white font-bold text-xs inline-flex items-center gap-1.5 hover:bg-[#262626] disabled:opacity-40 shrink-0"
              >
                {converseMutation.isPending ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Send className="w-3.5 h-3.5" />
                )}
                <span>
                  {converseMutation.isPending
                    ? "Thinking..."
                    : lang === "ml"
                    ? "അയക്കാം"
                    : "Reply"}
                </span>
              </button>
            </form>
          </div>

          {botReply && (
            <div className="rounded-2xl bg-white/90 border border-blue-200/70 p-3.5 text-xs sm:text-sm space-y-1">
              {botReply.badge && (
                <span className="inline-block text-[10px] font-bold uppercase tracking-wider text-[#2563EB] bg-blue-50 px-2 py-0.5 rounded-full mb-1">
                  {botReply.badge}
                </span>
              )}
              <p className="text-slate-500">
                <span className="font-bold text-slate-700">You:</span> "{botReply.userText}"
              </p>
              <p className="font-semibold text-[#0F172A]">
                <span className={`font-bold ${activeBot.accent}`}>{activeBot.name}:</span>{" "}
                {botReply.replyText}
              </p>
            </div>
          )}
        </div>
      </div>
      )}
    </div>
  );
}
