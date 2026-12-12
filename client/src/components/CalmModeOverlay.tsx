import { CALM_NEED_CARDS, CalmNeedCard, Language } from "@shared/sahachariData";
import { speakText, stopSpeaking } from "@/lib/speech";
import { Clock, Droplets, Shield, Volume2, VolumeX, X } from "lucide-react";
import { useEffect, useState } from "react";

interface CalmModeOverlayProps {
  open: boolean;
  lang: Language;
  onClose: () => void;
}

export function CalmModeOverlay({ open, lang, onClose }: CalmModeOverlayProps) {
  const [phase, setPhase] = useState<"in" | "out">("in");
  const [activeCard, setActiveCard] = useState<CalmNeedCard | null>(null);

  useEffect(() => {
    if (!open) {
      stopSpeaking();
      setActiveCard(null);
      return;
    }
    const interval = window.setInterval(() => {
      setPhase(prev => (prev === "in" ? "out" : "in"));
    }, 4000);
    return () => window.clearInterval(interval);
  }, [open]);

  if (!open) return null;

  const renderNeedIcon = (icon: CalmNeedCard["icon"]) => {
    switch (icon) {
      case "volume":
        return <VolumeX className="w-8 h-8" />;
      case "water":
        return <Droplets className="w-8 h-8" />;
      case "shield":
        return <Shield className="w-8 h-8" />;
      case "clock":
        return <Clock className="w-8 h-8" />;
    }
  };

  const handleCardTap = (card: CalmNeedCard) => {
    setActiveCard(card);
    speakText(lang === "ml" ? card.speakMl : card.speakEn, lang);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={lang === "ml" ? "ശാന്തത മോഡ്" : "Calm Mode"}
      className="fixed inset-0 z-50 bg-[#E6F0EC] text-[#143D36] overflow-y-auto flex flex-col"
    >
      <div className="max-w-3xl w-full mx-auto px-4 py-6 sm:py-8 flex-1 flex flex-col justify-between gap-6">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wider text-[#1B5E53]">
              {lang === "ml" ? "ശാന്തത മോഡ് · Calm Mode" : "Calm Mode · ശാന്തത മോഡ്"}
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold mt-1">
              {lang === "ml" ? "ധൃതി വേണ്ട. നിങ്ങൾ സുരക്ഷിതനാണ്." : "No rush. You are safe here."}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              stopSpeaking();
              onClose();
            }}
            className="min-h-14 min-w-14 px-5 rounded-2xl bg-white/90 border-2 border-[#1B5E53]/30 text-[#143D36] font-semibold flex items-center gap-2 hover:bg-white transition-colors"
          >
            <X className="w-6 h-6" />
            <span>{lang === "ml" ? "തിരികെ" : "Exit"}</span>
          </button>
        </div>

        {activeCard ? (
          <div className="bg-white rounded-3xl border-2 border-[#1B5E53] p-6 sm:p-10 shadow-sm text-center flex flex-col items-center gap-5 my-auto">
            <div className="w-20 h-20 rounded-full bg-[#E6F0EC] text-[#1B5E53] flex items-center justify-center">
              {renderNeedIcon(activeCard.icon)}
            </div>
            <h3 className="text-3xl sm:text-4xl font-bold text-[#143D36]">
              {activeCard.labelMl}
            </h3>
            <p className="text-xl sm:text-2xl font-semibold text-[#1B5E53]">
              {activeCard.labelEn}
            </p>
            <div className="bg-[#FAF7F2] rounded-2xl p-5 max-w-xl w-full text-left space-y-2 border border-[#D5E3DD]">
              <p className="text-base font-medium text-[#182623]">{activeCard.bystanderNoteMl}</p>
              <p className="text-sm text-[#4C5F5A]">{activeCard.bystanderNoteEn}</p>
            </div>
            <div className="flex flex-wrap justify-center gap-3 w-full">
              <button
                type="button"
                onClick={() =>
                  speakText(lang === "ml" ? activeCard.speakMl : activeCard.speakEn, lang)
                }
                className="min-h-16 px-7 rounded-2xl bg-[#1B5E53] text-white font-semibold text-lg flex items-center gap-3 hover:bg-[#14473E]"
              >
                <Volume2 className="w-6 h-6" />
                <span>{lang === "ml" ? "വീണ്ടും കേൾക്കാം" : "Speak Again"}</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveCard(null)}
                className="min-h-16 px-7 rounded-2xl bg-[#E6F0EC] text-[#143D36] font-semibold text-lg hover:bg-[#D5E6DF]"
              >
                {lang === "ml" ? "മറ്റു കാർഡുകൾ കാണാം" : "Back to Need Cards"}
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="flex flex-col items-center justify-center py-4">
              <div className="relative w-44 h-44 sm:w-52 sm:h-52 flex items-center justify-center">
                <div className="calm-breathe-ring absolute inset-0 rounded-full bg-[#1B5E53]/15 border-2 border-[#1B5E53]/30" />
                <div className="w-32 h-32 sm:w-36 sm:h-36 rounded-full bg-white shadow-sm border border-[#1B5E53]/20 flex flex-col items-center justify-center text-center px-3 z-10">
                  <span className="text-lg font-bold text-[#1B5E53]">
                    {phase === "in"
                      ? lang === "ml"
                        ? "ശ്വാസം എടുക്കാം"
                        : "Breathe In"
                      : lang === "ml"
                        ? "ശ്വാസം വിടാം"
                        : "Breathe Out"}
                  </span>
                  <span className="text-xs text-[#4C5F5A] mt-1">
                    {phase === "in" ? "4 seconds · 4 സെക്കൻഡ്" : "4 seconds · 4 സെക്കൻഡ്"}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  speakText(
                    lang === "ml"
                      ? "സാവധാനം ശ്വാസം എടുക്കാം... ഇനി പതുക്കെ ശ്വാസം വിടാം. നിങ്ങൾ സുരക്ഷിതനാണ്."
                      : "Breathe in slowly... now breathe out gently. Take all the time you need.",
                    lang
                  )
                }
                className="mt-4 min-h-12 px-5 rounded-full bg-white/85 border border-[#1B5E53]/25 text-sm font-semibold text-[#143D36] flex items-center gap-2 hover:bg-white"
              >
                <Volume2 className="w-4 h-4 text-[#1B5E53]" />
                <span>{lang === "ml" ? "ശ്വസന നിർദ്ദേശം കേൾക്കാം" : "Play Voice Guidance"}</span>
              </button>
            </div>

            <div>
              <p className="text-sm font-semibold text-[#1B5E53] mb-3 text-center">
                {lang === "ml"
                  ? "സംസാരിക്കാൻ ബുദ്ധിമുട്ടാണെങ്കിൽ താഴെയുള്ള ഒരു കാർഡ് തൊടുക (ശബ്ദത്തോടെ കാണിക്കും)"
                  : "Tap a card to speak aloud and show anyone nearby"}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {CALM_NEED_CARDS.map(card => (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() => handleCardTap(card)}
                    className="min-h-24 p-5 rounded-2xl bg-white border-2 border-[#1B5E53]/20 hover:border-[#1B5E53] text-left flex items-center gap-4 shadow-xs transition-all"
                  >
                    <div className="w-14 h-14 rounded-2xl bg-[#E6F0EC] text-[#1B5E53] flex items-center justify-center shrink-0">
                      {renderNeedIcon(card.icon)}
                    </div>
                    <div className="min-w-0">
                      <div className="text-lg font-bold text-[#143D36] leading-snug">
                        {card.labelMl}
                      </div>
                      <div className="text-sm font-medium text-[#4C5F5A] mt-0.5">
                        {card.labelEn}
                      </div>
                    </div>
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
