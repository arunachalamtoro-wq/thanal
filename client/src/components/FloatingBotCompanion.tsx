import { VoiceDictationButton } from "@/components/VoiceDictationButton";
import { playCalmBell, playRoutineReady, playTapChime } from "@/lib/sensoryFeedback";
import { speakText } from "@/lib/speech";
import { trpc } from "@/lib/trpc";
import { Language } from "@shared/thanalData";
import { Loader2, Pause, Send, ShieldAlert, Sparkles, Volume2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useLocation } from "wouter";

interface FloatingBotCompanionProps {
  lang: Language;
  onOpenCalmMode?: () => void;
}

const FLOATING_BOTS = [
  {
    id: "aasha",
    name: "Aasha",
    nameMl: "ആശ",
    role: "Calm Mode",
    audioSrc: "/assets/voices/aasha.mp3",
    image: "/assets/stitch/aasha.png",
    accent: "text-[#C94B32]",
    ring: "ring-orange-300/70",
  },
  {
    id: "neela",
    name: "Neela",
    nameMl: "നീല",
    role: "Steps",
    audioSrc: "/assets/voices/neela.mp3",
    image: "/assets/stitch/neela.png",
    accent: "text-[#1D4ED8]",
    ring: "ring-blue-300/70",
  },
  {
    id: "kutti",
    name: "Kutti",
    nameMl: "കുട്ടി",
    role: "Voice AI",
    audioSrc: "/assets/voices/kutti.mp3",
    image: "/assets/stitch/kutti.png",
    accent: "text-violet-700",
    ring: "ring-violet-300/70",
  },
  {
    id: "thanal",
    name: "Thanal",
    nameMl: "തണൽ",
    role: "Care QR",
    audioSrc: "/assets/voices/thanal.mp3",
    image: "/assets/stitch/thanal.png",
    accent: "text-emerald-700",
    ring: "ring-emerald-300/70",
  },
] as const;

