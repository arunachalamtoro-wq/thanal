import { playCalmBell, playTapChime } from "@/lib/sensoryFeedback";
import { speakText } from "@/lib/speech";
import { trpc } from "@/lib/trpc";
import { Language } from "@shared/sahachariData";
import {
  ArrowRight,
  Loader2,
  Mic,
  MicOff,
  Send,
  Sparkles,
  Volume2,
  Wand2,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link } from "wouter";

export type BotId = "aasha" | "neela" | "kutti" | "thanal";

interface BotSpec {
  id: BotId;
  name: string;
  nameMl: string;
  roleEn: string;
  roleMl: string;
  image: string;
  voiceClip: string;
  ring: string;
  accent: string;
  prompts: string[];
}

const BOTS: BotSpec[] = [
  {
    id: "aasha",
    name: "Aasha",
    nameMl: "ആശ",
    roleEn: "Calm & Breathing",
    roleMl: "ശാന്തത സഹായി",
    image: "/manus-storage/public/async-images/B8ksOdKUb9Vr59ixqEDiJw/image-1.webp",
    voiceClip: "/assets/voices/aasha.mp3",
    ring: "ring-rose-400/70 bg-rose-50",
    accent: "text-[#E05A3F]",
    prompts: [
      "It is too loud on the Kochi Water Metro right now",
      "Help me breathe slowly for 1 minute",
    ],
  },
  {
    id: "neela",
    name: "Neela",
    nameMl: "നീല",
    roleEn: "Step Navigator",
    roleMl: "വഴികാട്ടി",
    image: "/manus-storage/public/async-images/B8ksOdKUb9Vr59ixqEDiJw/image-2.webp",
    voiceClip: "/assets/voices/neela.mp3",
    ring: "ring-sky-400/70 bg-sky-50",
    accent: "text-sky-600",
    prompts: [
      "What is my next step at Kakkanad Water Metro jetty?",
      "Give me a gentle 2-minute warning before boarding the bus",
    ],
  },
  {
    id: "kutti",
    name: "Kutti",
    nameMl: "കുട്ടി",
    roleEn: "Voice AI Builder",
    roleMl: "മലയാളം AI",
    image: "/manus-storage/public/async-images/B8ksOdKUb9Vr59ixqEDiJw/image-3.webp",
    voiceClip: "/assets/voices/kutti.mp3",
    ring: "ring-blue-500/70 bg-blue-50",
    accent: "text-[#2563EB]",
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
    image: "/manus-storage/public/async-images/B8ksOdKUb9Vr59ixqEDiJw/image-4.webp",
    voiceClip: "/assets/voices/thanal.mp3",
    ring: "ring-emerald-500/70 bg-emerald-50",
    accent: "text-emerald-700",
    prompts: [
      "How does the Smart Emergency QR Care Passport protect privacy?",
      "Write a short WhatsApp handoff note for my BUDS teacher",
    ],
  },
];

interface ChatMessage {
  id: string;
  role: "user" | "bot";
  botId?: BotId;
  text: string;
  provider?: string;
  voiceProvider?: string;
  audioBase64?: string | null;
  audioMimeType?: string | null;
}

interface ThanalBotsProps {
  lang: Language;
  compact?: boolean;
  onOpenCalmMode?: () => void;
}

