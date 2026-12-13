import { prefersReducedMotion, REDUCED_MOTION_EVENT } from "@/lib/gsapSetup";
import { CALM_NEED_CARDS, CalmNeedCard, Language } from "@shared/thanalData";
import { speakText, stopSpeaking } from "@/lib/speech";
import { playCalmBell, playTapChime } from "@/lib/sensoryFeedback";
import { Clock, Droplets, HeartHandshake, Shield, Sparkles, Volume2, VolumeX, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

interface CalmModeOverlayProps {
  open: boolean;
  lang: Language;
  onClose: () => void;
}

export function CalmModeOverlay({ open, lang, onClose }: CalmModeOverlayProps) {
  const [phase, setPhase] = useState<"in" | "out">("in");
  const [secondsLeft, setSecondsLeft] = useState(4);
  const [activeCard, setActiveCard] = useState<CalmNeedCard | null>(null);
  const [playingAasha, setPlayingAasha] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(() => prefersReducedMotion());
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    const sync = () => setReducedMotion(prefersReducedMotion());
    window.addEventListener(REDUCED_MOTION_EVENT, sync);
    return () => window.removeEventListener(REDUCED_MOTION_EVENT, sync);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        stopSpeaking();
        if (audioRef.current) audioRef.current.pause();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) {
      stopSpeaking();
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      setPlayingAasha(false);
      setActiveCard(null);
      setPhase("in");
      setSecondsLeft(4);
      return;
    }

    const tick = window.setInterval(() => {
      setSecondsLeft(prev => {
        if (prev <= 1) {
          setPhase(p => (p === "in" ? "out" : "in"));
          return 4;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(tick);
  }, [open]);

  if (!open) return null;

  const renderNeedIcon = (icon: CalmNeedCard["icon"]) => {
    switch (icon) {
      case "volume":
        return <VolumeX className="w-7 h-7" />;
      case "water":
        return <Droplets className="w-7 h-7" />;
      case "shield":
        return <Shield className="w-7 h-7" />;
      case "clock":
        return <Clock className="w-7 h-7" />;
    }
  };

  const playAashaStudioVoice = () => {
    stopSpeaking();
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    playCalmBell();
    const audio = new Audio("/assets/voices/aasha.mp3");
    audioRef.current = audio;
    setPlayingAasha(true);
    audio.onended = () => setPlayingAasha(false);
    audio.onerror = () => {
      setPlayingAasha(false);
      speakText(
        lang === "ml"
          ? "സാവധാനം ശ്വാസം എടുക്കാം... ഇനി പതുക്കെ ശ്വാസം വിടാം. നിങ്ങൾ സുരക്ഷിതനാണ്."
          : "Breathe in slowly... now breathe out gently. Take all the time you need.",
        lang
      );
    };
    audio.play().catch(() => {
      setPlayingAasha(false);
      speakText(
        lang === "ml"
          ? "സാവധാനം ശ്വാസം എടുക്കാം... ഇനി പതുക്കെ ശ്വാസം വിടാം. നിങ്ങൾ സുരക്ഷിതനാണ്."
          : "Breathe in slowly... now breathe out gently. Take all the time you need.",
        lang
      );
    });
  };

  const handleCardTap = (card: CalmNeedCard) => {
    playTapChime();
    setActiveCard(card);
    speakText(lang === "ml" ? card.speakMl : card.speakEn, lang);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={lang === "ml" ? "ശാന്തത മോഡ്" : "Calm Mode"}
      className="fixed inset-0 z-50 overflow-y-auto flex flex-col bg-gradient-to-b from-[#EAF5FF] via-[#F2FBF7] to-[#E4F4EE] text-[#0F2F2A]"
    >
      {/* Soft ambient glass glow orbs */}
      <div className="pointer-events-none fixed -top-20 -left-16 w-80 h-80 rounded-full bg-sky-300/30 blur-3xl" />
      <div className="pointer-events-none fixed bottom-0 -right-16 w-96 h-96 rounded-full bg-emerald-300/30 blur-3xl" />

      <div className="relative z-10 max-w-4xl w-full mx-auto px-4 sm:px-6 py-5 sm:py-7 flex-1 flex flex-col justify-between gap-6">
        {/* Frosted Glassmorphic Calm Header */}
        <div className="bg-white/65 backdrop-blur-2xl border border-white/90 shadow-[0_12px_36px_-14px_rgba(15,47,42,0.14)] rounded-3xl px-4 sm:px-6 py-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="/assets/stitch/aasha.png"
              alt="Aasha Calm Companion"
              className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl object-contain shrink-0 drop-shadow"
              onError={e => {
                e.currentTarget.style.display = "none";
              }}
            />
            <div className="min-w-0">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-800">
                <Sparkles className="w-3.5 h-3.5" />
                <span>{lang === "ml" ? "1-ടാപ്പ് ശാന്തത മോഡ്" : "1-Tap Calm Mode · ശാന്തത മോഡ്"}</span>
              </div>
              <h2 className="text-lg sm:text-2xl font-extrabold text-[#0F2F2A] leading-relaxed">
                {lang === "ml" ? "ധൃതി വേണ്ട. നിങ്ങൾ സുരക്ഷിതനാണ്." : "No rush. You are safe here."}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              stopSpeaking();
              if (audioRef.current) audioRef.current.pause();
              onClose();
            }}
            className="min-h-12 px-4 sm:px-5 rounded-full bg-white/85 hover:bg-white border border-slate-200/80 text-[#0F2F2A] font-bold text-sm inline-flex items-center gap-1.5 shadow-sm transition-all active:scale-95 shrink-0"
          >
            <X className="w-5 h-5" />
            <span>{lang === "ml" ? "തിരികെ" : "Exit"}</span>
          </button>
        </div>

        {activeCard ? (
          /* Full-Screen High-Contrast Bystander Card */
          <div className="bg-white/80 backdrop-blur-2xl rounded-[32px] border-2 border-emerald-500/40 p-6 sm:p-10 shadow-[0_24px_60px_-20px_rgba(16,185,129,0.25)] text-center flex flex-col items-center gap-5 my-auto">
            <div className="w-20 h-20 rounded-3xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center shadow-lg">
              {renderNeedIcon(activeCard.icon)}
            </div>
            <h3 className="text-3xl sm:text-4xl font-extrabold text-[#0F2F2A] leading-tight">
              {activeCard.labelMl}
            </h3>
            <p className="text-xl sm:text-2xl font-bold text-emerald-700">
              {activeCard.labelEn}
            </p>
            <div className="bg-white/90 rounded-2xl p-5 max-w-xl w-full text-left space-y-2 border border-emerald-100 shadow-inner">
              <p className="text-xs font-bold uppercase tracking-wider text-emerald-700 flex items-center gap-1.5">
                <HeartHandshake className="w-4 h-4" />
                <span>{lang === "ml" ? "സഹായിക്കുന്നവരോട്" : "Message for people nearby"}</span>
              </p>
              <p className="text-base font-semibold text-slate-900">{activeCard.bystanderNoteMl}</p>
              <p className="text-sm text-slate-600">{activeCard.bystanderNoteEn}</p>
            </div>
            <div className="flex flex-wrap justify-center gap-3 w-full pt-1">
              <button
                type="button"
                onClick={() => {
                  playTapChime();
                  speakText(lang === "ml" ? activeCard.speakMl : activeCard.speakEn, lang);
                }}
                className="min-h-14 px-7 rounded-full bg-gradient-to-r from-emerald-600 to-teal-600 text-white font-bold text-base inline-flex items-center gap-2.5 shadow-lg hover:brightness-105 active:scale-95 transition-all"
              >
                <Volume2 className="w-5 h-5" />
                <span>{lang === "ml" ? "വീണ്ടും കേൾക്കാം" : "Speak Again"}</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveCard(null)}
                className="min-h-14 px-7 rounded-full bg-white/85 border border-slate-200 text-[#0F2F2A] font-bold text-base hover:bg-white transition-all"
              >
                {lang === "ml" ? "മറ്റു കാർഡുകൾ കാണാം" : "Back to Need Cards"}
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Luminous Frosted-Glass Breathing Halo */}
            <div className="flex flex-col items-center justify-center py-2">
              <div className="relative w-52 h-52 sm:w-60 sm:h-60 flex items-center justify-center">
                <div
                  className={`absolute inset-0 rounded-full bg-gradient-to-br from-sky-300/40 via-emerald-300/35 to-teal-300/40 border border-white/80 blur-[1px] ${
                    reducedMotion
                      ? ""
                      : `transition-transform duration-[4000ms] ease-in-out ${
                          phase === "in" ? "scale-105 opacity-95" : "scale-75 opacity-55"
                        }`
                  }`}
                />
                <div
                  className={`absolute inset-5 rounded-full bg-white/55 backdrop-blur-xl border border-white/90 shadow-inner ${
                    reducedMotion
                      ? ""
                      : `transition-transform duration-[4000ms] ease-in-out ${
                          phase === "in" ? "scale-100" : "scale-90"
                        }`
                  }`}
                />
                <div className="relative z-10 w-36 h-36 sm:w-40 sm:h-40 rounded-full bg-white/90 backdrop-blur-2xl shadow-[0_14px_34px_-12px_rgba(16,185,129,0.28)] border border-white flex flex-col items-center justify-center text-center px-3">
                  <span className="text-3xl font-extrabold text-emerald-800 tabular-nums leading-none">
                    {secondsLeft}
                  </span>
                  <span
                    aria-live="polite"
                    className="text-base sm:text-lg font-extrabold text-[#0F2F2A] mt-1.5 leading-relaxed"
                  >
                    {phase === "in"
                      ? lang === "ml"
                        ? "ശ്വാസം എടുക്കാം"
                        : "Breathe In"
                      : lang === "ml"
                        ? "ശ്വാസം വിടാം"
                        : "Breathe Out"}
                  </span>
                  <span className="text-[11px] font-semibold text-slate-700 mt-0.5">
                    {phase === "in" ? "പതുക്കെ · Slowly" : "സാവധാനം · Gently"}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={playAashaStudioVoice}
                className={`mt-5 min-h-12 px-6 rounded-full font-bold text-sm inline-flex items-center gap-2.5 shadow-md transition-all active:scale-95 ${
                  playingAasha
                    ? "bg-emerald-600 text-white"
                    : "bg-white/80 backdrop-blur-xl border border-white text-[#0F2F2A] hover:bg-white"
                }`}
              >
                <Volume2
                  className={`w-4 h-4 ${
                    playingAasha
                      ? reducedMotion
                        ? "text-white"
                        : "animate-pulse"
                      : "text-emerald-700"
                  }`}
                />
                <span>
                  {playingAasha
                    ? lang === "ml"
                      ? "ആശ സംസാരിക്കുന്നു..."
                      : "Aasha is speaking..."
                    : lang === "ml"
                      ? "ആശയുടെ ശബ്ദത്തിൽ ശ്വസന സഹായം"
                      : "Play Aasha's Calm Studio Voice"}
                </span>
              </button>
            </div>

            {/* 4 Oversized Frosted-Glass Tap-to-Speak Malayalam Need Cards */}
            <div>
              <p className="text-xs sm:text-sm font-bold text-emerald-800 mb-3 text-center">
                {lang === "ml"
                  ? "സംസാരിക്കാൻ ബുദ്ധിമുട്ടാണെങ്കിൽ ഒരു കാർഡ് തൊടുക — ഉച്ചത്തിൽ പറയും & മറ്റുള്ളവർക്ക് കാണിക്കാം"
                  : "Tap any card to speak aloud in Malayalam & show anyone nearby"}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4">
                {CALM_NEED_CARDS.map(card => (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() => handleCardTap(card)}
                    className="group min-h-24 p-4 sm:p-5 rounded-3xl bg-white/75 backdrop-blur-2xl border border-white/95 hover:border-emerald-400 hover:bg-white/95 text-left flex items-center gap-4 shadow-[0_12px_32px_-16px_rgba(15,47,42,0.16)] transition-all active:scale-[0.98]"
                  >
                    <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-emerald-50 to-sky-50 border border-emerald-200/70 text-emerald-700 group-hover:from-emerald-600 group-hover:to-teal-600 group-hover:text-white flex items-center justify-center shrink-0 transition-colors">
                      {renderNeedIcon(card.icon)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-base sm:text-lg font-extrabold text-[#0F2F2A] leading-snug">
                        {card.labelMl}
                      </div>
                      <div className="text-xs sm:text-sm font-semibold text-slate-600 mt-0.5">
                        {card.labelEn}
                      </div>
                    </div>
                    <Volume2 className="w-4 h-4 text-emerald-600/60 group-hover:text-emerald-600 shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