export function FloatingBotCompanion({ lang, onOpenCalmMode }: FloatingBotCompanionProps) {
  const [, setLocation] = useLocation();
  const [open, setOpen] = useState(false);
  const [botId, setBotId] = useState<(typeof FLOATING_BOTS)[number]["id"]>("aasha");
  const [speaking, setSpeaking] = useState(false);
  const [input, setInput] = useState("");
  const [reply, setReply] = useState<{ text: string; isFallback?: boolean } | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const bot = FLOATING_BOTS.find(b => b.id === botId) ?? FLOATING_BOTS[0];
  const converseMutation = trpc.bots.converse.useMutation();

  useEffect(() => {
    return () => {
      audioRef.current?.pause();
    };
  }, []);

  const toggleVoice = () => {
    if (speaking) {
      audioRef.current?.pause();
      setSpeaking(false);
      return;
    }
    audioRef.current?.pause();
    const audio = new Audio(bot.audioSrc);
    audioRef.current = audio;
    setSpeaking(true);
    audio.onended = () => setSpeaking(false);
    audio.onerror = () => setSpeaking(false);
    audio.play().catch(() => setSpeaking(false));
  };

  const handleSend = async (text: string) => {
    const cleaned = text.trim();
    if (!cleaned) return;
    if (bot.id === "aasha") {
      playCalmBell();
    } else if (bot.id === "kutti") {
      playRoutineReady();
    } else {
      playTapChime();
    }
    setInput("");
    const online = typeof navigator === "undefined" ? true : navigator.onLine;
    if (!online) {
      const offlineReply =
        lang === "ml"
          ? `ഓഫ്‌ലൈൻ സഹായം: "${cleaned}" — പതുക്കെ ശ്വസിക്കാം, ഒരു സമയം ഒരു പടി മാത്രം. (AI ഇപ്പോൾ ലഭ്യമല്ല; അടിയന്തര സഹായത്തിന് 112 / DISHA 1056).`
          : `Offline local guidance: "${cleaned}" — breathe slowly and take one calm step at a time. (AI is offline; not medical/crisis advice — call 112 or DISHA 1056 in emergencies.)`;
      setReply({ text: offlineReply, isFallback: true });
      speakText(offlineReply, lang);
      return;
    }
    try {
      const res = await converseMutation.mutateAsync({
        botId: bot.id,
        message: cleaned,
        lang,
        speak: true,
      });
      const isFallback = res.provider === "offline-fallback";
      setReply({ text: res.replyText, isFallback });
      if (res.audioBase64 && res.audioMimeType) {
        audioRef.current?.pause();
        const audio = new Audio(`data:${res.audioMimeType};base64,${res.audioBase64}`);
        audioRef.current = audio;
        setSpeaking(true);
        audio.onended = () => setSpeaking(false);
        audio.onerror = () => {
          setSpeaking(false);
          speakText(res.replyText, lang);
        };
        audio.play().catch(() => {
          setSpeaking(false);
          speakText(res.replyText, lang);
        });
      } else {
        toggleVoice();
      }
    } catch {
      const fallback =
        lang === "ml"
          ? `ഞാൻ കൂടെയുണ്ട്. "${cleaned}" — പതുക്കെ ശ്വസിക്കാം, നിങ്ങൾ സുരക്ഷിതമാണ്. (AI ലഭ്യമല്ലാത്തതിനാൽ പ്രാദേശിക സഹായം കാണിക്കുന്നു.)`
          : `I'm right here. "${cleaned}" — breathe slowly with me, one calm step at a time. (Fallback guidance; not medical or crisis care.)`;
      setReply({ text: fallback, isFallback: true });
      speakText(fallback, lang);
    }
  };

  return (
    <div className="no-print fixed bottom-5 right-5 z-40 flex flex-col items-end gap-3">
      {open && (
        <div className="w-[320px] sm:w-[350px] thanal-glass-strong rounded-[28px] p-4 shadow-2xl border border-white/90 space-y-3">
          {/* Header */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <img
                src={bot.image}
                alt={bot.name}
                className="w-10 h-10 rounded-xl object-contain bg-slate-50 p-1"
              />
              <div>
                <p className="text-xs font-bold text-[#0F172A] flex items-center gap-1">
                  <span>
                    {bot.name} · {bot.nameMl}
                  </span>
                  <Sparkles className="w-3 h-3 text-[#2563EB]" />
                </p>
                <p className={`text-[11px] font-semibold ${bot.accent}`}>{bot.role} Helper</p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={toggleVoice}
                aria-label={`Play ${bot.name}'s voice`}
                className={`min-w-11 min-h-11 rounded-full flex items-center justify-center border ${
                  speaking
                    ? "bg-[#2563EB] text-white border-[#2563EB]"
                    : "bg-white text-slate-700 border-slate-300 hover:text-[#1D4ED8]"
                }`}
              >
                {speaking ? <Pause className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close floating companion"
                className="min-w-11 min-h-11 rounded-full bg-white text-slate-700 border border-slate-300 flex items-center justify-center hover:text-slate-900"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* 4-Bot Mini Switcher */}
          <div className="grid grid-cols-4 gap-1.5">
            {FLOATING_BOTS.map(b => (
              <button
                key={b.id}
                type="button"
                onClick={() => {
                  audioRef.current?.pause();
                  setSpeaking(false);
                  setBotId(b.id);
                  setReply(null);
                  playTapChime();
                }}
                className={`rounded-2xl p-1.5 flex flex-col items-center gap-0.5 border transition-all ${
                  b.id === botId
                    ? "bg-white border-[#2563EB] shadow-xs"
                    : "bg-white/60 border-transparent hover:bg-white/90"
                }`}
              >
                <img src={b.image} alt={b.name} className="w-8 h-8 object-contain" />
                <span className="text-[10px] font-bold text-slate-700">{b.name}</span>
              </button>
            ))}
          </div>

          {/* Speech-to-Text + Type Input */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <VoiceDictationButton
                lang={lang}
                label={lang === "ml" ? "സംസാരിക്കാം" : "Talk"}
                onTranscript={t => {
                  setInput(t);
                  handleSend(t);
                }}
              />
              {onOpenCalmMode && (
                <button
                  type="button"
                  onClick={() => {
                    playCalmBell();
                    setOpen(false);
                    onOpenCalmMode();
                  }}
                  className="h-9 px-3 rounded-full bg-[#E05A3F] text-white text-[11px] font-bold inline-flex items-center gap-1 hover:bg-[#C94B32]"
                >
                  <ShieldAlert className="w-3.5 h-3.5" />
                  <span>{lang === "ml" ? "ശാന്തമാകൂ" : "Calm Mode"}</span>
                </button>
              )}
            </div>
            <form
              onSubmit={e => {
                e.preventDefault();
                handleSend(input);
              }}
              className="flex items-center gap-1.5"
            >
              <label htmlFor="floating-bot-input" className="sr-only">
                {lang === "ml" ? `${bot.nameMl}-നോട് ചോദിക്കൂ` : `Ask ${bot.name}`}
              </label>
              <input
                id="floating-bot-input"
                type="text"
                value={input}
                onChange={e => setInput(e.target.value)}
                placeholder={
                  lang === "ml" ? `${bot.nameMl}-നോട് ചോദിക്കൂ...` : `Ask ${bot.name} anything...`
                }
                className="flex-1 min-h-11 rounded-full border border-slate-300 bg-white px-3.5 text-xs text-[#0F172A] focus:border-[#2563EB]"
              />
              <button
                type="submit"
                disabled={!input.trim() || converseMutation.isPending}
                aria-label="Send message to bot"
                className="min-w-11 min-h-11 rounded-full bg-[#111111] text-white flex items-center justify-center disabled:opacity-40"
              >
                {converseMutation.isPending ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
              </button>
            </form>
          </div>

          {reply && (
            <div
              role="status"
              aria-live="polite"
              className="rounded-2xl bg-blue-50/90 border border-blue-200 p-3 text-xs font-semibold text-[#0F172A] space-y-1 leading-relaxed"
            >
              {reply.isFallback && (
                <span className="inline-block text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-amber-100 text-amber-900">
                  {lang === "ml" ? "ഓഫ്‌ലൈൻ / ലോക്കൽ മറുപടി" : "Offline / Fallback Reply"}
                </span>
              )}
              <p>{reply.text}</p>
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              setOpen(false);
              setLocation("/app?tab=bots");
            }}
            className="w-full min-h-11 rounded-full bg-slate-100 hover:bg-slate-200 text-xs font-bold text-[#0F172A]"
          >
            {lang === "ml" ? "മുഴുവൻ ബോട്ട് സ്റ്റുഡിയോ തുറക്കാം →" : "Open Full Bot Studio in App →"}
          </button>
        </div>
      )}

      {/* Floating Tactile 3D Bot Pill Trigger */}
      <button
        type="button"
        onClick={() => {
          playTapChime();
          setOpen(o => !o);
        }}
        aria-label="Open Floating Companion Bot"
        className={`group thanal-glass-strong rounded-full pl-2 pr-4 py-1.5 flex items-center gap-2.5 shadow-xl ring-2 ${bot.ring} hover:scale-105 transition-transform`}
      >
        <img
          src={bot.image}
          alt={bot.name}
          className="w-10 h-10 object-contain drop-shadow-sm"
        />
        <div className="text-left">
          <div className="text-xs font-extrabold text-[#0F172A] leading-tight">
            {bot.name} · {bot.nameMl}
          </div>
          <div className="text-[10px] font-semibold text-[#2563EB]">
            {open ? "Tap to minimize" : lang === "ml" ? "സഹായത്തിന് ടാപ്പ് ചെയ്യൂ" : "Tap for calm help"}
          </div>
        </div>
      </button>
    </div>
  );
}
