import { CalmModeOverlay } from "@/components/CalmModeOverlay";
import { StepIcon } from "@/components/StepIcon";
import { gsap, prefersReducedMotion, useGSAP } from "@/lib/gsapSetup";
import { loadPreferredLang, savePreferredLang, speakText } from "@/lib/speech";
import { Language, PRESET_ROUTINES } from "@shared/sahachariData";
import {
  ArrowRight,
  Check,
  ChevronDown,
  HeartHandshake,
  Languages,
  MapPin,
  Mic,
  Printer,
  ShieldAlert,
  Sparkles,
  Volume2,
  X,
} from "lucide-react";
import { useRef, useState } from "react";
import { Link } from "wouter";

const HERO_SKY_IMAGE =
  "/manus-storage/public/async-images/VRku7a1Rkq5Wn1Y9YT2Pe8/image-1.webp";
const CALM_CREW_IMAGE =
  "/manus-storage/public/async-images/VRku7a1Rkq5Wn1Y9YT2Pe8/image-2.webp";
const THANAL_LOGO =
  "/manus-storage/public/async-images/VRku7a1Rkq5Wn1Y9YT2Pe8/image-3.webp";

const ACCORDION_ITEMS = [
  {
    id: "safe",
    titleEn: "Start in a safe space — zero login, zero overload",
    titleMl: "ലോഗിൻ ഇല്ലാതെ, ഉടൻ ശാന്തമായി തുടങ്ങാം",
    bodyEn:
      "Open Thanal on any ₹6,000 Android phone. One calm card at a time, gentle 2-minute transition warnings, and zero ticking timers or red alerts.",
    bodyMl:
      "ഏത് സാധാരണ ആൻഡ്രോയിഡ് ഫോണിലും ഇന്റർനെറ്റ് ഇല്ലാതെയും പ്രവർത്തിക്കും. ഒരു സമയം ഒരു പടി മാത്രം.",
  },
  {
    id: "voice",
    titleEn: "Speak naturally in Malayalam, Manglish, or English",
    titleMl: "മലയാളത്തിലോ മംഗ്ലീഷിലോ പറഞ്ഞു കൊടുത്താൽ മതി",
    bodyEn:
      "Caregivers and BUDS teachers dictate any difficult moment—like a noisy PHC blood test or Kochi Water Metro trip—and Thanal builds 4–5 sensory-safe steps aloud.",
    bodyMl:
      "ആശുപത്രി, ബസ്, വാട്ടർ മെട്രോ തുടങ്ങി ഏത് സാഹചര്യവും ശബ്ദം വഴി ചെറിയ പടികളാക്കാം.",
  },
  {
    id: "handoff",
    titleEn: "Share care without repeating trauma",
    titleMl: "വീണ്ടും വീണ്ടും വിശദീകരിക്കാതെ കെയർ ഹാൻഡ്ഓഫ്",
    bodyEn:
      "Log what triggered distress and what calmed in 2 taps, then send a structured bilingual Care Passport via WhatsApp or SMS to BUDS trainers, fathers, or ASHA workers.",
    bodyMl:
      "എന്ത് സഹായിച്ചു എന്ന് 2 ടാപ്പിൽ രേഖപ്പെടുത്തി WhatsApp വഴി ടീച്ചർക്കോ കുടുംബത്തിനോ അയക്കാം.",
  },
  {
    id: "paper",
    titleEn: "Works even when the phone battery dies",
    titleMl: "ഫോൺ ഇല്ലാത്തപ്പോഴും ₹5 A4 പോക്കറ്റ് കാർഡ്",
    bodyEn:
      "Every routine exports to a ₹5 printable A4 visual strip and laminated pocket Calm Card with a QR code that launches Malayalam voice guidance on any phone.",
    bodyMl:
      "എല്ലാ റൂട്ടീനും ₹5-ന് പ്രിന്റ് ചെയ്യാവുന്ന A4 കാർഡും ക്യു.ആർ കോഡുമായി മാറ്റാം.",
  },
];

