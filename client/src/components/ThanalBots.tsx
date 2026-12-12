import { gsap, prefersReducedMotion } from "@/lib/gsapSetup";
import { playCalmBell, playRoutineReady, playTapChime } from "@/lib/sensoryFeedback";
import { speakText } from "@/lib/speech";
import { Language } from "@shared/sahachariData";
import { ArrowUpRight, Sparkles, Volume2 } from "lucide-react";
import { useState } from "react";
import { useLocation } from "wouter";

interface ThanalBotsProps {
  lang: Language;
  onOpenCalmMode: () => void;
}

const BOTS = [
  {
    id: "aasha",
    index: "01",
    name: "Aasha",
    nameMl: "ആശ",
    image: "/manus-storage/public/async-images/B8ksOdKUb9Vr59ixqEDiJw/image-1.webp",
    accent: "text-[#E05A3F]",
    glow: "rgba(224, 90, 63, 0.16)",
    badgeBg: "bg-orange-50/90 border-orange-200/80",
    taskEn: "Instant Calm Mode",
    taskMl: "ഉടൻ ശാന്തമാകൂ",
    taglineEn: "Breathe slower. Feel safe.",
    taglineMl: "പതുക്കെ ശ്വസിക്കാം, പേടിക്കേണ്ട.",
    voiceMl: "നമസ്കാരം, ഞാൻ ആശ. ശബ്ദം കൂടുമ്പോൾ നമുക്ക് പതുക്കെ ശ്വസിക്കാം.",
    voiceEn: "Hello, I am Aasha. Whenever things feel loud, we can breathe slowly together.",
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
    image: "/manus-storage/public/async-images/B8ksOdKUb9Vr59ixqEDiJw/image-2.webp",
    accent: "text-[#2563EB]",
    glow: "rgba(37, 99, 235, 0.16)",
    badgeBg: "bg-blue-50/90 border-blue-200/80",
    taskEn: "Step Navigator",
    taskMl: "അടുത്ത പടി സഹായി",
    taglineEn: "One calm step at a time.",
    taglineMl: "ഒരു സമയം ഒരു പടി മാത്രം.",
    voiceMl: "നമസ്കാരം, ഞാൻ നീല. വാട്ടർ മെട്രോയും ബസ്സും ഓരോ പടിയായി നമുക്ക് പോകാം.",
    voiceEn: "Hello, I am Neela. Let us move through Water Metro, bus, and school one calm step at a time.",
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
    image: "/manus-storage/public/async-images/B8ksOdKUb9Vr59ixqEDiJw/image-3.webp",
    accent: "text-violet-600",
    glow: "rgba(124, 58, 237, 0.16)",
    badgeBg: "bg-violet-50/90 border-violet-200/80",
    taskEn: "Malayalam Voice AI",
    taskMl: "മലയാളം ശബ്ദ AI",
    taglineEn: "Speak it. We break it down.",
    taglineMl: "പറയൂ, ചെറിയ പടികളാക്കാം.",
    voiceMl: "നമസ്കാരം, ഞാൻ കുട്ടി. മലയാളത്തിലോ മംഗ്ലീഷിലോ പറയൂ, ഞാൻ സ്റ്റെപ്പുകൾ ഉണ്ടാക്കിത്തരാം.",
    voiceEn: "Hi, I am Kutti. Speak in Malayalam or Manglish and I will turn any task into calm steps.",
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
    image: "/manus-storage/public/async-images/B8ksOdKUb9Vr59ixqEDiJw/image-4.webp",
    accent: "text-emerald-600",
    glow: "rgba(5, 150, 105, 0.16)",
    badgeBg: "bg-emerald-50/90 border-emerald-200/80",
    taskEn: "Care & ₹5 A4 Card",
    taskMl: "കെയർ & A4 കാർഡ്",
    taglineEn: "Share care, online or paper.",
    taglineMl: "WhatsApp + ₹5 A4 കാർഡ്.",
    voiceMl: "നമസ്കാരം, ഞാൻ തണൽ. നിങ്ങളുടെ കെയർ പാസ്‌പോർട്ടും A4 കാർഡും ഞാൻ സൂക്ഷിക്കാം.",
    voiceEn: "Hello, I am Thanal. I keep your WhatsApp Care Passport and printable A4 pocket cards ready.",
    descEn:
      "Remembers what calms best, sends 1-tap WhatsApp Care Passports, and prints ₹5 QR pocket cards.",
    descMl:
      "WhatsApp വഴി കെയർ പാസ്‌പോർട്ട് അയക്കുകയും ₹5 A4 QR കാർഡ് പ്രിന്റ് ചെയ്യുകയും ചെയ്യുന്നു.",
    actionEn: "Open Care Circle",
    actionMl: "കെയർ ഹാൻഡ്ഓഫ്",
    route: "/app?tab=care",
  },
] as const;

