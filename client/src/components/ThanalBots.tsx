import { playCalmBell, playTapChime } from "@/lib/sensoryFeedback";
import { Language } from "@shared/sahachariData";
import { ArrowUpRight } from "lucide-react";
import { useLocation } from "wouter";

interface ThanalBotsProps {
  lang: Language;
  onOpenCalmMode: () => void;
}

const BOTS = [
  {
    id: "aasha",
    name: "Aasha · ആശ",
    svg: "/assets/bots/aasha-bot.svg",
    accent: "text-[#E05A3F]",
    badgeBg: "bg-orange-50 border-orange-200/70",
    taskEn: "Instant Calm Mode",
    taskMl: "ഉടൻ ശാന്തമാകൂ മോഡ്",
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
    name: "Neela · നീല",
    svg: "/assets/bots/neela-bot.svg",
    accent: "text-[#2563EB]",
    badgeBg: "bg-blue-50 border-blue-200/70",
    taskEn: "Visual Step Navigator",
    taskMl: "അടുത്ത പടി സഹായി",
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
    name: "Kutti · കുട്ടി",
    svg: "/assets/bots/kutti-bot.svg",
    accent: "text-violet-600",
    badgeBg: "bg-violet-50 border-violet-200/70",
    taskEn: "Malayalam Voice AI",
    taskMl: "മലയാളം ശബ്ദ AI",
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
    name: "Thanal · തണൽ",
    svg: "/assets/bots/thanal-bot.svg",
    accent: "text-emerald-600",
    badgeBg: "bg-emerald-50 border-emerald-200/70",
    taskEn: "Care Handoff & A4 Card",
    taskMl: "കെയർ & A4 കാർഡ്",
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

  const handleBotClick = (route: string) => {
    if (route === "calm") {
      playCalmBell();
      onOpenCalmMode();
      return;
    }
    playTapChime();
    setLocation(route);
  };

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5 text-left">
      {BOTS.map(bot => (
        <button
          key={bot.id}
          type="button"
          onClick={() => handleBotClick(bot.route)}
          className="bot-card group thanal-glass-strong rounded-[28px] p-5 flex flex-col justify-between gap-4 hover:-translate-y-2 hover:shadow-xl transition-all duration-300 text-left"
        >
          <div>
            <div className="flex items-center justify-between gap-2 mb-3">
              <span
                className={`text-[11px] font-bold px-2.5 py-1 rounded-full border ${bot.badgeBg} ${bot.accent}`}
              >
                {lang === "ml" ? bot.taskMl : bot.taskEn}
              </span>
              <ArrowUpRight className="w-4 h-4 text-slate-300 group-hover:text-[#0F172A] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
            </div>

            <div className="w-28 h-28 mx-auto my-2 flex items-center justify-center">
              <img
                src={bot.svg}
                alt={bot.name}
                className="glass-float w-28 h-28 object-contain group-hover:scale-110 transition-transform duration-300"
              />
            </div>

            <h3 className="font-bold text-lg text-[#0F172A] mt-2 text-center">{bot.name}</h3>
            <p className="text-xs text-slate-500 mt-1.5 leading-relaxed text-center">
              {lang === "ml" ? bot.descMl : bot.descEn}
            </p>
          </div>

          <div className="pt-3 border-t border-slate-100 text-center">
            <span className={`text-xs font-bold ${bot.accent} group-hover:underline`}>
              {lang === "ml" ? bot.actionMl : bot.actionEn} →
            </span>
          </div>
        </button>
      ))}
    </div>
  );
}
