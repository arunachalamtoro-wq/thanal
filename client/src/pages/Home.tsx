import { AuthControl } from "@/components/AuthModeModal";
import { CalmModeOverlay } from "@/components/CalmModeOverlay";
import { StepIcon } from "@/components/StepIcon";
import { ThanalBots } from "@/components/ThanalBots";
import { ThanalFooter } from "@/components/ThanalFooter";
import {
  gsap,
  prefersReducedMotion,
  REDUCED_MOTION_EVENT,
  useGSAP,
} from "@/lib/gsapSetup";
import { playTapChime } from "@/lib/sensoryFeedback";
import { loadPreferredLang, savePreferredLang, speakText } from "@/lib/speech";
import { Language, PRESET_ROUTINES } from "@shared/thanalData";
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
  WifiOff,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link } from "wouter";

const HERO_SKY_IMAGE = "/assets/thanal-hero-cover.gif";
const HERO_MEADOW_POSTER = "/assets/thanal-hero-meadow.jpg";
const THANAL_LOGO = "/assets/stitch/logo.png";

const ACCORDION_ITEMS = [
  {
    id: "safe",
    titleEn: "Start in a safe space — zero login, zero overload",
    titleMl: "ലോഗിൻ ഇല്ലാതെ, ഉടൻ ശാന്തമായി തുടങ്ങാം",
    bodyEn:
      "Open Thanal on any ₹6,000 Android phone. Preset routines, 1-Tap Calm Mode, and local logs work offline—one calm card at a time with gentle 2-minute transition warnings.",
    bodyMl:
      "ഏത് സാധാരണ ആൻഡ്രോയിഡ് ഫോണിലും തുടങ്ങാം. പ്രധാന റൂട്ടീനുകളും ശാന്തത മോഡും പ്രാദേശിക കുറിപ്പുകളും ഓഫ്‌ലൈനിലും പ്രവർത്തിക്കും. ഒരു സമയം ഒരു പടി മാത്രം.",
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

const CREW_BADGES = [
  { name: "Aasha", roleEn: "1-Tap Calm Mode", roleMl: "ശാന്തമാകൂ മോഡ്", color: "bg-[#E05A3F]" },
  { name: "Neela", roleEn: "Visual Step Guide", roleMl: "അടുത്ത പടി കാർഡ്", color: "bg-slate-400" },
  { name: "Kutti", roleEn: "Malayalam Voice AI", roleMl: "മലയാളം ശബ്ദ AI", color: "bg-[#2563EB]" },
  { name: "Thanal", roleEn: "WhatsApp + A4 Card", roleMl: "കെയർ + A4 കാർഡ്", color: "bg-emerald-500" },
];

export default function Home() {
  const [lang, setLang] = useState<Language>(() => loadPreferredLang());
  const [selectedRoutineIdx, setSelectedRoutineIdx] = useState(0);
  const [previewStep, setPreviewStep] = useState(0);
  const [openAccordion, setOpenAccordion] = useState("safe");
  const [calmOpen, setCalmOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(() => prefersReducedMotion());
  const rootRef = useRef<HTMLDivElement>(null);
  const kineticWordRef = useRef<HTMLSpanElement>(null);
  const headerGlassRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const sync = () => setReducedMotion(prefersReducedMotion());
    window.addEventListener(REDUCED_MOTION_EVENT, sync);
    return () => window.removeEventListener(REDUCED_MOTION_EVENT, sync);
  }, []);

  // Scroll-reactive crystal-clear water-glass caustic sheen (zero background text distortion)
  useEffect(() => {
    let rafId: number | null = null;

    const onScroll = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        const y = window.scrollY;
        setScrolled(y > 80);
        const shift = ((y * 0.22) % 120) - 10;
        if (headerGlassRef.current) {
          headerGlassRef.current.style.setProperty("--water-shift", `${shift.toFixed(1)}%`);
        }
      });
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, []);

  const demoRoutine = PRESET_ROUTINES[selectedRoutineIdx] ?? PRESET_ROUTINES[0];
  const step = demoRoutine.steps[previewStep] ?? demoRoutine.steps[0];

  useGSAP(
    () => {
      if (reducedMotion || prefersReducedMotion()) return;

      // 1. Scroll progress bar along top edge
      gsap.to(".scroll-progress-bar", {
        scaleX: 1,
        ease: "none",
        scrollTrigger: {
          trigger: rootRef.current,
          start: "top top",
          end: "bottom bottom",
          scrub: 0.2,
        },
      });

      // 2. Hero staggered entrance
      gsap.from(".hero-stagger", {
        y: 24,
        opacity: 0,
        duration: 0.8,
        stagger: 0.09,
        ease: "thanalCalm",
        clearProps: "transform,opacity",
      });

      // 3. GSAP TextPlugin dynamic kinetic headline phrase loop
      const phrases =
        lang === "ml"
          ? ["ശാന്തമാക്കുന്ന തണൽ", "കൂടെ നിൽക്കുന്ന തണൽ", "സുരക്ഷിതമായ തണൽ"]
          : ["Transitions Feel", "Calm Begins", "Care Connects"];

      if (kineticWordRef.current) {
        const tl = gsap.timeline({ repeat: -1, repeatDelay: 1.8 });
        phrases.forEach((phrase, idx) => {
          if (idx === 0) return;
          tl.to(kineticWordRef.current, {
            duration: 0.75,
            text: { value: phrase, delimiter: "" },
            ease: "power2.out",
          }).to({}, { duration: 2.6 });
        });
        tl.to(kineticWordRef.current, {
          duration: 0.75,
          text: { value: phrases[0], delimiter: "" },
          ease: "power2.out",
        });
      }

      // 4. Subtle ScrollTrigger parallax on Hero Ghibli Meadow
      gsap.fromTo(
        ".hero-meadow-parallax",
        { scale: 1.06, yPercent: 0 },
        {
          scale: 1.12,
          yPercent: -4,
          ease: "none",
          scrollTrigger: {
            trigger: ".hero-meadow-wrap",
            start: "top top",
            end: "bottom top",
            scrub: true,
          },
        }
      );

      // 5. Floating glass badges gentle sine drift
      gsap.to(".glass-float", {
        y: -8,
        duration: 3.2,
        repeat: -1,
        yoyo: true,
        stagger: 0.4,
        ease: "sine.inOut",
      });

      // 6. ScrollTrigger section reveals + bento card stagger
      gsap.utils.toArray<HTMLElement>(".reveal-section").forEach(section => {
        gsap.from(section, {
          y: 28,
          opacity: 0,
          duration: 0.75,
          ease: "thanalCalm",
          clearProps: "transform,opacity",
          scrollTrigger: {
            trigger: section,
            start: "top 86%",
            once: true,
          },
        });
      });

      gsap.from(".bento-card", {
        y: 36,
        rotateX: 14,
        scale: 0.95,
        transformPerspective: 1200,
        opacity: 0,
        duration: 0.82,
        stagger: 0.1,
        ease: "thanalCalm",
        clearProps: "transform,opacity",
        scrollTrigger: {
          trigger: ".bento-grid",
          start: "top 85%",
          once: true,
        },
      });

      // 3D ScrollTrigger depth parallax on interactive showcase cards
      gsap.utils.toArray<HTMLElement>(".parallax-3d").forEach(el => {
        gsap.fromTo(
          el,
          { y: 32, rotateX: 8, transformPerspective: 1200 },
          {
            y: -18,
            rotateX: -3,
            ease: "none",
            scrollTrigger: {
              trigger: el,
              start: "top bottom",
              end: "bottom top",
              scrub: true,
            },
          }
        );
      });

      // 7. Smooth GSAP text parallax on editorial headings
      gsap.utils.toArray<HTMLElement>(".text-parallax").forEach(el => {
        gsap.fromTo(
          el,
          { y: 16 },
          {
            y: -12,
            ease: "none",
            scrollTrigger: {
              trigger: el,
              start: "top bottom",
              end: "bottom top",
              scrub: true,
            },
          }
        );
      });

      // 8. Staggered reveal for the 4 standalone SVG companion bots
      gsap.from(".bot-card", {
        y: 24,
        opacity: 0,
        duration: 0.68,
        stagger: 0.1,
        ease: "thanalCalm",
        clearProps: "transform,opacity",
        scrollTrigger: {
          trigger: "#crew",
          start: "top 82%",
          once: true,
        },
      });
    },
    { scope: rootRef, dependencies: [lang, reducedMotion], revertOnUpdate: true }
  );

  const toggleLang = () => {
    const next: Language = lang === "ml" ? "en" : "ml";
    setLang(next);
    savePreferredLang(next);
  };

  return (
    <div ref={rootRef} className="min-h-screen bg-white text-[#0F172A] overflow-x-hidden">
      {/* Top Scroll Progress Line */}
      <div
        className="scroll-progress-bar fixed top-0 left-0 right-0 h-[3px] bg-gradient-to-r from-[#2563EB] via-[#10B981] to-[#38BDF8] origin-left scale-x-0 z-50 pointer-events-none"
      />

      {/* Crystal-Clear Liquid Water-Glass Header (Zero Blur + Zero Text Distortion) */}
      <header className="fixed top-3 left-0 right-0 z-40 px-3 sm:px-6 pointer-events-none">
        <div
          ref={headerGlassRef}
          className={`thanal-liquid-glass pointer-events-auto rounded-full flex items-center justify-between transition-all duration-300 ${
            scrolled
              ? "w-fit ml-0 sm:ml-4 px-3.5 h-12 shadow-md"
              : "max-w-6xl mx-auto px-3 sm:px-6 h-14 sm:h-16 gap-1.5 sm:gap-4"
          }`}
        >
          <Link href="/" className="flex items-center gap-2 min-w-0 shrink">
            <img
              src={THANAL_LOGO}
              alt="Thanal logo"
              className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg object-contain shrink-0"
            />
            <span className="font-display font-bold text-sm sm:text-lg tracking-tight text-[#0F172A] truncate">
              Thanal <span className="text-[#2563EB] font-semibold hidden sm:inline">· തണൽ</span>
            </span>
          </Link>

          {!scrolled && (
            <>
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-700">
            <a href="#crew" className="whitespace-nowrap hover:text-[#0F172A] transition-colors">
              {lang === "ml" ? "സഹായികൾ" : "Calm Crew"}
            </a>
            <a href="#features" className="whitespace-nowrap hover:text-[#0F172A] transition-colors">
              {lang === "ml" ? "പ്രവർത്തനം" : "How it works"}
            </a>
            <a href="#evidence" className="whitespace-nowrap hover:text-[#0F172A] transition-colors">
              {lang === "ml" ? "തെളിവുകൾ" : "Evidence"}
            </a>
            <a href="#sustainability" className="whitespace-nowrap hover:text-[#0F172A] transition-colors">
              {lang === "ml" ? "കേരള ബഡ്സ്" : "Kerala BUDS"}
            </a>
          </nav>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <AuthControl lang={lang} />
            <button
              type="button"
              onClick={() => {
                playTapChime();
                toggleLang();
              }}
              aria-label={lang === "ml" ? "Switch to English" : "മലയാളത്തിലേക്ക് മാറുക"}
              className="min-h-11 px-3 sm:px-3.5 rounded-full bg-white/85 backdrop-blur-md border border-slate-200/80 text-xs font-semibold text-[#0F172A] flex items-center gap-1 hover:bg-slate-100 transition-colors"
            >
              <Languages className="w-3.5 h-3.5 text-[#2563EB]" />
              <span className="sm:hidden">{lang === "ml" ? "EN" : "മല"}</span>
              <span className="hidden sm:inline">{lang === "ml" ? "English" : "മലയാളം"}</span>
            </button>
            <Link
              href="/app"
              onClick={() => playTapChime()}
              className="min-h-11 px-3.5 sm:px-4 rounded-full bg-[#111111] text-white font-semibold text-xs sm:text-sm inline-flex items-center gap-1.5 hover:bg-[#262626] transition-all shadow-sm whitespace-nowrap"
            >
              <span>{lang === "ml" ? "തുടങ്ങാം" : "Get Started"}</span>
            </Link>
          </div>
            </>
          )}
        </div>
      </header>

      {/* HERO SECTION — Full-Bleed Meadow Backdrop + Animated Cover + Top Sky Scrim */}
      <section className="relative w-full min-h-screen flex flex-col justify-between overflow-hidden m-0 p-0 bg-[#6BA9E8]">
        {/* Full-Bleed Edge-to-Edge Background Image (Immediate Poster + Animated GIF when motion allowed) */}
        <div className="hero-meadow-wrap absolute inset-0 w-full h-full pointer-events-none">
          <img
            src={HERO_MEADOW_POSTER}
            alt={
              reducedMotion
                ? "Sunlit Kerala backwaters, lone shade tree, and serene pastel clouds"
                : ""
            }
            aria-hidden={!reducedMotion}
            className="hero-meadow-parallax w-full h-full object-cover object-center scale-[1.06]"
          />
          {!reducedMotion && (
            <img
              src={HERO_SKY_IMAGE}
              alt="Sunlit Kerala backwaters, lone shade tree, and serene pastel clouds"
              className="hero-meadow-parallax absolute inset-0 w-full h-full object-cover object-center scale-[1.06]"
            />
          )}
          <div className="pointer-events-none absolute inset-x-0 top-0 h-[72%] bg-gradient-to-b from-white/80 via-white/35 to-transparent" />
        </div>

        {/* Top Hero Content sitting cleanly in the upper sky */}
        <div className="relative z-10 max-w-4xl mx-auto px-4 sm:px-6 pt-24 sm:pt-28 text-center">
          {/* Frosted Pill Trust Badge */}
          <div className="hero-stagger thanal-glass inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-semibold text-[#0F172A] mb-6">
            <span className={`w-2 h-2 rounded-full bg-emerald-500 ${reducedMotion ? "" : "animate-pulse"}`} />
            <span>
              {lang === "ml"
                ? "കേരളത്തിലെ 293 ബഡ്സ് സ്കൂളുകൾക്കും കുടുംബങ്ങൾക്കും · RPwD Act 2016"
                : "Built for Kerala Families & 293 BUDS Schools · Malayalam-First · Offline Core"}
            </span>
          </div>

          {/* Dynamic GSAP TextPlugin Kinetic Headline */}
          <h1 className="hero-stagger text-4xl sm:text-6xl lg:text-[64px] font-extrabold tracking-[-0.035em] text-[#0F172A] leading-[1.22]">
            {lang === "ml" ? (
              <>
                ഓരോ ദിവസത്തെ മാറ്റങ്ങളും
                <span
                  ref={kineticWordRef}
                  className="block text-[#2563EB] mt-1.5 min-h-[1.25em] leading-[1.25]"
                >
                  ശാന്തമാക്കുന്ന തണൽ
                </span>
              </>
            ) : (
              <>
                Transform How Daily
                <span
                  ref={kineticWordRef}
                  className="block text-[#2563EB] mt-1.5 min-h-[1.25em] leading-[1.25]"
                >
                  Transitions Feel
                </span>
              </>
            )}
          </h1>

          <p className="hero-stagger mt-5 text-base sm:text-lg text-slate-700 font-medium max-w-xl mx-auto leading-relaxed">
            {lang === "ml"
              ? "ഓട്ടിസം, എ.ഡി.എച്ച്.ഡി, ബുദ്ധിപരമായ വെല്ലുവിളികൾ നേരിടുന്നവർക്കും അവരുടെ കുടുംബങ്ങൾക്കും വേണ്ടിയുള്ള ശാന്തമായ മലയാളം-ഫസ്റ്റ് കെയർ കമ്പാനിയൻ."
              : "Visual step guidance, 1-tap Calm Mode, Malayalam voice AI, WhatsApp care handoffs, and ₹5 printable A4 pocket cards—all in one calm place."}
          </p>

          {/* Clean Obsidian Pill CTA + Frosted Glass Secondary CTA */}
          <div className="hero-stagger mt-7 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/app"
              className="h-12 px-7 rounded-full bg-[#111111] text-white font-semibold text-sm sm:text-base inline-flex items-center gap-2 hover:bg-[#262626] shadow-lg shadow-slate-900/15 transition-all active:scale-[0.98]"
            >
              <span>{lang === "ml" ? "തണൽ ആപ്പ് തുറക്കാം" : "Try Thanal Live — Free"}</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <button
              type="button"
              onClick={() => setCalmOpen(true)}
              className="bg-white/80 backdrop-blur-xl border border-white/90 shadow-md h-12 px-6 rounded-full text-[#0F172A] font-semibold text-sm sm:text-base inline-flex items-center gap-2 hover:bg-white transition-all active:scale-[0.98]"
            >
              <ShieldAlert className="w-4 h-4 text-[#E05A3F]" />
              <span>{lang === "ml" ? "ശാന്തമാകൂ (Calm Mode)" : "1-Tap Calm Mode"}</span>
            </button>
          </div>
        </div>

        {/* Floating Frosted Glassmorphism Horizon Pills at Bottom of Full-Bleed Cover */}
        <div className="relative z-20 pb-8 sm:pb-12 pt-20 sm:pt-28 px-4">
          <div className="max-w-3xl mx-auto flex flex-wrap items-center justify-center gap-2.5 sm:gap-4">
            <div className="glass-float bg-white/80 backdrop-blur-xl border border-white/90 shadow-md rounded-full px-4 py-2 text-xs font-semibold text-slate-800 inline-flex items-center gap-2">
              <Mic className="w-3.5 h-3.5 text-[#2563EB]" />
              <span>{lang === "ml" ? "മലയാളം + Manglish Voice AI" : "Malayalam Voice AI"}</span>
            </div>
            <div className="glass-float bg-white/80 backdrop-blur-xl border border-white/90 shadow-md rounded-full px-4 py-2 text-xs font-semibold text-slate-800 inline-flex items-center gap-2">
              <WifiOff className="w-3.5 h-3.5 text-emerald-700" />
              <span>{lang === "ml" ? "പ്രധാന ടൂളുകൾ ഓഫ്‌ലൈനിലും" : "Offline-Capable Core"}</span>
            </div>
            <div className="glass-float bg-white/80 backdrop-blur-xl border border-white/90 shadow-md rounded-full px-4 py-2 text-xs font-semibold text-slate-800 inline-flex items-center gap-2">
              <Printer className="w-3.5 h-3.5 text-[#E05A3F]" />
              <span>{lang === "ml" ? "₹5 A4 QR പോക്കറ്റ് കാർഡ്" : "₹5 A4 QR Pocket Card"}</span>
            </div>
          </div>
        </div>
      </section>

      {/* KINETIC BILINGUAL MARQUEE STRIP */}
      <div className="border-y border-slate-100 bg-slate-50/70 py-3.5 overflow-hidden select-none">
        <div className="thanal-marquee-track flex items-center gap-8 text-xs sm:text-sm font-semibold text-slate-700">
          {[0, 1].map(loopIdx => (
            <div key={loopIdx} aria-hidden={loopIdx === 1} className="flex items-center gap-8 pr-8">
              <span className="text-[#0F172A] font-bold">Thanal · തണൽ</span>
              <span>•</span>
              <span className="font-editorial italic text-base text-[#2563EB]">Kochi Water Metro</span>
              <span>•</span>
              <span>293 Kudumbashree BUDS Schools</span>
              <span>•</span>
              <span className="text-emerald-700 font-bold">Offline Core + Cloud Sync</span>
              <span>•</span>
              <span className="font-editorial italic text-base text-[#E05A3F]">1-Tap ശാന്തമാകൂ Calm Mode</span>
              <span>•</span>
              <span>Malayalam &amp; Manglish Voice AI</span>
              <span>•</span>
              <span>₹5 Printable A4 QR Card</span>
              <span>•</span>
              <span>RPwD Act 2016 Section 2(ze)</span>
              <span>•</span>
            </div>
          ))}
        </div>
      </div>

      {/* SECTION 2: MEET YOUR CALM CREW (Responsive 3D Clay Stage + Glassmorphic Crew Tags) */}
      <section id="crew" className="reveal-section bg-white pt-12 pb-16 sm:py-20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 text-center">
          <h2 className="text-parallax text-3xl sm:text-5xl font-extrabold tracking-[-0.03em] text-[#0F172A] leading-[1.22]">
            {lang === "ml" ? (
              <>
                ചെറിയൊരു തണൽ.
                <span className="block font-editorial italic font-normal text-[#2563EB] mt-1.5 leading-[1.25]">വലിയൊരു ആശ്വാസം.</span>
              </>
            ) : (
              <>
                A gentle companion.
                <span className="block font-editorial italic font-normal text-[#2563EB] mt-1.5 leading-[1.2]">A lot more calm.</span>
              </>
            )}
          </h2>
          <p className="mt-3 text-base text-slate-700 max-w-lg mx-auto leading-relaxed">
            {lang === "ml"
              ? "വീട്ടിലും ബസ്സിലും വാട്ടർ മെട്രോയിലും BUDS സ്കൂളിലും കൂടെ നിൽക്കുന്ന 4 സഹായങ്ങൾ."
              : "Four sensory-safe companions working together for neurodivergent individuals (ages 5–45), mothers, and BUDS teachers."}
          </p>

          {/* Responsive 3D Clay Companion Crew Stage + Glass Tags (Works on Mobile, Tablet & Desktop) */}
          {/* Four Original Standalone SVG Companion Bots — Each With Its Own Dedicated Live Task */}
          <div className="mt-10">
            <ThanalBots lang={lang} onOpenCalmMode={() => setCalmOpen(true)} compact />
          </div>

          {/* 3-Column Numbered Hairline Strip */}
          <div className="mt-12 pt-8 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-3 gap-5 text-left items-stretch">
            {[
              {
                num: "01",
                title: lang === "ml" ? "പറയൂ അല്ലെങ്കിൽ തിരഞ്ഞെടുക്കൂ" : "Speak or pick a scenario",
                desc:
                  lang === "ml"
                    ? "മലയാളം, മംഗ്ലീഷ്, English ശബ്ദം വഴി പുതിയ റൂട്ടീനുകൾ."
                    : "Dictate in Malayalam or Manglish—or launch Water Metro, BUDS, or PHC presets.",
                cta: lang === "ml" ? "റൂട്ടീൻ തുടങ്ങാം" : "Open Builder",
                href: "/app",
              },
              {
                num: "02",
                title: lang === "ml" ? "ഒരു സമയം ഒരു പടി" : "Move one calm step at a time",
                desc:
                  lang === "ml"
                    ? "ചിത്രവും ശബ്ദവും 2-മിനിറ്റ് മുന്നറിയിപ്പും. സമ്മർദ്ദമില്ല."
                    : "Icon + Malayalam voice + gentle 2-minute transition cue with zero ticking clocks.",
                cta: lang === "ml" ? "വഴികാട്ടി കാണാം" : "Open Guide",
                href: "/app",
              },
              {
                num: "03",
                title: lang === "ml" ? "പങ്കുവെക്കൂ, പ്രിന്റ് ചെയ്യൂ" : "Handoff or print A4 card",
                desc:
                  lang === "ml"
                    ? "WhatsApp കെയർ ഹാൻഡ്ഓഫ് + ₹5 QR പോക്കറ്റ് കാർഡ്."
                    : "Send a 1-tap WhatsApp Care Passport or print a ₹5 laminated A4 pocket card.",
                cta: lang === "ml" ? "A4 കാർഡ് പ്രിന്റ്" : "Print A4 Card",
                href: "/print/kochi-water-metro",
              },
            ].map(item => (
              <Link
                key={item.num}
                href={item.href}
                className="group h-full p-5 rounded-2xl border border-slate-200/80 bg-slate-50/50 hover:bg-slate-50 hover:border-slate-300/80 transition-colors flex flex-col justify-between gap-4"
              >
                <div>
                  <span className="text-[11px] font-bold text-slate-600 tracking-wider">
                    {item.num}
                  </span>
                  <h3 className="text-base font-bold text-[#0F172A] mt-1.5 leading-snug group-hover:text-[#2563EB] transition-colors">
                    {item.title}
                  </h3>
                  <p className="text-xs text-slate-700 mt-1.5 leading-relaxed">{item.desc}</p>
                </div>
                <div className="pt-3 border-t border-slate-200/60 flex items-center justify-between text-xs font-semibold text-slate-600 group-hover:text-[#0F172A] transition-colors">
                  <span>{item.cta}</span>
                  <ArrowRight className="w-4 h-4 shrink-0 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION 3: MINDLY-STYLE PASTEL AURA + BALANCED GLASS CARDS + 2x2 GLASS BENTO GRID */}
      <section
        id="features"
        className="reveal-section relative py-16 sm:py-24 border-y border-slate-100"
        style={{
          background:
            "radial-gradient(ellipse at 18% 20%, rgba(191, 219, 254, 0.55) 0%, transparent 55%), radial-gradient(ellipse at 82% 25%, rgba(221, 214, 254, 0.55) 0%, transparent 55%), radial-gradient(ellipse at 50% 90%, rgba(167, 243, 208, 0.45) 0%, #FFFFFF 65%)",
        }}
      >
        <div className="max-w-5xl mx-auto px-4 sm:px-6">
          <div className="text-center max-w-2xl mx-auto">
            <h2 className="text-parallax font-editorial text-4xl sm:text-5xl text-[#0F172A] leading-[1.22]">
              {lang === "ml"
                ? "മനസ്സിന് സുരക്ഷിതത്വം തോന്നുന്ന ഒരു ഇടം"
                : "Your mind deserves a place that feels safe"}
            </h2>
            <p className="mt-3 text-sm sm:text-base text-slate-700 leading-relaxed">
              {lang === "ml"
                ? "താഴെ കാണുന്ന ഏത് കേരള സാഹചര്യവും ടാപ്പ് ചെയ്ത് തണലിന്റെ ശബ്ദവും പടികളും തൽസമയം പരീക്ഷിക്കാം."
                : "Tap any Kerala routine card below to preview Thanal's gentle bilingual guidance and Malayalam voice right here."}
            </p>
          </div>

          {/* Balanced 3-Card Interactive Frosted Glass Selector */}
          <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-4 max-w-4xl mx-auto items-stretch">
            {PRESET_ROUTINES.slice(0, 3).map((r, idx) => {
              const active = idx === selectedRoutineIdx;
              return (
                <button
                  key={r.slug}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setSelectedRoutineIdx(idx);
                    setPreviewStep(0);
                  }}
                  className={`h-full flex flex-col justify-between text-left p-5 rounded-3xl thanal-glass-strong transition-all duration-300 ${
                    active
                      ? "border-[#2563EB] ring-4 ring-[#2563EB]/15 shadow-lg"
                      : "border-slate-200/80 hover:border-slate-300 hover:shadow-md opacity-95 hover:opacity-100"
                  }`}
                >
                  <div className="flex items-center justify-between gap-3 w-full mb-4">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#2563EB]">
                      {r.context} · {r.steps.length} steps
                    </span>
                    <div className="w-9 h-9 rounded-xl bg-blue-50 text-[#2563EB] flex items-center justify-center shrink-0">
                      <StepIcon icon={r.steps[0].icon} className="w-4 h-4" />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <div className="font-bold text-base text-[#0F172A] leading-relaxed">{r.nameMl}</div>
                    <div className="text-xs font-medium text-slate-600">{r.nameEn}</div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* 2x2 Frosted Glass Bento Grid */}
          <div className="mt-16">
            <div className="text-center mb-8">
              <h3 className="font-editorial text-3xl sm:text-4xl text-[#0F172A] leading-[1.2]">
                A path to calmer daily life
              </h3>
              <p className="text-sm text-slate-700 mt-1.5 leading-relaxed">
                Everything a neurodivergent user, family caregiver, and BUDS teacher actually needs—nothing clinical, nothing noisy.
              </p>
            </div>

            <div className="bento-grid grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch">
              <div className="bento-card thanal-glass-strong rounded-[28px] p-7 h-full flex flex-col justify-between hover:-translate-y-1 hover:shadow-lg transition-all duration-300 bg-gradient-to-br from-white/95 via-white/85 to-blue-50/70">
                <div>
                  <div className="w-11 h-11 rounded-2xl bg-blue-50 text-[#2563EB] flex items-center justify-center mb-4">
                    <Mic className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <h4 className="font-bold text-lg text-[#0F172A]">Malayalam &amp; Manglish Voice AI</h4>
                  <p className="text-sm text-slate-700 mt-1.5 leading-relaxed">
                    Dictate any overwhelming event aloud. Whisper + Manus AI instantly builds 4–5 sensory-safe bilingual micro-steps with gentle warnings.
                  </p>
                </div>
              </div>

              <div className="bento-card thanal-glass-strong rounded-[28px] p-7 h-full flex flex-col justify-between hover:-translate-y-1 hover:shadow-lg transition-all duration-300 bg-gradient-to-br from-white/95 via-white/85 to-orange-50/70">
                <div>
                  <div className="w-11 h-11 rounded-2xl bg-orange-50 text-[#E05A3F] flex items-center justify-center mb-4">
                    <ShieldAlert className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <h4 className="font-bold text-lg text-[#0F172A]">1-Tap Sensory Calm Mode</h4>
                  <p className="text-sm text-slate-700 mt-1.5 leading-relaxed">
                    Instantly clears the screen into an 8-second slow breathing ring and 4 large non-verbal tap-to-speak Malayalam cards for bus or crowd overload.
                  </p>
                </div>
              </div>

              <div className="bento-card thanal-glass-strong rounded-[28px] p-7 h-full flex flex-col justify-between hover:-translate-y-1 hover:shadow-lg transition-all duration-300 bg-gradient-to-br from-white/95 via-white/85 to-emerald-50/70">
                <div>
                  <div className="w-11 h-11 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center mb-4">
                    <HeartHandshake className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <h4 className="font-bold text-lg text-[#0F172A]">WhatsApp Care Circle Handoff</h4>
                  <p className="text-sm text-slate-700 mt-1.5 leading-relaxed">
                    Log triggers and what calms best in 2 taps. Share a living bilingual Care Passport with BUDS trainers, fathers, or ASHA workers in one tap.
                  </p>
                </div>
              </div>

              <div className="bento-card thanal-glass-strong rounded-[28px] p-7 h-full flex flex-col justify-between hover:-translate-y-1 hover:shadow-lg transition-all duration-300 bg-gradient-to-br from-white/95 via-white/85 to-violet-50/70">
                <div>
                  <div className="w-11 h-11 rounded-2xl bg-violet-50 text-violet-700 flex items-center justify-center mb-4">
                    <Printer className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <h4 className="font-bold text-lg text-[#0F172A]">₹5 Printable A4 + QR Bridge</h4>
                  <p className="text-sm text-slate-700 mt-1.5 leading-relaxed">
                    Export any routine to a print-ready A4 checklist and laminated pocket Calm Card—plus an interactive Kerala BUDS, DEIC &amp; NISH support map.
                  </p>
                </div>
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
                <h2 className="font-editorial text-4xl text-[#0F172A] leading-[1.2]">
                  How Thanal supports you
                </h2>
                <p className="text-sm text-slate-700 mt-1.5 leading-relaxed">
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
                          ? "thanal-glass-strong border-slate-200"
                          : "bg-slate-50/70 border-slate-100 hover:bg-slate-50"
                      }`}
                    >
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        onClick={() => setOpenAccordion(item.id)}
                        className="w-full min-h-12 px-5 py-4 flex items-center justify-between gap-3 text-left"
                      >
                        <span className="font-semibold text-sm text-[#0F172A] leading-relaxed">
                          {lang === "ml" ? item.titleMl : item.titleEn}
                        </span>
                        <ChevronDown
                          className={`w-4 h-4 text-slate-600 transition-transform shrink-0 ${
                            isOpen ? "rotate-180 text-[#0F172A]" : ""
                          }`}
                          aria-hidden="true"
                        />
                      </button>
                      {isOpen && (
                        <div className="px-5 pb-4 text-xs sm:text-sm text-slate-700 leading-relaxed">
                          {lang === "ml" ? item.bodyMl : item.bodyEn}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Interactive Phone Mockup Preview */}
            <div className="parallax-3d lg:col-span-6 flex justify-center">
              <div className="w-full max-w-[330px] rounded-[42px] bg-[#0F172A] p-3 shadow-2xl shadow-slate-900/15">
                <div className="rounded-[32px] bg-gradient-to-b from-sky-50/50 to-white overflow-hidden p-5 space-y-4">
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
                      className="inline-flex items-center gap-1 min-h-11 px-3.5 py-1.5 rounded-full bg-blue-50 text-[#1D4ED8]"
                    >
                      <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Speak</span>
                    </button>
                  </div>

                  <div className="text-center py-3 space-y-2.5">
                    <div className="w-16 h-16 rounded-2xl bg-white thanal-card-shadow text-[#2563EB] mx-auto flex items-center justify-center">
                      <StepIcon icon={step.icon} className="w-8 h-8" />
                    </div>
                    <h3 className="font-bold text-lg text-[#0F172A] leading-relaxed">
                      {step.titleMl}
                    </h3>
                    <p className="text-xs font-medium text-slate-700">{step.titleEn}</p>
                    <div className="rounded-xl bg-amber-50/90 border border-amber-100 px-3 py-2 text-[11px] font-medium text-amber-900 leading-relaxed">
                      {lang === "ml" ? step.transitionWarningMl : step.transitionWarningEn}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setPreviewStep(i => (i + 1) % demoRoutine.steps.length)
                    }
                    className="w-full min-h-12 rounded-full bg-[#111111] text-white font-semibold text-xs flex items-center justify-center gap-1.5 hover:bg-[#262626]"
                  >
                    <span>Done — Next Step</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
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
              <h2 className="font-editorial text-3xl sm:text-4xl text-[#0F172A] mt-1.5 leading-[1.22]">
                Grounded in real voices from Kerala BUDS trainers, Indian caregivers &amp; autistic adults
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5 items-stretch">
              <blockquote className="thanal-glass-strong rounded-3xl p-6 h-full flex flex-col justify-between gap-4">
                <p className="text-sm text-slate-700 leading-relaxed">
                  "All I used to do was shout on my wife or mother when we were not able to get any
                  idea what my child needed… At times my wife used to cry, and everything was upside
                  down."
                </p>
                <footer className="text-xs font-semibold text-slate-600 border-t border-slate-200/70 pt-3">
                  Indian Father (P2) · Indian Journal of Psychological Medicine (PMC8450736)
                </footer>
              </blockquote>

              <blockquote className="thanal-glass-strong rounded-3xl p-6 h-full flex flex-col justify-between gap-4">
                <p className="text-sm text-slate-700 leading-relaxed">
                  "Some parents might be old and there will be only mothers at home… It is difficult
                  to bring the child on a bus and all, you know right?"
                </p>
                <footer className="text-xs font-semibold text-slate-600 border-t border-slate-200/70 pt-3">
                  Kerala BUDS School Trainer 6 · Public Health Action (PMC9983811)
                </footer>
              </blockquote>

              <blockquote className="thanal-glass-strong rounded-3xl p-6 h-full flex flex-col justify-between gap-4">
                <p className="text-sm text-slate-700 leading-relaxed">
                  "Sometimes when talking to people, my brain doesn't fully process or understand
                  everything immediately… People get frustrated because they think I struggle."
                </p>
                <footer className="text-xs font-semibold text-slate-600 border-t border-slate-200/70 pt-3">
                  Autistic Adult · Live r/AutisticAdults Thread
                </footer>
              </blockquote>
            </div>
          </div>

          {/* Clean Competitor Matrix */}
          <div className="thanal-glass-strong rounded-3xl p-6 sm:p-8 overflow-x-auto">
            <h3 className="font-bold text-xl text-[#0F172A] mb-5">
              Why TechX CogniCraft needs Thanal
            </h3>
            <table className="w-full text-left text-sm border-collapse min-w-[640px]">
              <thead>
                <tr className="text-xs uppercase tracking-wider text-slate-600 border-b border-slate-200/80">
                  <th className="pb-3.5 pr-4 font-semibold">Product</th>
                  <th className="pb-3.5 px-3 font-semibold">Cost</th>
                  <th className="pb-3.5 px-3 text-center font-semibold">Malayalam Voice + AI</th>
                  <th className="pb-3.5 px-3 text-center font-semibold">Ages 5–45 Transitions</th>
                  <th className="pb-3.5 px-3 text-center font-semibold">WhatsApp Handoff</th>
                  <th className="pb-3.5 pl-3 text-center font-semibold">₹5 A4 + QR</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                <tr>
                  <td className="py-4 pr-4 font-semibold text-[#0F172A]">Avaz AAC</td>
                  <td className="py-4 px-3">₹2,999/yr</td>
                  <td className="py-4 px-3 text-center">Paid add-on</td>
                  <td className="py-4 px-3"><X className="w-4 h-4 text-rose-500 mx-auto" aria-label="No" /></td>
                  <td className="py-4 px-3"><X className="w-4 h-4 text-rose-500 mx-auto" aria-label="No" /></td>
                  <td className="py-4 pl-3 text-center">Static boards</td>
                </tr>
                <tr>
                  <td className="py-4 pr-4 font-semibold text-[#0F172A]">Vidyagni (NISH)</td>
                  <td className="py-4 px-3">School SaaS</td>
                  <td className="py-4 px-3"><Check className="w-4 h-4 text-emerald-600 mx-auto" aria-label="Yes" /></td>
                  <td className="py-4 px-3 text-center">Ages 3–8 only</td>
                  <td className="py-4 px-3"><X className="w-4 h-4 text-rose-500 mx-auto" aria-label="No" /></td>
                  <td className="py-4 pl-3 text-center">Worksheets</td>
                </tr>
                <tr>
                  <td className="py-4 pr-4 font-semibold text-[#0F172A]">Goblin Tools</td>
                  <td className="py-4 px-3">Free / $2.99</td>
                  <td className="py-4 px-3"><X className="w-4 h-4 text-rose-500 mx-auto" aria-label="No" /></td>
                  <td className="py-4 px-3 text-center">English text only</td>
                  <td className="py-4 px-3"><X className="w-4 h-4 text-rose-500 mx-auto" aria-label="No" /></td>
                  <td className="py-4 pl-3"><X className="w-4 h-4 text-rose-500 mx-auto" aria-label="No" /></td>
                </tr>
                <tr className="bg-blue-50/70">
                  <td className="py-4 pl-3 pr-4 font-bold text-[#0F172A] rounded-l-xl">Thanal (തണൽ)</td>
                  <td className="py-4 px-3 font-bold text-[#2563EB]">₹0 for families</td>
                  <td className="py-4 px-3"><Check className="w-5 h-5 text-emerald-600 mx-auto" aria-label="Yes" /></td>
                  <td className="py-4 px-3"><Check className="w-5 h-5 text-emerald-600 mx-auto" aria-label="Yes" /></td>
                  <td className="py-4 px-3"><Check className="w-5 h-5 text-emerald-600 mx-auto" aria-label="Yes" /></td>
                  <td className="py-4 pl-3 pr-3 rounded-r-xl"><Check className="w-5 h-5 text-emerald-600 mx-auto" aria-label="Yes" /></td>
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
            <div className="lg:col-span-7 space-y-3.5">
              <p className="text-xs font-bold uppercase tracking-widest text-sky-300">
                SHIFT Step 3: Transforming · Day-After Sustainability
              </p>
              <h2 className="font-editorial text-3xl sm:text-4xl leading-[1.2]">
                Free forever for families. Sustained by Kerala's 293 Kudumbashree BUDS schools &amp; Grama Panchayat plan funds.
              </h2>
              <p className="text-sm text-slate-300 leading-relaxed">
                Local Self-Government plan funds already finance 90% of BUDS operations in Kerala.
                Thanal launches with a zero-cost 2-week Ernakulam BUDS pilot, then scales through an
                affordable ₹2,000/yr institutional pack for custom Malayalam decks and cloud A4 archives.
              </p>
            </div>
            <div className="lg:col-span-5 flex flex-col gap-3">
              <Link
                href="/app"
                className="min-h-12 px-6 rounded-full bg-white text-[#0F172A] font-bold text-sm flex items-center justify-center gap-2 hover:bg-slate-100 transition-colors"
              >
                <Sparkles className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
                <span>Launch Thanal App</span>
              </Link>
              <Link
                href="/print/kochi-water-metro"
                className="min-h-12 px-6 rounded-full bg-white/10 text-white border border-white/20 font-semibold text-sm flex items-center justify-center gap-2 hover:bg-white/15 transition-colors"
              >
                <Printer className="w-4 h-4" aria-hidden="true" />
                <span>Print ₹5 A4 Calm Card</span>
              </Link>
              <Link
                href="/app"
                className="min-h-11 text-xs text-sky-300 text-center inline-flex items-center justify-center gap-1 pt-1 hover:underline"
              >
                <MapPin className="w-3.5 h-3.5" aria-hidden="true" /> Explore Kerala Support Centre Map
              </Link>
            </div>
          </div>
        </div>
      </section>

      <ThanalFooter lang={lang} />

      <CalmModeOverlay open={calmOpen} lang={lang} onClose={() => setCalmOpen(false)} />
    </div>
  );
}