export function ThanalBots({ lang, onOpenCalmMode }: ThanalBotsProps) {
  const [, setLocation] = useLocation();
  const [activeId, setActiveId] = useState<string>("aasha");

  const activeBot = BOTS.find(b => b.id === activeId) ?? BOTS[0];

  const handleLaunch = (route: string) => {
    if (route === "calm") {
      playCalmBell();
      onOpenCalmMode();
      return;
    }
    playTapChime();
    setLocation(route);
  };

  const handleVoiceGreet = (bot: (typeof BOTS)[number], e: React.MouseEvent) => {
    e.stopPropagation();
    setActiveId(bot.id);
    playRoutineReady();
    speakText(lang === "ml" ? bot.voiceMl : bot.voiceEn, lang);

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
                selected ? "ring-2 ring-[#2563EB]/40 shadow-xl" : "hover:shadow-lg"
              }`}
              style={{
                backgroundImage: `radial-gradient(circle at 80% 15%, ${bot.glow} 0%, transparent 60%)`,
              }}
            >
              {/* Oversized Creative Editorial Ghost Number */}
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
                    title={lang === "ml" ? "ശബ്ദം കേൾക്കാം" : "Hear bot greeting"}
                    className="w-8 h-8 rounded-full bg-white/90 border border-slate-200/80 text-slate-700 flex items-center justify-center hover:text-[#2563EB] hover:border-[#2563EB] transition-colors"
                    aria-label={`Hear ${bot.name} speak`}
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Floating 3D Pop-Out GPT-Image-2.5 Bot */}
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
                  <p className={`text-xs font-semibold mt-0.5 ${bot.accent}`}>
                    {lang === "ml" ? bot.taglineMl : bot.taglineEn}
                  </p>
                  <p className="text-xs text-slate-500 mt-2 leading-relaxed">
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
                  3D Live
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Interactive Selected Bot Spotlight Bar */}
      <div className="thanal-glass-strong rounded-[28px] p-5 sm:p-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-left">
        <div className="flex items-center gap-4">
          <img
            src={activeBot.image}
            alt={activeBot.name}
            className="w-16 h-16 rounded-2xl object-contain bg-slate-50/80 p-1.5 shrink-0"
          />
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#2563EB]">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Active Companion · {activeBot.name} ({activeBot.nameMl})</span>
            </div>
            <p className="text-sm sm:text-base font-semibold text-[#0F172A] mt-0.5">
              "{lang === "ml" ? activeBot.voiceMl : activeBot.voiceEn}"
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto">
          <button
            type="button"
            onClick={e => handleVoiceGreet(activeBot, e)}
            className="flex-1 sm:flex-none h-10 px-4 rounded-full bg-blue-50 text-[#2563EB] font-bold text-xs inline-flex items-center justify-center gap-1.5 hover:bg-blue-100"
          >
            <Volume2 className="w-3.5 h-3.5" />
            <span>{lang === "ml" ? "കേൾക്കാം" : "Hear Voice"}</span>
          </button>
          <button
            type="button"
            onClick={() => handleLaunch(activeBot.route)}
            className="flex-1 sm:flex-none h-10 px-5 rounded-full bg-[#111111] text-white font-bold text-xs inline-flex items-center justify-center gap-1.5 hover:bg-[#262626]"
          >
            <span>{lang === "ml" ? activeBot.actionMl : activeBot.actionEn}</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