export function ThanalBots({ lang, compact = false }: ThanalBotsProps) {
  const [routingMode, setRoutingMode] = useState<"auto" | "manual">("auto");
  const [activeBotId, setActiveBotId] = useState<BotId>("kutti");
  const [inputText, setInputText] = useState("");
  const [listening, setListening] = useState(false);
  const [sttStatus, setSttStatus] = useState<string | null>(null);
  const [speakingBotId, setSpeakingBotId] = useState<BotId | null>(null);
  const [lastProvider, setLastProvider] = useState("OpenRouter Free");
  const [lastVoice, setLastVoice] = useState("ElevenLabs Live");
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      role: "bot",
      botId: "kutti",
      text:
        lang === "ml"
          ? "നമസ്കാരം! മലയാളത്തിലോ ഇംഗ്ലീഷിലോ സംസാരിച്ചാൽ മതി — ശബ്ദത്തിന് അനുസരിച്ച് ശരിയായ 3D സഹായി (ആശ, നീല, കുട്ടി, തണൽ) ഉടൻ മറുപടി നൽകും."
          : "Hi! Speak or type anything in Malayalam, Manglish, or English — Auto-Select picks the right companion (Aasha, Neela, Kutti, or Thanal) automatically and replies in their exact voice.",
      provider: "OpenRouter Free",
      voiceProvider: "Kutti Studio Voice",
    },
  ]);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const threadEndRef = useRef<HTMLDivElement>(null);

  const transcribeMutation = trpc.voice.transcribeBase64.useMutation();
  const converseMutation = trpc.bots.converse.useMutation();

  const activeBot = BOTS.find(b => b.id === activeBotId) ?? BOTS[2];

  useEffect(() => {
    threadEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  const playBotAudio = (botId: BotId, audioBase64?: string | null, mimeType?: string | null) => {
    playDynamicReply(botId, "", audioBase64, mimeType, true);
  };

  const playDynamicReply = (
    botId: BotId,
    replyText: string,
    audioBase64?: string | null,
    mimeType?: string | null,
    allowIntroClip = false
  ) => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    const spec = BOTS.find(b => b.id === botId) ?? BOTS[2];
    if (audioBase64 && mimeType) {
      const audio = new Audio(`data:${mimeType};base64,${audioBase64}`);
      audioRef.current = audio;
      setSpeakingBotId(botId);
      audio.onended = () => setSpeakingBotId(null);
      audio.onerror = () => {
        setSpeakingBotId(null);
        if (replyText) speakText(replyText, lang);
      };
      audio.play().catch(() => {
        setSpeakingBotId(null);
        if (replyText) speakText(replyText, lang);
      });
      return;
    }
    if (replyText) {
      setSpeakingBotId(botId);
      speakText(replyText, lang);
      window.setTimeout(() => setSpeakingBotId(null), Math.min(8000, Math.max(2200, replyText.length * 55)));
      return;
    }
    if (allowIntroClip) {
      const audio = new Audio(spec.voiceClip);
      audioRef.current = audio;
      setSpeakingBotId(botId);
      audio.onended = () => setSpeakingBotId(null);
      audio.play().catch(() => setSpeakingBotId(null));
    }
  };

  const handleSend = async (overrideText?: string) => {
    const text = (overrideText ?? inputText).trim();
    if (!text || converseMutation.isPending) return;
    playTapChime();
    setInputText("");

    setMessages(prev => [...prev, { id: `u-${Date.now()}`, role: "user", text }]);

    try {
      const res = await converseMutation.mutateAsync({
        botId: routingMode === "auto" ? "auto" : activeBotId,
        message: text,
        lang,
        speak: true,
      });
      const chosenBot = (res.botId as BotId) || activeBotId;
      setActiveBotId(chosenBot);
      setLastProvider(res.provider);
      setLastVoice(res.voiceProvider);

      setMessages(prev => [
        ...prev,
        {
          id: `b-${Date.now()}`,
          role: "bot",
          botId: chosenBot,
          text: res.replyText,
          provider: res.provider,
          voiceProvider: res.voiceProvider,
          audioBase64: res.audioBase64,
          audioMimeType: res.audioMimeType,
        },
      ]);

      playDynamicReply(chosenBot, res.replyText, res.audioBase64, res.audioMimeType, false);
    } catch {
      const fallbackSpec = BOTS.find(b => b.id === activeBotId) ?? BOTS[2];
      const offlineText =
        lang === "ml"
          ? "ഓഫ്‌ലൈൻ മോഡിലാണ് — ശാന്തമായി ശ്വാസം എടുക്കാം, ഓരോ പടിയായി നമുക്ക് ചെയ്യാം."
          : "Offline mode active — take one calm breath, we can do this one small step at a time.";
      setMessages(prev => [
        ...prev,
        {
          id: `b-${Date.now()}`,
          role: "bot",
          botId: fallbackSpec.id,
          text: offlineText,
          provider: "Offline Fallback",
          voiceProvider: "Device Voice",
        },
      ]);
      playDynamicReply(fallbackSpec.id, offlineText, null, null, false);
    }
  };

  const toggleMic = async () => {
    if (listening && recorderRef.current) {
      recorderRef.current.stop();
      setListening(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported("audio/webm")
        ? "audio/webm"
        : "audio/mp4";
      const rec = new MediaRecorder(stream, { mimeType });
      chunksRef.current = [];
      rec.ondataavailable = e => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      rec.onstop = async () => {
        stream.getTracks().forEach(t => t.stop());
        const cleanMime = mimeType.split(";")[0].trim() || "audio/webm";
        const blob = new Blob(chunksRef.current, { type: cleanMime });
        setSttStatus(lang === "ml" ? "Sarvam AI ശബ്ദം മനസ്സിലാക്കുന്നു..." : "Transcribing via Sarvam AI...");
        const reader = new FileReader();
        reader.onloadend = async () => {
          const base64 = String(reader.result || "").split(",")[1];
          if (!base64) {
            setSttStatus(null);
            return;
          }
          try {
            const res = await transcribeMutation.mutateAsync({
              audioBase64: base64,
              mimeType: cleanMime,
              language: lang,
            });
            if (res.text) {
              setSttStatus(`Sarvam AI (${res.provider}): "${res.text}"`);
              setInputText(res.text);
              void handleSend(res.text);
            } else {
              setSttStatus(null);
            }
          } catch {
            setSttStatus(lang === "ml" ? "ശബ്ദം വ്യക്തമായില്ല — വീണ്ടും ശ്രമിക്കാം" : "Could not catch audio — please try again");
          }
        };
        reader.readAsDataURL(blob);
      };
      recorderRef.current = rec;
      rec.start();
      playCalmBell();
      setListening(true);
    } catch {
      setListening(false);
    }
  };

  // Compact Homepage frosted showcase cards linking cleanly to /app?tab=bots
  if (compact) {
    return (
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {BOTS.map(bot => (
          <Link
            key={bot.id}
            href="/app?tab=bots"
            className="bot-card thanal-frosted-card rounded-3xl p-5 flex flex-col items-center text-center gap-3 hover:-translate-y-1 transition-all"
          >
            <div
              className={`w-20 h-20 rounded-full ring-2 ${bot.ring} p-2 flex items-center justify-center shadow-sm`}
            >
              <img
                src={bot.image}
                alt={bot.name}
                className="w-full h-full object-contain drop-shadow"
              />
            </div>
            <div>
              <h3 className="font-bold text-base text-black">
                {bot.name} <span className={`${bot.accent} font-semibold`}>· {bot.nameMl}</span>
              </h3>
              <p className="text-xs font-medium text-black mt-0.5">
                {lang === "ml" ? bot.roleMl : bot.roleEn}
              </p>
            </div>
            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#2563EB]">
              {lang === "ml" ? "സംസാരിക്കാം" : "Talk Live"} <ArrowRight className="w-3 h-3" />
            </span>
          </Link>
        ))}
      </div>
    );
  }

  // Full Claude / Gemini / Manus-Style Agent Workspace inside /app?tab=bots
  return (
    <div className="max-w-4xl mx-auto space-y-3.5">
      {/* Compact Top Control Bar: 2 Routing Modes + Small Rounded 3D Bot Avatars */}
      <div className="thanal-frosted-card rounded-[26px] p-3.5 sm:p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center p-1 rounded-full bg-slate-100/90 border border-slate-200/80">
            <button
              type="button"
              onClick={() => {
                playTapChime();
                setRoutingMode("auto");
              }}
              className={`h-8 px-3.5 rounded-full text-xs font-bold inline-flex items-center gap-1.5 transition-all ${
                routingMode === "auto"
                  ? "bg-[#111111] text-white shadow-xs"
                  : "text-black hover:bg-white/70"
              }`}
            >
              <Wand2 className="w-3.5 h-3.5 text-sky-400" />
              <span>{lang === "ml" ? "ശബ്ദം വഴി ഓട്ടോ-സെലക്ട്" : "Auto-Select by Speech"}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                playTapChime();
                setRoutingMode("manual");
              }}
              className={`h-8 px-3.5 rounded-full text-xs font-bold inline-flex items-center gap-1.5 transition-all ${
                routingMode === "manual"
                  ? "bg-[#111111] text-white shadow-xs"
                  : "text-black hover:bg-white/70"
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
              <span>{lang === "ml" ? "സഹായിയെ തിരഞ്ഞെടുക്കാം" : "Pick Agent"}</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-[11px] font-bold text-emerald-800">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              {lastProvider}
            </span>
            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-violet-50 border border-violet-200 text-[11px] font-bold text-violet-800">
              <Volume2 className="w-3 h-3" />
              {lastVoice}
            </span>
          </div>
        </div>

        {/* Small Rounded 3D Bot Avatars */}
        <div className="flex items-center gap-2 sm:gap-3 overflow-x-auto pb-0.5">
          {BOTS.map(bot => {
            const isSelected = activeBotId === bot.id;
            const isSpeaking = speakingBotId === bot.id;
            return (
              <button
                key={bot.id}
                type="button"
                onClick={() => {
                  playTapChime();
                  setRoutingMode("manual");
                  setActiveBotId(bot.id);
                  playBotAudio(bot.id);
                }}
                className={`group flex items-center gap-2 px-2.5 py-1.5 rounded-full border transition-all shrink-0 ${
                  isSelected
                    ? "bg-white border-slate-900 shadow-sm scale-[1.02]"
                    : "bg-white/65 border-slate-200/80 hover:bg-white"
                }`}
              >
                <div
                  className={`relative w-9 h-9 rounded-full ring-2 ${bot.ring} p-1 flex items-center justify-center transition-transform ${
                    isSpeaking ? "scale-110 animate-pulse" : "group-hover:scale-105"
                  }`}
                >
                  <img
                    src={bot.image}
                    alt={bot.name}
                    className="w-full h-full object-contain"
                  />
                </div>
                <div className="text-left pr-1">
                  <div className="text-xs font-extrabold text-black leading-none">
                    {bot.name} <span className={`${bot.accent} font-semibold`}>· {bot.nameMl}</span>
                  </div>
                  <div className="text-[10px] font-semibold text-black/70 mt-0.5">
                    {lang === "ml" ? bot.roleMl : bot.roleEn}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Clean Claude / Gemini / Manus Conversational Canvas */}
      <div className="thanal-frosted-card rounded-[26px] p-4 sm:p-5 flex flex-col min-h-[380px] max-h-[540px]">
        <div className="flex-1 overflow-y-auto space-y-3.5 pr-1">
          {messages.map(msg => {
            const botSpec = BOTS.find(b => b.id === msg.botId) ?? activeBot;
            if (msg.role === "user") {
              return (
                <div key={msg.id} className="flex justify-end">
                  <div className="max-w-[82%] rounded-2xl rounded-br-sm bg-[#111111] text-white px-4 py-2.5 text-sm font-medium shadow-xs">
                    {msg.text}
                  </div>
                </div>
              );
            }
            return (
              <div key={msg.id} className="flex items-start gap-3">
                <div
                  className={`w-9 h-9 rounded-full ring-2 ${botSpec.ring} p-1 shrink-0 mt-0.5`}
                >
                  <img
                    src={botSpec.image}
                    alt={botSpec.name}
                    className="w-full h-full object-contain"
                  />
                </div>
                <div className="max-w-[84%] rounded-2xl rounded-tl-sm bg-white/95 border border-slate-200/80 px-4 py-3 shadow-xs space-y-1.5">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-xs font-extrabold text-black">
                      {botSpec.name} · {botSpec.nameMl}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        playDynamicReply(
                          botSpec.id,
                          msg.text,
                          msg.audioBase64,
                          msg.audioMimeType,
                          false
                        )
                      }
                      className="text-[11px] font-bold text-[#2563EB] inline-flex items-center gap-1 hover:underline"
                    >
                      <Volume2 className="w-3 h-3" /> Replay
                    </button>
                  </div>
                  <p className="text-sm text-black leading-relaxed">{msg.text}</p>
                  {(msg.provider || msg.voiceProvider) && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      {msg.provider && (
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                          {msg.provider}
                        </span>
                      )}
                      {msg.voiceProvider && (
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-violet-50 text-violet-700">
                          {msg.voiceProvider}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}

          {sttStatus && (
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-sky-50 border border-sky-200 text-xs font-semibold text-sky-900">
              <Mic className="w-3.5 h-3.5 text-[#2563EB]" />
              <span>{sttStatus}</span>
            </div>
          )}

          {converseMutation.isPending && (
            <div className="flex items-center gap-2.5 text-xs font-bold text-black/70 pl-1">
              <Loader2 className="w-4 h-4 animate-spin text-[#2563EB]" />
              <span>
                {routingMode === "auto"
                  ? "Auto-selecting the best companion via OpenRouter Free..."
                  : `${activeBot.name} is thinking via OpenRouter Free...`}
              </span>
            </div>
          )}
          <div ref={threadEndRef} />
        </div>

        {/* 1-Tap Quick Ask Chips */}
        <div className="flex flex-wrap gap-1.5 pt-3 mt-3 border-t border-slate-200/70">
          {activeBot.prompts.map(prompt => (
            <button
              key={prompt}
              type="button"
              onClick={() => void handleSend(prompt)}
              className="px-3 py-1.5 rounded-full bg-white/90 border border-slate-200 text-xs font-semibold text-black hover:border-[#2563EB] hover:bg-blue-50/60 transition-all"
            >
              {prompt}
            </button>
          ))}
        </div>

        {/* Floating Pill Composer with Sarvam AI Malayalam->Manglish & English Mic */}
        <form
          onSubmit={e => {
            e.preventDefault();
            void handleSend();
          }}
          className="mt-3 flex items-center gap-2 rounded-full bg-white border border-slate-300/90 px-2.5 py-1.5 shadow-sm focus-within:border-[#2563EB]"
        >
          <button
            type="button"
            onClick={() => void toggleMic()}
            disabled={transcribeMutation.isPending}
            className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 transition-all ${
              listening
                ? "bg-rose-600 text-white animate-pulse"
                : "bg-blue-50 text-[#2563EB] hover:bg-blue-100"
            }`}
            title="Speak in Malayalam (auto-converted to Manglish) or English via Sarvam AI"
          >
            {transcribeMutation.isPending ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : listening ? (
              <MicOff className="w-4 h-4" />
            ) : (
              <Mic className="w-4 h-4" />
            )}
          </button>

          <input
            type="text"
            value={inputText}
            onChange={e => setInputText(e.target.value)}
            placeholder={
              listening
                ? "Listening via Sarvam AI (Malayalam -> Manglish & English)..."
                : "Ask anything in Malayalam, Manglish, or English..."
            }
            className="flex-1 bg-transparent text-sm text-black placeholder:text-slate-500 focus:outline-none px-1"
          />

          <button
            type="submit"
            disabled={!inputText.trim() || converseMutation.isPending}
            className="h-10 px-4 rounded-full bg-[#111111] text-white font-bold text-xs inline-flex items-center gap-1.5 disabled:opacity-40 hover:bg-[#262626] transition-all shrink-0"
          >
            <Send className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Send</span>
          </button>
        </form>
      </div>
    </div>
  );
}
