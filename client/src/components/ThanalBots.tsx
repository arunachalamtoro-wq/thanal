import { prefersReducedMotion } from "@/lib/gsapSetup";
import { playCalmBell, playTapChime } from "@/lib/sensoryFeedback";
import { speakText } from "@/lib/speech";
import { trpc } from "@/lib/trpc";
import { Language } from "@shared/thanalData";
import {
  Check,
  Copy,
  Loader2,
  MessageSquare,
  Mic,
  MicOff,
  RefreshCw,
  Send,
  Sparkles,
  Volume2,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

export type BotId = "aasha" | "neela" | "kutti" | "thanal";

export interface BotSpec {
  id: BotId;
  name: string;
  nameMl: string;
  roleEn: string;
  roleMl: string;
  descEn: string;
  descMl: string;
  image: string;
  voiceClip: string;
  dotColor: string;
  prompts: string[];
}

export const STITCH_BOTS: BotSpec[] = [
  {
    id: "aasha",
    name: "Aasha",
    nameMl: "ആശ",
    roleEn: "Calm & Breathing",
    roleMl: "ശാന്തത സഹായി",
    descEn:
      "Warm, slow-paced grounding companion for breathing exercises, sensory breaks, and quiet reassurance.",
    descMl:
      "ശ്വാസോച്ഛ്വാസം, ശാന്തമായ ഇടവേളകൾ, പേടി കുറയ്ക്കാൻ എന്നിവയ്ക്ക് കൂടെ നിൽക്കുന്ന സഹായി.",
    image: "/assets/stitch/aasha.png",
    voiceClip: "/assets/voices/aasha.mp3",
    dotColor: "#D97A64",
    prompts: [
      "It is too loud on the Kochi Water Metro right now",
      "Guide me through a quiet 2-minute breathing exercise",
    ],
  },
  {
    id: "neela",
    name: "Neela",
    nameMl: "നീല",
    roleEn: "Step Navigator",
    roleMl: "വഴികാട്ടി",
    descEn:
      "Breaks transitions, school mornings, and travel journeys into clear, predictable steps.",
    descMl:
      "യാത്രകൾ, സ്കൂൾ തയ്യാറെടുപ്പുകൾ, ദിനചര്യകൾ എന്നിവ ചെറിയ പടികളായി എളുപ്പമാക്കുന്നു.",
    image: "/assets/stitch/neela.png",
    voiceClip: "/assets/voices/neela.mp3",
    dotColor: "#2185C5",
    prompts: [
      "What is my next step at Kakkanad Water Metro jetty?",
      "Break down an overwhelming week into clear steps",
    ],
  },
  {
    id: "kutti",
    name: "Kutti",
    nameMl: "കുട്ടി",
    roleEn: "Voice AI Builder",
    roleMl: "മലയാളം AI",
    descEn:
      "Helps you speak in Malayalam, Manglish, or English to build visual routines and gentle reminders.",
    descMl:
      "മലയാളത്തിലോ ഇംഗ്ലീഷിലോ പറഞ്ഞാൽ പുതിയ റൂട്ടീനുകളും വോയിസ് സഹായവും തയ്യാറാക്കുന്നു.",
    image: "/assets/stitch/kutti.png",
    voiceClip: "/assets/voices/kutti.mp3",
    dotColor: "#7C5FD3",
    prompts: [
      "Naale schoolil sports day undu. Prepare cheyyanam.",
      "Tomorrow morning hospital blood test routine please",
    ],
  },
  {
    id: "thanal",
    name: "Thanal",
    nameMl: "തണൽ",
    roleEn: "Care Guardian",
    roleMl: "കെയർ ഗാർഡിയൻ",
    descEn:
      "Supports Care Circle updates, Emergency QR Passports, and trusted Kerala support guidance.",
    descMl:
      "കെയർ സർക്കിൾ സന്ദേശങ്ങൾ, എമർജൻസി QR പാസ്‌പോർട്ട്, കേരള സഹായ കേന്ദ്രങ്ങൾ എന്നിവയ്ക്ക്.",
    image: "/assets/stitch/thanal.png",
    voiceClip: "/assets/voices/thanal.mp3",
    dotColor: "#2B5B4A",
    prompts: [
      "Draft a gentle update for my family Care Circle",
      "How does the Smart Emergency QR Care Passport protect privacy?",
    ],
  },
];

interface ChatMessage {
  id: string;
  role: "user" | "bot";
  botId?: BotId;
  text: string;
  time: string;
  provider?: string;
  voiceProvider?: string;
  emotionLabel?: string;
  audioBase64?: string | null;
  audioMimeType?: string | null;
}

interface ThanalBotsProps {
  lang: Language;
  mode?: "chat" | "studio";
  compact?: boolean;
  initialBotId?: BotId | null;
  newChatTrigger?: number;
  autoPlayVoice?: boolean;
  offline?: boolean;
  onOpenInChat?: (botId: BotId) => void;
  onOpenCalmMode?: () => void;
}

function nowTime() {
  return new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

export function ThanalBots({
  lang,
  mode = "chat",
  compact = false,
  initialBotId = null,
  newChatTrigger = 0,
  autoPlayVoice = true,
  offline = false,
  onOpenInChat,
  onOpenCalmMode,
}: ThanalBotsProps) {
  const isOnline = !offline && (typeof navigator === "undefined" ? true : navigator.onLine);
  const [routingMode, setRoutingMode] = useState<"auto" | "manual">(
    initialBotId ? "manual" : "auto"
  );
  const [activeBotId, setActiveBotId] = useState<BotId>(initialBotId ?? "aasha");
  const [inputText, setInputText] = useState("");
  const [listening, setListening] = useState(false);
  const [sttStatus, setSttStatus] = useState<string | null>(null);
  const [speakingBotId, setSpeakingBotId] = useState<BotId | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [voiceTalkBotId, setVoiceTalkBotId] = useState<BotId | null>(null);
  const [voiceTalkReply, setVoiceTalkReply] = useState<{
    botId: BotId;
    userText: string;
    replyText: string;
    emotionLabel?: string;
    audioBase64?: string | null;
    audioMimeType?: string | null;
  } | null>(null);
  const [showOnboarding, setShowOnboarding] = useState(() => {
    if (typeof window === "undefined") return false;
    return localStorage.getItem("thanal_stitch_onboarding_dismissed") !== "true";
  });

  const [messages, setMessages] = useState<ChatMessage[]>([]);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (initialBotId) {
      setRoutingMode("manual");
      setActiveBotId(initialBotId);
    }
  }, [initialBotId]);

  useEffect(() => {
    if (newChatTrigger > 0) {
      setMessages([]);
      setInputText("");
      setRoutingMode("auto");
    }
  }, [newChatTrigger]);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({
      behavior: prefersReducedMotion() ? "auto" : "smooth",
    });
  }, [messages.length]);

  const stopAudio = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setSpeakingBotId(null);
  };

  const playAudioClip = (
    botId: BotId,
    textFallback: string,
    audioBase64?: string | null,
    audioMimeType?: string | null
  ) => {
    stopAudio();
    setSpeakingBotId(botId);

    if (audioBase64) {
      try {
        const mime = audioMimeType || "audio/mpeg";
        const audio = new Audio(`data:${mime};base64,${audioBase64}`);
        audioRef.current = audio;
        audio.onended = () => setSpeakingBotId(null);
        audio.onerror = () => {
          setSpeakingBotId(null);
          speakText(textFallback, lang);
        };
        audio.play().catch(() => {
          setSpeakingBotId(null);
          speakText(textFallback, lang);
        });
        return;
      } catch {
        // Fallback below
      }
    }
    speakText(textFallback, lang);
    setTimeout(() => setSpeakingBotId(null), 3500);
  };

  const playBotIntro = (bot: BotSpec) => {
    playTapChime();
    stopAudio();
    setSpeakingBotId(bot.id);
    const audio = new Audio(bot.voiceClip);
    audioRef.current = audio;
    audio.onended = () => setSpeakingBotId(null);
    audio.onerror = () => {
      setSpeakingBotId(null);
      speakText(`${bot.name}. ${lang === "ml" ? bot.descMl : bot.descEn}`, lang);
    };
    audio.play().catch(() => {
      setSpeakingBotId(null);
    });
  };

  const converseMutation = trpc.bots.converse.useMutation({
    onSuccess: (data, variables) => {
      const chosenBot = (data.botId as BotId) || activeBotId;
      setActiveBotId(chosenBot);

      if (voiceTalkBotId) {
        setVoiceTalkReply({
          botId: chosenBot,
          userText: variables.message,
          replyText: data.replyText,
          emotionLabel: data.emotionLabel,
          audioBase64: data.audioBase64,
          audioMimeType: data.audioMimeType,
        });
        playAudioClip(chosenBot, data.replyText, data.audioBase64, data.audioMimeType);
        return;
      }

      const botMsg: ChatMessage = {
        id: `bot-${Date.now()}`,
        role: "bot",
        botId: chosenBot,
        text: data.replyText,
        time: nowTime(),
        provider: data.provider,
        voiceProvider: data.voiceProvider,
        emotionLabel: data.emotionLabel,
        audioBase64: data.audioBase64,
        audioMimeType: data.audioMimeType,
      };
      setMessages(prev => [...prev, botMsg]);

      if (autoPlayVoice) {
        playAudioClip(chosenBot, data.replyText, data.audioBase64, data.audioMimeType);
      }
    },
    onError: () => {
      toast.error(
        lang === "ml"
          ? "ഇപ്പോൾ കണക്ഷൻ ലഭ്യമല്ല. ദയവായി വീണ്ടും ശ്രമിക്കുക."
          : "Could not reach companion right now. Please try again."
      );
    },
  });

  const transcribeMutation = trpc.voice.transcribeBase64.useMutation({
    onSuccess: data => {
      setSttStatus(null);
      const transcript = data.text?.trim();
      if (!transcript) {
        toast.info(
          lang === "ml"
            ? "ശബ്ദം വ്യക്തമായില്ല — ഒരിക്കൽ കൂടി സംസാരിക്കൂ."
            : "Could not hear clearly — please try speaking again."
        );
        return;
      }
      if (voiceTalkBotId) {
        converseMutation.mutate({
          botId: voiceTalkBotId,
          message: transcript,
          lang,
          speak: true,
        });
      } else {
        setInputText(prev => (prev ? `${prev} ${transcript}` : transcript));
      }
    },
    onError: () => {
      setSttStatus(null);
      toast.error("Sarvam AI voice recognition could not process that clip.");
    },
  });

  const buildLocalFallbackReply = (
    prompt: string,
    targetBot: BotId
  ): { botId: BotId; replyText: string } => {
    const lower = prompt.toLowerCase();
    const resolved: BotId =
      targetBot === "aasha" ||
      /loud|noise|calm|breath|panic|scared|anxious|overwhelm|quiet|ശബ്ദം|ശാന്ത|പേടി|ഭയം/.test(lower)
        ? "aasha"
        : targetBot === "neela" ||
            /metro|bus|boat|water|ticket|seat|station|travel|way|step|ബസ്|മെട്രോ|യാത്ര|വഴി/.test(lower)
          ? "neela"
          : targetBot === "thanal" ||
              /qr|passport|whatsapp|emergency|share|card|print|caregiver|doctor|teacher|കാർഡ്|പാസ്പോർട്ട്/.test(lower)
            ? "thanal"
            : "kutti";

    if (lang === "ml") {
      const byBot: Record<BotId, string> = {
        aasha:
          "ഓഫ്‌ലൈൻ ശാന്തത സഹായം: പതുക്കെ 4 സെക്കൻഡ് ശ്വാസം എടുക്കൂ, 4 സെക്കൻഡ് പുറത്തേക്ക് വിടൂ. ആവശ്യമുണ്ടെങ്കിൽ 1-Tap Calm Mode തുറക്കാം.",
        neela:
          "ഓഫ്‌ലൈൻ വഴികാട്ടി: ഇപ്പോൾ അടുത്ത ഒരു ചെറിയ പടി മാത്രം ശ്രദ്ധിക്കൂ. ധൃതി വേണ്ട, ശാന്തമായി മുന്നോട്ട് പോകാം.",
        kutti:
          "ഓഫ്‌ലൈൻ സഹായം: നിങ്ങളുടെ കാര്യം ചെറിയ 3-4 പടികളായി എഴുതാം. AI ബിൽഡർ ഓൺലൈനിൽ കൂടുതൽ വിശദമായി തയ്യാറാക്കും.",
        thanal:
          "ഓഫ്‌ലൈൻ കെയർ സഹായം: നിങ്ങളുടെ ലോക്കൽ കെയർ പാസ്‌പോർട്ടും A4 പ്രിന്റ് കാർഡും ഇപ്പോൾ തന്നെ ഉപയോഗിക്കാം. ക്ലൗഡ് സിങ്കിന് ഇന്റർനെറ്റ് ആവശ്യമാണ്.",
      };
      return { botId: resolved, replyText: byBot[resolved] };
    }

    const byBotEn: Record<BotId, string> = {
      aasha:
        "Offline local guidance: Breathe in slowly for 4 seconds and out for 4 seconds. You can open 1-Tap Calm Mode anytime for quiet need cards.",
      neela:
        "Offline step guidance: Focus only on the next single small step right now, with a gentle 2-minute pause before changing activities.",
      kutti:
        "Offline routine helper: Break this moment into 3–4 small calm steps, starting with water and a quiet spot. Full AI phrasing requires internet.",
      thanal:
        "Offline Care Circle note: Your local Care Passport, trigger logs, and A4 print cards remain ready on this device. Cloud QR sharing requires internet.",
    };
    return { botId: resolved, replyText: byBotEn[resolved] };
  };

  const startSarvamRecording = async (forVoiceTalkBot?: BotId) => {
    if (forVoiceTalkBot) {
      setVoiceTalkBotId(forVoiceTalkBot);
    }
    if (listening) {
      mediaRecorderRef.current?.stop();
      setListening(false);
      return;
    }

    if (!isOnline) {
      toast.info(
        lang === "ml"
          ? "ഓഫ്‌ലൈൻ മോഡിൽ Sarvam AI ശബ്ദ തിരിച്ചറിയൽ ലഭ്യമല്ല. താഴെ ടൈപ്പ് ചെയ്യാം."
          : "Sarvam AI voice transcription requires internet. Please type your message below."
      );
      return;
    }

    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      toast.error("Microphone access is not available in this browser.");
      return;
    }

    try {
      stopAudio();
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const preferredTypes = [
        "audio/webm;codecs=opus",
        "audio/webm",
        "audio/mp4",
        "audio/ogg",
      ];
      const mimeType =
        preferredTypes.find(t => MediaRecorder.isTypeSupported(t)) || "audio/webm";
      const recorder = new MediaRecorder(stream, { mimeType });
      chunksRef.current = [];

      recorder.ondataavailable = e => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };

      recorder.onstop = () => {
        stream.getTracks().forEach(t => t.stop());
        const blob = new Blob(chunksRef.current, { type: mimeType });
        if (blob.size < 400) {
          setSttStatus(null);
          return;
        }
        setSttStatus(
          lang === "ml"
            ? "Sarvam AI മലയാളം/English തിരിച്ചറിയുന്നു..."
            : "Sarvam AI transcribing Malayalam / English..."
        );
        const reader = new FileReader();
        reader.onloadend = () => {
          const res = typeof reader.result === "string" ? reader.result : "";
          const base64 = res.includes(",") ? res.split(",")[1] : res;
          if (base64) {
            transcribeMutation.mutate({
              audioBase64: base64,
              mimeType,
              language: lang,
            });
          } else {
            setSttStatus(null);
          }
        };
        reader.readAsDataURL(blob);
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setListening(true);
      playTapChime();
    } catch {
      toast.error("Please allow microphone permission to speak with Thanal companions.");
    }
  };

  const handleSend = (overrideText?: string) => {
    const trimmed = (overrideText ?? inputText).trim();
    if (!trimmed || converseMutation.isPending) return;
    playTapChime();
    setVoiceTalkBotId(null);

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: "user",
      text: trimmed,
      time: nowTime(),
    };

    setMessages(prev => [...prev, userMsg]);
    setInputText("");

    if (!isOnline) {
      const targetBot = routingMode === "auto" ? "aasha" : activeBotId;
      const local = buildLocalFallbackReply(trimmed, targetBot);
      setActiveBotId(local.botId);
      const botMsg: ChatMessage = {
        id: `bot-off-${Date.now()}`,
        role: "bot",
        botId: local.botId,
        text: local.replyText,
        time: nowTime(),
        provider: "offline-fallback",
        voiceProvider: "Device Voice",
      };
      setMessages(prev => [...prev, botMsg]);
      if (autoPlayVoice) {
        speakText(local.replyText, lang);
      }
      return;
    }

    converseMutation.mutate({
      botId: routingMode === "auto" ? "auto" : activeBotId,
      message: trimmed,
      lang,
      speak: autoPlayVoice,
    });
  };

  const handleRegenerate = (botMessageIndex: number) => {
    if (!isOnline) {
      toast.info(
        lang === "ml"
          ? "AI റീജനറേറ്റ് ചെയ്യാൻ ഇന്റർനെറ്റ് ആവശ്യമാണ്."
          : "Regenerating AI replies requires an internet connection."
      );
      return;
    }
    // Find the user message right before this bot message
    for (let i = botMessageIndex - 1; i >= 0; i--) {
      if (messages[i]?.role === "user") {
        const prompt = messages[i].text;
        const targetBot = messages[botMessageIndex]?.botId ?? activeBotId;
        converseMutation.mutate({
          botId: targetBot,
          message: prompt,
          lang,
          speak: autoPlayVoice,
        });
        return;
      }
    }
  };

  const handleCopy = (msg: ChatMessage) => {
    navigator.clipboard?.writeText(msg.text);
    setCopiedId(msg.id);
    toast.success("Copied to clipboard");
    setTimeout(() => setCopiedId(null), 1800);
  };

  // =========================================================================
  // MODE 1: 3D BOTS & TALK (Stitch 2x2 Companion Gallery + Live Voice Talk)
  // =========================================================================
  if (mode === "studio" || compact) {
    const talkingBot = STITCH_BOTS.find(b => b.id === voiceTalkBotId) ?? null;

    return (
      <div className="max-w-5xl mx-auto flex flex-col gap-6">
        <div>
          <h1 className="text-[28px] leading-[1.2] font-semibold tracking-tight text-[#181C1B] dark:text-[#E6EAE8]">
            {lang === "ml" ? "നിങ്ങളുടെ തണൽ സഹായികൾ" : "Your THANAL companions"}
          </h1>
          <p className="text-sm text-[#525B58] dark:text-[#9BA5A1] mt-1">
            {lang === "ml"
              ? "തത്സമയ മലയാളം/English ശബ്ദ സംഭാഷണം തുടങ്ങാനോ ചാറ്റിലേക്ക് പോകാനോ ഒരു സഹായിയെ തിരഞ്ഞെടുക്കാം."
              : "Pick a companion for live voice conversation with their exact ElevenLabs voice, or open them in Chat."}
          </p>
        </div>

        {/* Live Voice Talk Session Bar (when Start voice talk is clicked) */}
        {talkingBot && (
          <div className="p-5 rounded-xl bg-[#E3F2EF] dark:bg-[#0B4D45] border border-[#005F55]/25 dark:border-[#7CD6C8]/25 flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <img
                  src={talkingBot.image}
                  alt={talkingBot.name}
                  className="w-12 h-12 rounded-full object-cover border border-[#005F55]/30 bg-white"
                />
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-base text-[#003D36] dark:text-[#BCECE4]">
                      {talkingBot.name} · {talkingBot.nameMl}
                    </span>
                    <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-white/80 dark:bg-[#111413]/70 text-[#005F55] dark:text-[#7CD6C8]">
                      {speakingBotId === talkingBot.id
                        ? "Speaking..."
                        : listening
                          ? "Listening (Sarvam AI)..."
                          : converseMutation.isPending
                            ? "Thinking..."
                            : "Voice Ready"}
                    </span>
                  </div>
                  <p className="text-xs text-[#003D36]/80 dark:text-[#BCECE4]/80">
                    {sttStatus ||
                      (listening
                        ? lang === "ml"
                          ? "സംസാരിച്ചുകഴിഞ്ഞാൽ മൈക്ക് വീണ്ടും അമർത്തുക."
                          : "Tap the mic button again when you finish speaking."
                        : lang === "ml"
                          ? "മൈക്ക് അമർത്തി മലയാളത്തിലോ ഇംഗ്ലീഷിലോ സംസാരിക്കൂ."
                          : "Tap Speak to talk in Malayalam, Manglish, or English.")}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => startSarvamRecording(talkingBot.id)}
                  disabled={converseMutation.isPending || transcribeMutation.isPending}
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                    listening
                      ? "bg-[#BA1A1A] text-white"
                      : "bg-[#005F55] dark:bg-[#7CD6C8] text-white dark:text-[#00332D] hover:opacity-90"
                  }`}
                >
                  {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                  <span>{listening ? "Stop & Send" : "Speak now"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    stopAudio();
                    if (listening) {
                      mediaRecorderRef.current?.stop();
                      setListening(false);
                    }
                    setVoiceTalkBotId(null);
                    setVoiceTalkReply(null);
                  }}
                  aria-label="Close voice talk"
                  className="p-2 rounded-lg text-[#003D36] dark:text-[#BCECE4] hover:bg-black/5 dark:hover:bg-white/10"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {voiceTalkReply && voiceTalkReply.botId === talkingBot.id && (
              <div className="p-4 rounded-lg bg-white dark:bg-[#111413] border border-[#E2E6E4] dark:border-[#2C3331] space-y-2">
                <p className="text-xs text-[#525B58] dark:text-[#9BA5A1]">
                  You: “{voiceTalkReply.userText}”
                </p>
                <p className="text-sm text-[#181C1B] dark:text-[#E6EAE8] leading-relaxed">
                  {voiceTalkReply.replyText}
                </p>
                <button
                  type="button"
                  onClick={() =>
                    playAudioClip(
                      talkingBot.id,
                      voiceTalkReply.replyText,
                      voiceTalkReply.audioBase64,
                      voiceTalkReply.audioMimeType
                    )
                  }
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#005F55] dark:text-[#7CD6C8] hover:underline"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  <span>Replay {talkingBot.name}&apos;s voice</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* 2x2 Companion Cards matching Stitch 3d_bots_talk_desktop.html */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {STITCH_BOTS.map(bot => {
            const isSpeaking = speakingBotId === bot.id;
            return (
              <article
                key={bot.id}
                className="p-5 rounded-xl bg-[#F6F8F7] dark:bg-[#171B1A] border border-[#E2E6E4] dark:border-[#2C3331] flex flex-col justify-between gap-5"
              >
                <div className="flex items-start gap-4">
                  <img
                    src={bot.image}
                    alt={`${bot.name} companion`}
                    className="w-20 h-20 rounded-xl object-cover shrink-0 border border-[#E2E6E4] dark:border-[#2C3331] bg-white dark:bg-[#111413]"
                  />
                  <div className="min-w-0 flex flex-col gap-1">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: bot.dotColor }}
                      />
                      <h2 className="text-lg font-semibold text-[#181C1B] dark:text-[#E6EAE8]">
                        {bot.name}
                      </h2>
                      <span className="text-sm text-[#525B58] dark:text-[#9BA5A1]">
                        {bot.nameMl}
                      </span>
                    </div>
                    <span className="text-xs font-medium text-[#005F55] dark:text-[#7CD6C8]">
                      {lang === "ml" ? bot.roleMl : bot.roleEn}
                    </span>
                    <p className="text-sm text-[#525B58] dark:text-[#9BA5A1] leading-relaxed mt-0.5">
                      {lang === "ml" ? bot.descMl : bot.descEn}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setVoiceTalkBotId(bot.id);
                      setVoiceTalkReply(null);
                      startSarvamRecording(bot.id);
                    }}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#005F55] dark:bg-[#7CD6C8] text-white dark:text-[#00332D] text-sm font-medium hover:opacity-90 transition-opacity"
                  >
                    <Mic className="w-4 h-4" />
                    <span>{lang === "ml" ? "സംസാരിച്ചു തുടങ്ങാം" : "Start voice talk"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => playBotIntro(bot)}
                    aria-label={`Hear ${bot.name}'s exact voice`}
                    title={`Hear ${bot.name}'s exact voice`}
                    className="min-w-11 min-h-11 inline-flex items-center justify-center px-3 py-2 rounded-lg bg-white dark:bg-[#111413] border border-[#E2E6E4] dark:border-[#2C3331] text-[#181C1B] dark:text-[#E6EAE8] text-sm font-medium hover:bg-[#EFF2F0] dark:hover:bg-[#1E2321] transition-colors"
                  >
                    <Volume2 className={`w-4 h-4 ${isSpeaking ? "text-[#005F55] dark:text-[#7CD6C8] animate-pulse" : ""}`} />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      playTapChime();
                      if (onOpenInChat) {
                        onOpenInChat(bot.id);
                      }
                    }}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-white dark:bg-[#111413] border border-[#E2E6E4] dark:border-[#2C3331] text-[#181C1B] dark:text-[#E6EAE8] text-sm font-medium hover:bg-[#EFF2F0] dark:hover:bg-[#1E2321] transition-colors"
                  >
                    <MessageSquare className="w-4 h-4" />
                    <span>{lang === "ml" ? "ചാറ്റിൽ തുറക്കാം" : "Open in chat"}</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    );
  }

  // =========================================================================
  // MODE 2: THANAL CHAT (Stitch Claude/Manus-inspired Calm AI Chat Workspace)
  // =========================================================================
  const activeBot = STITCH_BOTS.find(b => b.id === activeBotId) ?? STITCH_BOTS[0];

  return (
    <div className="flex flex-col h-full min-h-[calc(100vh-3.5rem)]">
      {/* Scrollable Conversation Area */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-6 sm:py-8">
        <div className="max-w-[740px] mx-auto flex flex-col gap-6">
          {/* Dismissible Onboarding Tip */}
          {showOnboarding && (
            <section
              aria-label="Getting started with THANAL"
              className="p-4 rounded-xl bg-[#F6F8F7] dark:bg-[#171B1A] border border-[#E2E6E4] dark:border-[#2C3331] flex items-start justify-between gap-4"
            >
              <div className="flex items-start gap-3">
                <img
                  src="/assets/stitch/logo.png"
                  alt=""
                  className="w-8 h-8 object-contain shrink-0 mt-0.5 rounded"
                />
                <div className="flex flex-col gap-0.5">
                  <p className="text-sm font-semibold text-[#181C1B] dark:text-[#E6EAE8]">
                    {lang === "ml"
                      ? "ഒരു സഹായിയെ തിരഞ്ഞെടുക്കാം, അല്ലെങ്കിൽ Auto Select ഉപയോഗിക്കാം."
                      : "Choose a companion, or let THANAL choose one for you."}
                  </p>
                  <p className="text-xs text-[#525B58] dark:text-[#9BA5A1] leading-relaxed">
                    {lang === "ml"
                      ? "Auto Select നിങ്ങളുടെ സന്ദേശം അനുസരിച്ച് ആശ, നീല, കുട്ടി, തണൽ എന്നിവരിൽ ശരിയായ ആളെ തിരഞ്ഞെടുക്കും."
                      : "Auto Select matches your message to Aasha, Neela, Kutti, or Thanal. Speak in Malayalam or English anytime using Sarvam AI."}
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Dismiss tip"
                onClick={() => {
                  setShowOnboarding(false);
                  localStorage.setItem("thanal_stitch_onboarding_dismissed", "true");
                }}
                className="w-7 h-7 rounded-lg flex items-center justify-center text-[#525B58] dark:text-[#9BA5A1] hover:bg-[#EFF2F0] dark:hover:bg-[#1E2321] shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </section>
          )}

          {/* Empty / Welcome State */}
          {messages.length === 0 ? (
            <section className="py-10 sm:py-16 flex flex-col items-center text-center gap-4">
              <img
                src="/assets/stitch/logo.png"
                alt="THANAL"
                className="w-12 h-12 object-contain rounded-lg"
              />
              <div className="flex flex-col gap-1.5 max-w-lg">
                <h1 className="text-3xl sm:text-[36px] leading-[1.15] font-semibold tracking-tight text-[#181C1B] dark:text-[#E6EAE8]">
                  {lang === "ml"
                    ? "ഇന്ന് ഞാൻ എങ്ങനെ സഹായിക്കാം?"
                    : "How can I help you today?"}
                </h1>
                <p className="text-base text-[#525B58] dark:text-[#9BA5A1]">
                  {lang === "ml"
                    ? "ശാന്തമായ വഴികാട്ടലിനും ദിനചര്യകൾക്കും നിങ്ങളുടെ കൂടെയുള്ള തണൽ സഹായി."
                    : "Your calm companion for guidance, routines, and everyday support."}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 w-full max-w-2xl pt-4">
                <button
                  type="button"
                  onClick={() =>
                    handleSend("Guide me through a quiet 2-minute breathing exercise.")
                  }
                  className="p-4 rounded-xl bg-[#F6F8F7] dark:bg-[#171B1A] border border-[#E2E6E4] dark:border-[#2C3331] text-left hover:bg-[#EFF2F0] dark:hover:bg-[#1E2321] transition-colors"
                >
                  <span className="block text-sm font-medium text-[#181C1B] dark:text-[#E6EAE8] mb-1">
                    {lang === "ml" ? "2 മിനിറ്റ് ശാന്തത" : "2-minute calm reset"}
                  </span>
                  <span className="block text-xs text-[#525B58] dark:text-[#9BA5A1]">
                    {lang === "ml"
                      ? "പതുക്കെ ശ്വാസം എടുത്ത് മനസ്സ് ശാന്തമാക്കാം."
                      : "Guide me through a quiet breathing exercise."}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    handleSend("Naale schoolil sports day undu. Step by step prepare cheyyanam.")
                  }
                  className="p-4 rounded-xl bg-[#F6F8F7] dark:bg-[#171B1A] border border-[#E2E6E4] dark:border-[#2C3331] text-left hover:bg-[#EFF2F0] dark:hover:bg-[#1E2321] transition-colors"
                >
                  <span className="block text-sm font-medium text-[#181C1B] dark:text-[#E6EAE8] mb-1">
                    {lang === "ml" ? "ഒരു ദിവസം പ്ലാൻ ചെയ്യാം" : "Break down a task"}
                  </span>
                  <span className="block text-xs text-[#525B58] dark:text-[#9BA5A1]">
                    {lang === "ml"
                      ? "സ്കൂൾ സ്പോർട്സ് ഡേ ചെറിയ പടികളാക്കാം."
                      : "Turn an overwhelming day into clear steps."}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    handleSend("Draft a gentle update for my family Care Circle about today.")
                  }
                  className="p-4 rounded-xl bg-[#F6F8F7] dark:bg-[#171B1A] border border-[#E2E6E4] dark:border-[#2C3331] text-left hover:bg-[#EFF2F0] dark:hover:bg-[#1E2321] transition-colors"
                >
                  <span className="block text-sm font-medium text-[#181C1B] dark:text-[#E6EAE8] mb-1">
                    {lang === "ml" ? "കെയർ സർക്കിൾ കുറിപ്പ്" : "Care Circle check-in"}
                  </span>
                  <span className="block text-xs text-[#525B58] dark:text-[#9BA5A1]">
                    {lang === "ml"
                      ? "കുടുംബാംഗങ്ങൾക്ക് ഒരു ചെറിയ അപ്‌ഡേറ്റ് എഴുതാം."
                      : "Draft a gentle update for my family group."}
                  </span>
                </button>
              </div>

              {onOpenCalmMode && (
                <button
                  type="button"
                  onClick={() => {
                    playCalmBell();
                    onOpenCalmMode();
                  }}
                  className="mt-2 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#E3F2EF] dark:bg-[#0B4D45] text-[#003D36] dark:text-[#BCECE4] text-xs font-medium hover:opacity-90"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>
                    {lang === "ml"
                      ? "ഇപ്പോൾ തന്നെ ശാന്തത മോഡ് (1-Tap Calm Mode) തുറക്കാം"
                      : "Need immediate quiet? Open 1-Tap Calm Mode"}
                  </span>
                </button>
              )}
            </section>
          ) : (
            /* Active Conversation Thread */
            <div className="flex flex-col gap-6">
              {messages.map((msg, idx) => {
                if (msg.role === "user") {
                  return (
                    <div key={msg.id} className="flex flex-col items-end gap-1">
                      <div className="max-w-[82%] px-4 py-2.5 rounded-xl bg-[#EFF2F0] dark:bg-[#1E2321] text-[#181C1B] dark:text-[#E6EAE8]">
                        <p className="text-[15px] leading-relaxed whitespace-pre-wrap">
                          {msg.text}
                        </p>
                      </div>
                      <span className="text-[11px] font-mono text-[#525B58] dark:text-[#9BA5A1]">
                        {msg.time}
                      </span>
                    </div>
                  );
                }

                const bot = STITCH_BOTS.find(b => b.id === msg.botId) ?? activeBot;
                const isSpeaking = speakingBotId === bot.id;

                return (
                  <article key={msg.id} className="flex items-start gap-3.5">
                    <div className="w-8 h-8 rounded-full overflow-hidden bg-[#F6F8F7] dark:bg-[#171B1A] border border-[#E2E6E4] dark:border-[#2C3331] shrink-0 mt-0.5">
                      <img
                        src={bot.image}
                        alt={bot.name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="flex-1 min-w-0 flex flex-col gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-[#181C1B] dark:text-[#E6EAE8]">
                          {bot.name}
                        </span>
                        <span className="text-xs text-[#525B58] dark:text-[#9BA5A1]">
                          {bot.nameMl} · {lang === "ml" ? bot.roleMl : bot.roleEn}
                        </span>
                        {msg.emotionLabel && (
                          <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-[#E3F2EF] dark:bg-[#0B4D45] text-[#003D36] dark:text-[#BCECE4]">
                            {msg.emotionLabel}
                          </span>
                        )}
                        {msg.provider === "offline-fallback" && (
                          <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-200">
                            {lang === "ml" ? "ഓഫ്‌ലൈൻ / ടെംപ്ലേറ്റ് മറുപടി" : "Offline / Fallback Reply"}
                          </span>
                        )}
                        <span className="text-[11px] font-mono text-[#525B58] dark:text-[#9BA5A1]">
                          {msg.time}
                        </span>
                      </div>

                      <div className="text-[15px] leading-[1.65] text-[#181C1B] dark:text-[#E6EAE8] max-w-prose whitespace-pre-wrap">
                        {msg.text}
                      </div>

                      {msg.provider === "offline-fallback" && (
                        <p className="text-[11px] text-[#525B58] dark:text-[#9BA5A1]">
                          {lang === "ml"
                            ? "കുറിപ്പ്: ഇത് ദൈനംദിന സഹായം മാത്രമാണ് — മെഡിക്കൽ അല്ലെങ്കിൽ അടിയന്തര ചികിത്സാ നിർദ്ദേശമല്ല (DISHA 1056 / 112)."
                            : "Daily support guidance only — not medical, clinical, or crisis advice. For emergencies call 112 or DISHA 1056."}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-1 pt-0.5">
                        <button
                          type="button"
                          onClick={() =>
                            playAudioClip(
                              bot.id,
                              msg.text,
                              msg.audioBase64,
                              msg.audioMimeType
                            )
                          }
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium text-[#525B58] dark:text-[#9BA5A1] hover:bg-[#F6F8F7] dark:hover:bg-[#171B1A] hover:text-[#181C1B] dark:hover:text-[#E6EAE8] transition-colors"
                        >
                          <Volume2 className={`w-3.5 h-3.5 ${isSpeaking ? "text-[#005F55] dark:text-[#7CD6C8] animate-pulse" : ""}`} />
                          <span>{isSpeaking ? "Playing..." : "Replay voice"}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCopy(msg)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium text-[#525B58] dark:text-[#9BA5A1] hover:bg-[#F6F8F7] dark:hover:bg-[#171B1A] hover:text-[#181C1B] dark:hover:text-[#E6EAE8] transition-colors"
                        >
                          {copiedId === msg.id ? (
                            <Check className="w-3.5 h-3.5 text-[#005F55] dark:text-[#7CD6C8]" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          <span>{copiedId === msg.id ? "Copied" : "Copy"}</span>
                        </button>
                        <button
                          type="button"
                          disabled={converseMutation.isPending}
                          onClick={() => handleRegenerate(idx)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium text-[#525B58] dark:text-[#9BA5A1] hover:bg-[#F6F8F7] dark:hover:bg-[#171B1A] hover:text-[#181C1B] dark:hover:text-[#E6EAE8] transition-colors disabled:opacity-50"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          <span>Regenerate</span>
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}

              {converseMutation.isPending && (
                <div className="flex items-center gap-3 text-sm text-[#525B58] dark:text-[#9BA5A1]">
                  <Loader2 className="w-4 h-4 animate-spin text-[#005F55] dark:text-[#7CD6C8]" />
                  <span>
                    {lang === "ml"
                      ? "തണൽ മറുപടി തയ്യാറാക്കുന്നു..."
                      : "Companion is thinking & preparing voice..."}
                  </span>
                </div>
              )}

              <div ref={scrollEndRef} />
            </div>
          )}
        </div>
      </div>

      {/* Bottom Floating Composer matching Stitch thanal_chat_desktop.html */}
      <div className="px-4 sm:px-6 pb-5 pt-2 bg-white dark:bg-[#111413] shrink-0">
        <div className="max-w-[740px] mx-auto flex flex-col gap-2">
          {sttStatus && (
            <div
              role="status"
              aria-live="polite"
              className="text-xs font-medium text-[#005F55] dark:text-[#7CD6C8] flex items-center gap-2 px-1"
            >
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>{sttStatus}</span>
            </div>
          )}

          <div className="rounded-xl bg-[#F6F8F7] dark:bg-[#171B1A] border border-[#E2E6E4] dark:border-[#2C3331] focus-within:border-[#005F55] dark:focus-within:border-[#7CD6C8] transition-colors">
            <label htmlFor="thanal-chat-composer" className="sr-only">
              {lang === "ml" ? "തണൽ ചാറ്റ് സന്ദേശം" : "Message THANAL"}
            </label>
            <textarea
              id="thanal-chat-composer"
              rows={2}
              value={inputText}
              onChange={e => setInputText(e.target.value)}
              onKeyDown={e => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
              placeholder={
                lang === "ml"
                  ? "മലയാളത്തിലോ ഇംഗ്ലീഷിലോ ടൈപ്പ് ചെയ്യൂ അല്ലെങ്കിൽ മൈക്ക് അമർത്തി സംസാരിക്കൂ..."
                  : "Message THANAL in Malayalam, Manglish, or English..."
              }
              className="w-full resize-none bg-transparent px-4 pt-3.5 pb-2 text-[15px] text-[#181C1B] dark:text-[#E6EAE8] placeholder:text-[#525B58] dark:placeholder:text-[#9BA5A1] focus:outline-none"
            />

            {/* Composer Toolbar: Companion Picker + Sarvam AI Mic + Send */}
            <div className="px-3 pb-3 pt-1 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setRoutingMode("auto")}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                    routingMode === "auto"
                      ? "bg-[#E3F2EF] dark:bg-[#0B4D45] text-[#003D36] dark:text-[#BCECE4]"
                      : "text-[#525B58] dark:text-[#9BA5A1] hover:bg-[#EFF2F0] dark:hover:bg-[#1E2321]"
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Auto Select</span>
                </button>

                {STITCH_BOTS.map(bot => {
                  const selected = routingMode === "manual" && activeBotId === bot.id;
                  return (
                    <button
                      key={bot.id}
                      type="button"
                      onClick={() => {
                        setRoutingMode("manual");
                        setActiveBotId(bot.id);
                      }}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                        selected
                          ? "bg-[#E3F2EF] dark:bg-[#0B4D45] text-[#003D36] dark:text-[#BCECE4]"
                          : "text-[#525B58] dark:text-[#9BA5A1] hover:bg-[#EFF2F0] dark:hover:bg-[#1E2321]"
                      }`}
                    >
                      <span
                        className="w-2 h-2 rounded-full"
                        style={{ backgroundColor: bot.dotColor }}
                      />
                      <span>{bot.name}</span>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => startSarvamRecording()}
                  disabled={transcribeMutation.isPending}
                  title="Speak in Malayalam, Manglish, or English (Sarvam AI)"
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                    listening
                      ? "bg-[#BA1A1A] text-white"
                      : "bg-white dark:bg-[#111413] border border-[#E2E6E4] dark:border-[#2C3331] text-[#181C1B] dark:text-[#E6EAE8] hover:bg-[#EFF2F0] dark:hover:bg-[#1E2321]"
                  }`}
                >
                  {listening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                  <span>{listening ? "Stop" : "Voice"}</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleSend()}
                  disabled={!inputText.trim() || converseMutation.isPending}
                  aria-label="Send message"
                  className="inline-flex items-center justify-center min-w-11 min-h-11 rounded-lg bg-[#005F55] dark:bg-[#7CD6C8] text-white dark:text-[#00332D] hover:opacity-90 disabled:opacity-40 transition-opacity"
                >
                  {converseMutation.isPending ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Send className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>
          </div>

          <p className="text-[11px] text-center text-[#525B58] dark:text-[#9BA5A1]">
            {lang === "ml"
              ? "തണൽ പിന്തുണയ്ക്ക് വേണ്ടിയാണ് — അടിയന്തര സഹായത്തിന് കേരള ദിശ 1056 വിളിക്കുക."
              : "THANAL offers gentle daily support — for urgent help in Kerala, call DISHA 1056."}
          </p>
        </div>
      </div>
    </div>
  );
}