export default function Home() {
  const [lang, setLang] = useState<Language>(() => loadPreferredLang());
  const [selectedRoutineIdx, setSelectedRoutineIdx] = useState(0);
  const [previewStep, setPreviewStep] = useState(0);
  const [openAccordion, setOpenAccordion] = useState("safe");
  const [calmOpen, setCalmOpen] = useState(false);
  const [videoReady, setVideoReady] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  const demoRoutine = PRESET_ROUTINES[selectedRoutineIdx] ?? PRESET_ROUTINES[0];
  const step = demoRoutine.steps[previewStep] ?? demoRoutine.steps[0];

  useGSAP(
    () => {
      if (prefersReducedMotion()) return;
      gsap.from(".hero-stagger", {
        y: 22,
        opacity: 0,
        duration: 0.78,
        stagger: 0.08,
        ease: "sahachariCalm",
        clearProps: "transform,opacity",
      });

      gsap.utils.toArray<HTMLElement>(".reveal-section").forEach(section => {
        gsap.from(section, {
          y: 26,
          opacity: 0,
          duration: 0.72,
          ease: "sahachariCalm",
          clearProps: "transform,opacity",
          scrollTrigger: {
            trigger: section,
            start: "top 86%",
            once: true,
          },
        });
      });

      gsap.to(".crew-float", {
        y: -6,
        duration: 3.4,
        repeat: -1,
        yoyo: true,
        stagger: 0.35,
        ease: "sine.inOut",
      });
    },
    { scope: rootRef }
  );

  const toggleLang = () => {
    const next: Language = lang === "ml" ? "en" : "ml";
    setLang(next);
    savePreferredLang(next);
  };

  return (
    <div ref={rootRef} className="min-h-screen bg-white text-[#0F172A] overflow-x-hidden">
      {/* Ultra-Clean Minimalist Header (AGENCE + MeetBlobs Style) */}
      <header className="sticky top-0 z-40 bg-white/85 backdrop-blur-xl border-b border-slate-100">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <Link href="/" className="flex items-center gap-2.5 shrink-0">
            <img
              src={THANAL_LOGO}
              alt="Thanal logo"
              className="w-8 h-8 rounded-lg object-contain"
            />
            <span className="font-display font-bold text-lg tracking-tight text-[#0F172A]">
              Thanal <span className="text-[#2563EB] font-semibold">· തണൽ</span>
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <a href="#crew" className="hover:text-[#0F172A] transition-colors">
              Calm Crew
            </a>
            <a href="#features" className="hover:text-[#0F172A] transition-colors">
              How it works
            </a>
            <a href="#evidence" className="hover:text-[#0F172A] transition-colors">
              Evidence
            </a>
            <a href="#sustainability" className="hover:text-[#0F172A] transition-colors">
              Kerala BUDS
            </a>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleLang}
              className="h-9 px-3 rounded-full bg-slate-50 border border-slate-200/80 text-xs font-semibold text-slate-700 flex items-center gap-1.5 hover:bg-slate-100 transition-colors"
            >
              <Languages className="w-3.5 h-3.5 text-[#2563EB]" />
              <span>{lang === "ml" ? "English" : "മലയാളം"}</span>
            </button>
            <Link
              href="/app"
              className="h-9 px-4 rounded-full bg-[#111111] text-white font-semibold text-xs sm:text-sm inline-flex items-center gap-1.5 hover:bg-[#262626] transition-all"
            >
              <span>{lang === "ml" ? "തുടങ്ങാം" : "Get Started"}</span>
            </Link>
          </div>
        </div>
      </header>

      {/* HERO SECTION — Pure White Top Fading Into Sunlit Ghibli Kerala Meadow (download(5) + download(6)) */}
      <section className="relative pt-12 sm:pt-16 pb-0 overflow-hidden bg-white">
        <div className="relative z-10 max-w-4xl mx-auto px-4 sm:px-6 text-center">
          {/* Frosted Pill Trust Badge */}
          <div className="hero-stagger inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-slate-100/90 border border-slate-200/70 text-xs font-semibold text-slate-700 mb-6">
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            <span>
              {lang === "ml"
                ? "കേരളത്തിലെ 293 ബഡ്സ് സ്കൂളുകൾക്കും കുടുംബങ്ങൾക്കും · RPwD Act 2016"
                : "Built for Kerala Families & 293 BUDS Schools · Malayalam-First · Offline"}
            </span>
          </div>

          {/* Crisp 2-Line Centered Editorial Headline */}
          <h1 className="hero-stagger text-4xl sm:text-6xl font-extrabold tracking-[-0.035em] text-[#0F172A] leading-[1.08]">
            {lang === "ml" ? (
              <>
                ഓരോ ദിവസത്തെ മാറ്റങ്ങളും
                <span className="block text-[#2563EB] mt-1">ശാന്തമാക്കുന്ന തണൽ</span>
              </>
            ) : (
              <>
                Transform How Daily
                <span className="block text-[#2563EB] mt-1">Transitions Feel</span>
              </>
            )}
          </h1>

          <p className="hero-stagger mt-5 text-base sm:text-lg text-slate-600 max-w-xl mx-auto leading-relaxed">
            {lang === "ml"
              ? "ഓട്ടിസം, എ.ഡി.എച്ച്.ഡി, ബുദ്ധിപരമായ വെല്ലുവിളികൾ നേരിടുന്നവർക്കും അവരുടെ കുടുംബങ്ങൾക്കും വേണ്ടിയുള്ള ശാന്തമായ മലയാളം-ഫസ്റ്റ് കെയർ കമ്പാനിയൻ."
              : "Visual step guidance, 1-tap Calm Mode, Malayalam voice AI, WhatsApp care handoffs, and ₹5 printable A4 pocket cards—all in one calm place."}
          </p>

          {/* Clean Obsidian Pill CTA + Calm Mode Secondary */}
          <div className="hero-stagger mt-7 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/app"
              className="h-12 px-7 rounded-full bg-[#111111] text-white font-semibold text-sm sm:text-base inline-flex items-center gap-2 hover:bg-[#262626] shadow-md shadow-slate-900/10 transition-all active:scale-[0.98]"
            >
              <span>{lang === "ml" ? "തണൽ ആപ്പ് തുറക്കാം" : "Try Thanal Live — Free"}</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <button
              type="button"
              onClick={() => setCalmOpen(true)}
              className="h-12 px-6 rounded-full bg-white/90 backdrop-blur-md border border-slate-200 text-[#0F172A] font-semibold text-sm sm:text-base inline-flex items-center gap-2 hover:bg-slate-50 transition-all active:scale-[0.98]"
            >
              <ShieldAlert className="w-4 h-4 text-[#E05A3F]" />
              <span>{lang === "ml" ? "ശാന്തമാകൂ (Calm Mode)" : "1-Tap Calm Mode"}</span>
            </button>
          </div>
        </div>

        {/* Full-Bleed Painterly Kerala Shade-Tree Sky + Seedance 2.5 Ambient Loop */}
        <div className="relative -mt-6 sm:-mt-12 w-full max-w-7xl mx-auto">
          <div className="relative w-full aspect-[16/8.2] sm:aspect-[16/7.2] overflow-hidden">
            {/* Base gpt-image-2.5 Ghibli sky illustration */}
            <img
              src={HERO_SKY_IMAGE}
              alt="Sunlit Kerala green hills, lone shade tree, and serene pastel clouds"
              className="w-full h-full object-cover object-bottom"
            />
            {/* Seamless Seedance 2.5 looping meadow video layered gently when available */}
            <video
              autoPlay
              loop
              muted
              playsInline
              onCanPlay={() => setVideoReady(true)}
              className={`absolute inset-0 w-full h-full object-cover object-center transition-opacity duration-1000 pointer-events-none ${
                videoReady ? "opacity-90" : "opacity-0"
              }`}
            >
              <source src="/assets/thanal-meadow-loop.mp4" type="video/mp4" />
            </video>
            {/* Top pure-white seamless mist fade matching download(5).jpg */}
            <div
              className="absolute inset-x-0 top-0 h-[48%] pointer-events-none"
              style={{
                background:
                  "linear-gradient(to bottom, #FFFFFF 0%, rgba(255,255,255,0.92) 32%, rgba(255,255,255,0.4) 68%, transparent 100%)",
              }}
            />
            {/* Bottom soft white fade into next pure-white section */}
            <div
              className="absolute inset-x-0 bottom-0 h-20 pointer-events-none"
              style={{
                background:
                  "linear-gradient(to top, #FFFFFF 0%, rgba(255,255,255,0.5) 55%, transparent 100%)",
              }}
            />
          </div>
        </div>
      </section>

      {/* SECTION 2: MEET YOUR CALM CREW (MeetBlobs.jpg Tribute — Pure White Studio + Tactile 3D Clay Friends) */}
      <section id="crew" className="reveal-section bg-white pt-10 pb-16 sm:py-20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 text-center">
          <h2 className="text-3xl sm:text-5xl font-extrabold tracking-[-0.03em] text-[#0F172A] leading-tight">
            {lang === "ml" ? (
              <>
                ചെറിയൊരു സഹചാരി.
                <span className="block">വലിയൊരു ആശ്വാസം.</span>
              </>
            ) : (
              <>
                A gentle companion.
                <span className="block">A lot more calm.</span>
              </>
            )}
          </h2>
          <p className="mt-3 text-base text-slate-500 max-w-lg mx-auto">
            {lang === "ml"
              ? "വീട്ടിലും ബസ്സിലും വാട്ടർ മെട്രോയിലും BUDS സ്കൂളിലും കൂടെ നിൽക്കുന്ന 4 സഹായങ്ങൾ."
              : "Four sensory-safe companions working together for neurodivergent individuals (ages 5–45), mothers, and BUDS teachers."}
          </p>

          {/* 3D Clay Companion Crew Stage + Floating Frosted Labels */}
          <div className="relative max-w-4xl mx-auto mt-10">
            <div className="hidden sm:flex justify-between px-4 mb-2 pointer-events-none">
              <div className="crew-float bg-white/95 thanal-card-shadow border border-slate-100 rounded-2xl px-3.5 py-2 text-left">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#0F172A]">
                  <span className="w-2 h-2 rounded-full bg-[#E05A3F]" /> Aasha
                </div>
                <div className="text-[11px] text-slate-500">1-Tap Calm Mode</div>
              </div>
              <div className="crew-float bg-white/95 thanal-card-shadow border border-slate-100 rounded-2xl px-3.5 py-2 text-left">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#0F172A]">
                  <span className="w-2 h-2 rounded-full bg-slate-400" /> Neela
                </div>
                <div className="text-[11px] text-slate-500">Visual Step Guide</div>
              </div>
              <div className="crew-float bg-white/95 thanal-card-shadow border border-slate-100 rounded-2xl px-3.5 py-2 text-left">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#0F172A]">
                  <span className="w-2 h-2 rounded-full bg-[#2563EB]" /> Kutti
                </div>
                <div className="text-[11px] text-slate-500">Malayalam Voice AI</div>
              </div>
              <div className="crew-float bg-white/95 thanal-card-shadow border border-slate-100 rounded-2xl px-3.5 py-2 text-left">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#0F172A]">
                  <span className="w-2 h-2 rounded-full bg-emerald-500" /> Thanal
                </div>
                <div className="text-[11px] text-slate-500">WhatsApp + A4 Card</div>
              </div>
            </div>

            <div className="rounded-3xl overflow-hidden bg-white">
              <img
                src={CALM_CREW_IMAGE}
                alt="Four tactile 3D clay Thanal companion characters on a clean white stage"
                className="w-full max-h-[430px] object-contain mx-auto"
              />
            </div>
          </div>

          {/* 3-Column Numbered Hairline Strip (MeetBlobs.jpg signature footer strip) */}
          <div className="mt-10 pt-8 border-t border-slate-100 grid grid-cols-1 md:grid-cols-3 gap-6 text-left">
            {[
              {
                num: "01",
                title: lang === "ml" ? "പറയൂ അല്ലെങ്കിൽ തിരഞ്ഞെടുക്കൂ" : "Speak or pick a scenario",
                desc:
                  lang === "ml"
                    ? "മലയാളം, മംഗ്ലീഷ്, English ശബ്ദം വഴി പുതിയ റൂട്ടീനുകൾ."
                    : "Dictate in Malayalam or Manglish—or launch Water Metro, BUDS, or PHC presets.",
                href: "/app",
              },
              {
                num: "02",
                title: lang === "ml" ? "ഒരു സമയം ഒരു പടി" : "Move one calm step at a time",
                desc:
                  lang === "ml"
                    ? "ചിത്രവും ശബ്ദവും 2-മിനിറ്റ് മുന്നറിയിപ്പും. സമ്മർദ്ദമില്ല."
                    : "Icon + Malayalam voice + gentle 2-minute transition cue with zero ticking clocks.",
                href: "/app",
              },
              {
                num: "03",
                title: lang === "ml" ? "പങ്കുവെക്കൂ, പ്രിന്റ് ചെയ്യൂ" : "Handoff or print A4 card",
                desc:
                  lang === "ml"
                    ? "WhatsApp കെയർ ഹാൻഡ്ഓഫ് + ₹5 QR പോക്കറ്റ് കാർഡ്."
                    : "Send a 1-tap WhatsApp Care Passport or print a ₹5 laminated A4 pocket card.",
                href: "/print/kochi-water-metro",
              },
            ].map(item => (
              <Link
                key={item.num}
                href={item.href}
                className="group p-4 rounded-2xl hover:bg-slate-50/80 transition-colors flex items-start justify-between gap-4"
              >
                <div>
                  <span className="text-[11px] font-bold text-slate-400 tracking-wider">
                    {item.num}
                  </span>
                  <h3 className="text-base font-bold text-[#0F172A] mt-1 group-hover:text-[#2563EB] transition-colors">
                    {item.title}
                  </h3>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">{item.desc}</p>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-[#0F172A] mt-5 shrink-0 transition-transform group-hover:translate-x-0.5" />
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION 3: MINDLY-STYLE PASTEL AURA + FANNED INTERACTIVE CARDS + 2x2 BENTO GRID */}
      <section
        id="features"
        className="reveal-section relative py-16 sm:py-24 border-y border-slate-100"
        style={{
          background:
            "radial-gradient(ellipse at 18% 20%, rgba(219, 234, 254, 0.55) 0%, transparent 55%), radial-gradient(ellipse at 82% 25%, rgba(237, 233, 254, 0.55) 0%, transparent 55%), radial-gradient(ellipse at 50% 90%, rgba(209, 250, 229, 0.45) 0%, #FFFFFF 65%)",
        }}
      >
        <div className="max-w-5xl mx-auto px-4 sm:px-6">
          <div className="text-center max-w-2xl mx-auto">
            <h2 className="font-editorial text-4xl sm:text-5xl text-[#0F172A] leading-tight">
              {lang === "ml"
                ? "മനസ്സിന് സുരക്ഷിതത്വം തോന്നുന്ന ഒരു ഇടം"
                : "Your mind deserves a place that feels safe"}
            </h2>
            <p className="mt-3 text-sm sm:text-base text-slate-600">
              {lang === "ml"
                ? "താഴെ കാണുന്ന ഏത് കേരള സാഹചര്യവും ടാപ്പ് ചെയ്ത് തണലിന്റെ ശബ്ദവും പടികളും തൽസമയം പരീക്ഷിക്കാം."
                : "Tap any Kerala routine card below to preview Thanal's gentle bilingual guidance and Malayalam voice right here."}
            </p>
          </div>

          {/* Fanned 3-Card Interactive Selector (Mindly Signature) */}
          <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-4 max-w-4xl mx-auto items-center">
            {PRESET_ROUTINES.slice(0, 3).map((r, idx) => {
              const active = idx === selectedRoutineIdx;
              const tilt =
                idx === 0
                  ? "md:-rotate-2"
                  : idx === 2
                    ? "md:rotate-2"
                    : "md:-translate-y-2";
              return (
                <button
                  key={r.slug}
                  type="button"
                  onClick={() => {
                    setSelectedRoutineIdx(idx);
                    setPreviewStep(0);
                  }}
                  className={`text-left p-5 rounded-3xl bg-white/95 backdrop-blur-md border transition-all duration-300 ${tilt} ${
                    active
                      ? "border-[#2563EB] ring-4 ring-[#2563EB]/10 thanal-card-shadow scale-[1.02]"
                      : "border-slate-200/70 hover:border-slate-300 shadow-xs opacity-90 hover:opacity-100"
                  }`}
                >
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#2563EB]">
                      {r.context} · {r.steps.length} steps
                    </span>
                    <div className="w-8 h-8 rounded-xl bg-blue-50 text-[#2563EB] flex items-center justify-center">
                      <StepIcon icon={r.steps[0].icon} className="w-4 h-4" />
                    </div>
                  </div>
                  <div className="font-bold text-base text-[#0F172A]">{r.nameMl}</div>
                  <div className="text-xs font-medium text-slate-500 mt-0.5">{r.nameEn}</div>
                </button>
              );
            })}
          </div>

          {/* 2x2 Soft Bento Grid (Mindly-Style) */}
          <div className="mt-16">
            <div className="text-center mb-8">
              <h3 className="font-editorial text-3xl sm:text-4xl text-[#0F172A]">
                A path to calmer daily life
              </h3>
              <p className="text-sm text-slate-500 mt-1">
                Everything a neurodivergent user, family caregiver, and BUDS teacher actually needs—nothing clinical, nothing noisy.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-white/95 rounded-3xl border border-slate-100 p-7 thanal-card-shadow">
                <div className="w-11 h-11 rounded-2xl bg-blue-50 text-[#2563EB] flex items-center justify-center mb-4">
                  <Mic className="w-5 h-5" />
                </div>
                <h4 className="font-bold text-lg text-[#0F172A]">Malayalam &amp; Manglish Voice AI</h4>
                <p className="text-sm text-slate-500 mt-1.5 leading-relaxed">
                  Dictate any overwhelming event aloud. Whisper + Manus AI instantly builds 4–5 sensory-safe bilingual micro-steps with gentle warnings.
                </p>
              </div>

              <div className="bg-white/95 rounded-3xl border border-slate-100 p-7 thanal-card-shadow">
                <div className="w-11 h-11 rounded-2xl bg-orange-50 text-[#E05A3F] flex items-center justify-center mb-4">
                  <ShieldAlert className="w-5 h-5" />
                </div>
                <h4 className="font-bold text-lg text-[#0F172A]">1-Tap Sensory Calm Mode</h4>
                <p className="text-sm text-slate-500 mt-1.5 leading-relaxed">
                  Instantly clears the screen into an 8-second slow breathing ring and 4 large non-verbal tap-to-speak Malayalam cards for bus or crowd overload.
                </p>
              </div>

              <div className="bg-white/95 rounded-3xl border border-slate-100 p-7 thanal-card-shadow">
                <div className="w-11 h-11 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-4">
                  <HeartHandshake className="w-5 h-5" />
                </div>
                <h4 className="font-bold text-lg text-[#0F172A]">WhatsApp Care Circle Handoff</h4>
                <p className="text-sm text-slate-500 mt-1.5 leading-relaxed">
                  Log triggers and what calms best in 2 taps. Share a living bilingual Care Passport with BUDS trainers, fathers, or ASHA workers in one tap.
                </p>
              </div>

              <div className="bg-white/95 rounded-3xl border border-slate-100 p-7 thanal-card-shadow">
                <div className="w-11 h-11 rounded-2xl bg-violet-50 text-violet-600 flex items-center justify-center mb-4">
                  <Printer className="w-5 h-5" />
                </div>
                <h4 className="font-bold text-lg text-[#0F172A]">₹5 Printable A4 + QR Bridge</h4>
                <p className="text-sm text-slate-500 mt-1.5 leading-relaxed">
                  Export any routine to a print-ready A4 checklist and laminated pocket Calm Card—plus an interactive Kerala BUDS, DEIC &amp; NISH support map.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 4: HOW THANAL SUPPORTS YOU (Mindly Accordion + Live Phone Mockup) */}
      <section className="reveal-section bg-white py-16 sm:py-24">
        <div className="max-w-5xl mx-auto px-4 sm:px-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-6 space-y-6">
              <div>
                <h2 className="font-editorial text-4xl text-[#0F172A]">
                  How Thanal supports you
                </h2>
                <p className="text-sm text-slate-500 mt-1">
                  Step by step — a gentle flow aligned with India's RPwD Act 2016 Section 2(ze) Universal Design.
                </p>
              </div>

              <div className="space-y-3">
                {ACCORDION_ITEMS.map(item => {
                  const isOpen = openAccordion === item.id;
                  return (
                    <div
                      key={item.id}
                      className={`rounded-2xl border transition-all ${
                        isOpen
                          ? "bg-white border-slate-200 thanal-card-shadow"
                          : "bg-slate-50/70 border-slate-100 hover:bg-slate-50"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setOpenAccordion(item.id)}
                        className="w-full px-5 py-4 flex items-center justify-between gap-3 text-left"
                      >
                        <span className="font-semibold text-sm text-[#0F172A]">
                          {lang === "ml" ? item.titleMl : item.titleEn}
                        </span>
                        <ChevronDown
                          className={`w-4 h-4 text-slate-400 transition-transform shrink-0 ${
                            isOpen ? "rotate-180 text-[#0F172A]" : ""
                          }`}
                        />
                      </button>
                      {isOpen && (
                        <div className="px-5 pb-4 text-xs sm:text-sm text-slate-500 leading-relaxed">
                          {lang === "ml" ? item.bodyMl : item.bodyEn}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Interactive Phone Mockup Preview */}
            <div className="lg:col-span-6 flex justify-center">
              <div className="w-full max-w-[330px] rounded-[42px] bg-[#0F172A] p-3 shadow-2xl shadow-slate-900/15">
                <div className="rounded-[32px] bg-white overflow-hidden p-5 space-y-4">
                  <div className="w-20 h-1.5 rounded-full bg-slate-200 mx-auto" />
                  <div className="flex items-center justify-between text-[11px] font-bold text-[#2563EB]">
                    <span>
                      STEP {previewStep + 1} OF {demoRoutine.steps.length}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        speakText(lang === "ml" ? step.titleMl : step.titleEn, lang)
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-blue-50 text-[#2563EB]"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      <span>Speak</span>
                    </button>
                  </div>

                  <div className="text-center py-3 space-y-2.5">
                    <div className="w-16 h-16 rounded-2xl bg-blue-50 text-[#2563EB] mx-auto flex items-center justify-center">
                      <StepIcon icon={step.icon} className="w-8 h-8" />
                    </div>
                    <h3 className="font-bold text-lg text-[#0F172A] leading-snug">
                      {step.titleMl}
                    </h3>
                    <p className="text-xs font-medium text-slate-500">{step.titleEn}</p>
                    <div className="rounded-xl bg-amber-50/80 border border-amber-100 px-3 py-2 text-[11px] font-medium text-amber-900">
                      {lang === "ml" ? step.transitionWarningMl : step.transitionWarningEn}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setPreviewStep(i => (i + 1) % demoRoutine.steps.length)
                    }
                    className="w-full h-11 rounded-full bg-[#111111] text-white font-semibold text-xs flex items-center justify-center gap-1.5 hover:bg-[#262626]"
                  >
                    <span>Done — Next Step</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 5: VERIFIED EVIDENCE + COMPETITOR GAP MATRIX */}
      <section id="evidence" className="reveal-section bg-slate-50/70 border-y border-slate-100 py-16 sm:py-20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-14">
          <div>
            <div className="text-center max-w-2xl mx-auto mb-10">
              <p className="text-xs font-bold uppercase tracking-widest text-[#2563EB]">
                SHIFT Step 1: Sensing · Verified Evidence
              </p>
              <h2 className="font-editorial text-3xl sm:text-4xl text-[#0F172A] mt-1">
                Grounded in real voices from Kerala BUDS trainers, Indian caregivers &amp; autistic adults
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              <blockquote className="bg-white rounded-3xl border border-slate-100 p-6 thanal-card-shadow flex flex-col justify-between gap-4">
                <p className="text-sm text-slate-700 leading-relaxed">
                  "All I used to do was shout on my wife or mother when we were not able to get any
                  idea what my child needed… At times my wife used to cry, and everything was upside
                  down."
                </p>
                <footer className="text-xs font-semibold text-slate-400 border-t border-slate-100 pt-3">
                  Indian Father (P2) · Indian Journal of Psychological Medicine (PMC8450736)
                </footer>
              </blockquote>

              <blockquote className="bg-white rounded-3xl border border-slate-100 p-6 thanal-card-shadow flex flex-col justify-between gap-4">
                <p className="text-sm text-slate-700 leading-relaxed">
                  "Some parents might be old and there will be only mothers at home… It is difficult
                  to bring the child on a bus and all, you know right?"
                </p>
                <footer className="text-xs font-semibold text-slate-400 border-t border-slate-100 pt-3">
                  Kerala BUDS School Trainer 6 · Public Health Action (PMC9983811)
                </footer>
              </blockquote>

              <blockquote className="bg-white rounded-3xl border border-slate-100 p-6 thanal-card-shadow flex flex-col justify-between gap-4">
                <p className="text-sm text-slate-700 leading-relaxed">
                  "Sometimes when talking to people, my brain doesn't fully process or understand
                  everything immediately… People get frustrated because they think I struggle."
                </p>
                <footer className="text-xs font-semibold text-slate-400 border-t border-slate-100 pt-3">
                  Autistic Adult · Live r/AutisticAdults Thread
                </footer>
              </blockquote>
            </div>
          </div>

          {/* Clean Competitor Matrix */}
          <div className="bg-white rounded-3xl border border-slate-100 p-6 sm:p-8 thanal-card-shadow overflow-x-auto">
            <h3 className="font-bold text-xl text-[#0F172A] mb-5">
              Why TechX CogniCraft needs Thanal
            </h3>
            <table className="w-full text-left text-sm border-collapse min-w-[640px]">
              <thead>
                <tr className="text-xs uppercase tracking-wider text-slate-400 border-b border-slate-100">
                  <th className="pb-3 font-semibold">Product</th>
                  <th className="pb-3 font-semibold">Cost</th>
                  <th className="pb-3 font-semibold">Malayalam Voice + AI</th>
                  <th className="pb-3 font-semibold">Ages 5–45 Transitions</th>
                  <th className="pb-3 font-semibold">WhatsApp Handoff</th>
                  <th className="pb-3 font-semibold">₹5 A4 + QR</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-600">
                <tr>
                  <td className="py-3.5 font-semibold text-[#0F172A]">Avaz AAC</td>
                  <td className="py-3.5">₹2,999/yr</td>
                  <td className="py-3.5">Paid add-on</td>
                  <td className="py-3.5"><X className="w-4 h-4 text-rose-400" /></td>
                  <td className="py-3.5"><X className="w-4 h-4 text-rose-400" /></td>
                  <td className="py-3.5">Static boards</td>
                </tr>
                <tr>
                  <td className="py-3.5 font-semibold text-[#0F172A]">Vidyagni (NISH)</td>
                  <td className="py-3.5">School SaaS</td>
                  <td className="py-3.5"><Check className="w-4 h-4 text-emerald-600" /></td>
                  <td className="py-3.5">Ages 3–8 only</td>
                  <td className="py-3.5"><X className="w-4 h-4 text-rose-400" /></td>
                  <td className="py-3.5">Worksheets</td>
                </tr>
                <tr>
                  <td className="py-3.5 font-semibold text-[#0F172A]">Goblin Tools</td>
                  <td className="py-3.5">Free / $2.99</td>
                  <td className="py-3.5"><X className="w-4 h-4 text-rose-400" /></td>
                  <td className="py-3.5">English text only</td>
                  <td className="py-3.5"><X className="w-4 h-4 text-rose-400" /></td>
                  <td className="py-3.5"><X className="w-4 h-4 text-rose-400" /></td>
                </tr>
                <tr className="bg-blue-50/60">
                  <td className="py-4 pl-3 font-bold text-[#0F172A] rounded-l-xl">Thanal (തണൽ)</td>
                  <td className="py-4 font-bold text-[#2563EB]">₹0 for families</td>
                  <td className="py-4"><Check className="w-5 h-5 text-emerald-600" /></td>
                  <td className="py-4"><Check className="w-5 h-5 text-emerald-600" /></td>
                  <td className="py-4"><Check className="w-5 h-5 text-emerald-600" /></td>
                  <td className="py-4 rounded-r-xl"><Check className="w-5 h-5 text-emerald-600" /></td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* SECTION 6: POST-HACKATHON SUSTAINABILITY CTA */}
      <section id="sustainability" className="reveal-section bg-white py-16 sm:py-20">
        <div className="max-w-5xl mx-auto px-4 sm:px-6">
          <div className="rounded-[32px] bg-[#0F172A] text-white p-8 sm:p-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-8 space-y-3">
              <p className="text-xs font-bold uppercase tracking-widest text-sky-300">
                SHIFT Step 3: Transforming · Day-After Sustainability
              </p>
              <h2 className="font-editorial text-3xl sm:text-4xl leading-tight">
                Free forever for families. Sustained by Kerala's 293 Kudumbashree BUDS schools &amp; Grama Panchayat plan funds.
              </h2>
              <p className="text-sm text-slate-300 leading-relaxed">
                Local Self-Government plan funds already finance 90% of BUDS operations in Kerala.
                Thanal launches with a zero-cost 2-week Ernakulam BUDS pilot, then scales through an
                affordable ₹2,000/yr institutional pack for custom Malayalam decks and cloud A4 archives.
              </p>
            </div>
            <div className="lg:col-span-4 flex flex-col gap-3">
              <Link
                href="/app"
                className="h-12 px-6 rounded-full bg-white text-[#0F172A] font-bold text-sm flex items-center justify-center gap-2 hover:bg-slate-100 transition-colors"
              >
                <Sparkles className="w-4 h-4 text-[#2563EB]" />
                <span>Launch Thanal App</span>
              </Link>
              <Link
                href="/print/kochi-water-metro"
                className="h-12 px-6 rounded-full bg-white/10 text-white border border-white/20 font-semibold text-sm flex items-center justify-center gap-2 hover:bg-white/15 transition-colors"
              >
                <Printer className="w-4 h-4" />
                <span>Print ₹5 A4 Calm Card</span>
              </Link>
              <Link
                href="/app"
                className="text-xs text-sky-300 text-center inline-flex items-center justify-center gap-1 pt-1 hover:underline"
              >
                <MapPin className="w-3.5 h-3.5" /> Explore Kerala Support Centre Map
              </Link>
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-slate-100 py-7 text-center text-xs text-slate-400">
        Thanal · തണൽ — Built solo for TechX CogniCraft 2026 (RSET Kakkanad &amp; Kochi Water Metro) · Aligned with UN CRPD Article 2 &amp; RPwD Act 2016 Section 2(ze)
      </footer>

      <CalmModeOverlay open={calmOpen} lang={lang} onClose={() => setCalmOpen(false)} />
    </div>
  );
}
