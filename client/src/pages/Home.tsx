import { CalmModeOverlay } from "@/components/CalmModeOverlay";
import { StepIcon } from "@/components/StepIcon";
import { gsap, prefersReducedMotion, useGSAP } from "@/lib/gsapSetup";
import { loadPreferredLang, savePreferredLang, speakText } from "@/lib/speech";
import { Language, PRESET_ROUTINES } from "@shared/sahachariData";
import {
  ArrowRight,
  Check,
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

const HERO_IMAGE = "/manus-storage/public/async-images/6Ny520KeSiVkedDVIaEWCq/image-1.webp";
const LOGO_IMAGE = "/manus-storage/public/async-images/6Ny520KeSiVkedDVIaEWCq/image-2.webp";

export default function Home() {
  const [lang, setLang] = useState<Language>(() => loadPreferredLang());
  const [previewStep, setPreviewStep] = useState(0);
  const [calmOpen, setCalmOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  const demoRoutine = PRESET_ROUTINES[0];
  const step = demoRoutine.steps[previewStep];

  useGSAP(
    () => {
      if (prefersReducedMotion()) return;
      gsap.from(".hero-stagger", {
        y: 22,
        opacity: 0,
        duration: 0.72,
        stagger: 0.09,
        ease: "sahachariCalm",
        clearProps: "transform,opacity",
      });

      gsap.utils.toArray<HTMLElement>(".reveal-section").forEach(section => {
        gsap.from(section, {
          y: 24,
          opacity: 0,
          duration: 0.7,
          ease: "sahachariCalm",
          clearProps: "transform,opacity",
          scrollTrigger: {
            trigger: section,
            start: "top 86%",
            once: true,
          },
        });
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
    <div ref={rootRef} className="min-h-screen bg-[#FAF7F2] text-[#182623]">
      {/* Fixed Editorial Header */}
      <header className="sticky top-0 z-30 bg-[#FAF7F2]/95 backdrop-blur-md border-b border-[#DDD5C7]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src={LOGO_IMAGE}
              alt="Sahachari logo"
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl object-cover border border-[#1B5E53]/20 shrink-0"
            />
            <div className="min-w-0">
              <div className="font-display font-bold text-base sm:text-xl leading-tight text-[#143D36] truncate">
                Sahachari · സഹചാരി
              </div>
              <div className="hidden sm:block text-xs text-[#4C5F5A] mt-0.5">
                TechX CogniCraft 2026 · Kochi Water Metro Edition
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleLang}
              className="min-h-10 px-2.5 sm:px-3.5 rounded-xl bg-white border border-[#DDD5C7] text-xs sm:text-sm font-semibold text-[#143D36] flex items-center gap-1.5 hover:bg-[#E6F0EC] transition-colors shrink-0"
            >
              <Languages className="w-4 h-4 text-[#1B5E53]" />
              <span>{lang === "ml" ? "English" : "മലയാളം"}</span>
            </button>
            <Link
              href="/app"
              className="min-h-10 px-3 sm:px-4 rounded-xl bg-[#1B5E53] text-white font-bold text-xs sm:text-sm inline-flex items-center gap-1.5 hover:bg-[#14473E] transition-colors shrink-0 whitespace-nowrap"
            >
              <span>{lang === "ml" ? "ആപ്പ് തുറക്കാം" : "Open Live App"}</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section — Balanced Editorial Split */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-10 pb-14 sm:pt-14 sm:pb-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-5">
            <div className="hero-stagger inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#E6F0EC] border border-[#1B5E53]/20 text-xs font-bold text-[#143D36]">
              <span>RPwD Act 2016 Section 2(ze) · Malayalam-First · Offline + Paper</span>
            </div>

            <h1 className="hero-stagger text-4xl sm:text-5xl font-bold text-[#143D36] leading-[1.15] tracking-tight">
              {lang === "ml"
                ? "ഓരോ ദിവസത്തെ മാറ്റങ്ങളും ശാന്തമാക്കുന്ന സഹചാരി."
                : "One calm step at a time—at home, on the bus, and at BUDS school."}
            </h1>

            <p className="hero-stagger text-base sm:text-lg text-[#3D524D] leading-relaxed max-w-xl">
              {lang === "ml"
                ? "ഓട്ടിസം, എ.ഡി.എച്ച്.ഡി, അല്ലെങ്കിൽ ബുദ്ധിപരമായ വെല്ലുവിളികൾ നേരിടുന്നവർക്കും അവരുടെ അമ്മമാർക്കും ബഡ്സ് ടീച്ചർമാർക്കും വേണ്ടിയുള്ള മലയാളം-ഫസ്റ്റ്, ഓഫ്‌ലൈൻ കെയർ കമ്പാനിയൻ."
                : "Sahachari is a Malayalam-first, offline-capable cognitive transition, Calm Mode, WhatsApp care-handoff, and printable A4 card companion for neurodivergent individuals (ages 5–45), family caregivers, and Kerala frontline workers."}
            </p>

            {/* Clean 2-button primary row + calm secondary text links */}
            <div className="hero-stagger flex flex-wrap gap-3 pt-1">
              <Link
                href="/app"
                className="min-h-14 px-7 rounded-2xl bg-[#1B5E53] text-white font-bold text-base inline-flex items-center gap-2.5 hover:bg-[#14473E] shadow-xs transition-all active:scale-[0.98]"
              >
                <span>{lang === "ml" ? "ലൈവ് ഡെമോ തുറക്കാം" : "Launch Live Companion App"}</span>
                <ArrowRight className="w-5 h-5" />
              </Link>
              <button
                type="button"
                onClick={() => setCalmOpen(true)}
                className="min-h-14 px-6 rounded-2xl bg-[#C75B39] text-white font-bold text-base inline-flex items-center gap-2 hover:bg-[#A94A2C] transition-all active:scale-[0.98]"
              >
                <ShieldAlert className="w-5 h-5" />
                <span>{lang === "ml" ? "ശാന്തമാകൂ പരീക്ഷിക്കാം" : "Try 1-Tap Calm Mode"}</span>
              </button>
            </div>

            <div className="hero-stagger flex flex-wrap items-center gap-5 pt-1 text-sm font-semibold text-[#1B5E53]">
              <Link
                href="/print/kochi-water-metro"
                className="inline-flex items-center gap-1.5 hover:underline"
              >
                <Printer className="w-4 h-4" />
                <span>
                  {lang === "ml" ? "₹5 A4 പോക്കറ്റ് കാർഡ് കാണാം" : "Preview ₹5 Printable A4 Calm Card"}
                </span>
              </Link>
              <span className="text-[#DDD5C7]">|</span>
              <span className="text-xs font-medium text-[#4C5F5A]">
                {lang === "ml"
                  ? "ലോഗിൻ വേണ്ട · ഇന്റർനെറ്റ് ഇല്ലാതെയും പ്രവർത്തിക്കും"
                  : "Zero login · Works offline on ₹6,000 Android phones"}
              </span>
            </div>
          </div>

          <div className="hero-stagger lg:col-span-5">
            <div className="rounded-3xl overflow-hidden border-2 border-[#1B5E53]/20 bg-white shadow-md">
              <img
                src={HERO_IMAGE}
                alt="Kerala mother and child calmly using a visual step card at Kochi Water Metro"
                className="w-full aspect-[4/3] object-cover"
              />
              <div className="px-5 py-3.5 bg-white border-t border-[#EEE7DB] flex items-center justify-between gap-2 text-xs font-semibold text-[#4C5F5A]">
                <span>Built for Kochi buses, Water Metro &amp; 293 Kerala BUDS centres</span>
                <span className="text-[#1B5E53] font-bold shrink-0">₹0 for families</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Embedded Live Interactive Preview Strip */}
      <section className="reveal-section bg-[#E6F0EC]/75 border-y border-[#D1E2DB] py-12">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-5 space-y-3">
              <p className="text-xs font-bold uppercase tracking-widest text-[#1B5E53]">
                Try It Live Right Here
              </p>
              <h2 className="text-3xl font-bold text-[#143D36]">
                {lang === "ml"
                  ? "കൊച്ചി വാട്ടർ മെട്രോ യാത്ര — ഒരു സമയം ഒരു പടി"
                  : "Kochi Water Metro trip — one calm step at a time"}
              </h2>
              <p className="text-sm text-[#3D524D] leading-relaxed">
                Tap through this live interactive preview. Every card combines a clear icon, plain
                Malayalam and English text, a gentle sensory warning, and spoken voice—with zero
                ticking countdown stress.
              </p>
              <div className="flex flex-wrap gap-2 pt-2 text-xs font-semibold text-[#143D36]">
                <span className="px-3 py-1.5 rounded-full bg-white border border-[#1B5E53]/20 flex items-center gap-1.5">
                  <Mic className="w-3.5 h-3.5 text-[#1B5E53]" /> Malayalam Voice AI
                </span>
                <span className="px-3 py-1.5 rounded-full bg-white border border-[#1B5E53]/20 flex items-center gap-1.5">
                  <HeartHandshake className="w-3.5 h-3.5 text-[#1B5E53]" /> WhatsApp Handoff
                </span>
                <span className="px-3 py-1.5 rounded-full bg-white border border-[#1B5E53]/20 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-[#1B5E53]" /> Kerala Support Map
                </span>
              </div>
            </div>

            <div className="lg:col-span-7">
              <div className="bg-white rounded-3xl border-2 border-[#1B5E53] p-6 shadow-sm space-y-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#1B5E53] uppercase">
                    Step {previewStep + 1} of {demoRoutine.steps.length} ·{" "}
                    {lang === "ml" ? demoRoutine.nameMl : demoRoutine.nameEn}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      speakText(lang === "ml" ? step.titleMl : step.titleEn, lang)
                    }
                    className="min-h-10 px-3.5 rounded-full bg-[#E6F0EC] text-[#143D36] font-bold text-xs flex items-center gap-1.5 hover:bg-[#D5E6DF]"
                  >
                    <Volume2 className="w-4 h-4 text-[#1B5E53]" />
                    <span>{lang === "ml" ? "കേൾക്കാം" : "Speak"}</span>
                  </button>
                </div>

                <div className="flex items-center gap-4">
                  <div className="w-16 h-16 rounded-2xl bg-[#E6F0EC] text-[#1B5E53] flex items-center justify-center shrink-0">
                    <StepIcon icon={step.icon} className="w-9 h-9" />
                  </div>
                  <div>
                    <h3 className="text-xl font-bold text-[#143D36]">{step.titleMl}</h3>
                    <p className="text-sm font-semibold text-[#4C5F5A]">{step.titleEn}</p>
                    <p className="text-xs text-[#8A4329] mt-1">
                      {lang === "ml" ? step.transitionWarningMl : step.transitionWarningEn}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 pt-2 border-t border-[#EEE7DB]">
                  <button
                    type="button"
                    onClick={() =>
                      setPreviewStep(i => (i === 0 ? demoRoutine.steps.length - 1 : i - 1))
                    }
                    className="min-h-12 px-4 rounded-xl bg-[#F1ECE3] text-[#182623] font-bold text-sm hover:bg-[#E6DFD3]"
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setPreviewStep(i => (i + 1) % demoRoutine.steps.length)
                    }
                    className="min-h-12 px-6 rounded-xl bg-[#1B5E53] text-white font-bold text-sm flex items-center gap-2 hover:bg-[#14473E]"
                  >
                    <span>Done — Next Step</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Verified User Quotes */}
      <section className="reveal-section max-w-6xl mx-auto px-4 sm:px-6 py-14 sm:py-16">
        <div className="max-w-2xl mb-8">
          <p className="text-xs font-bold uppercase tracking-widest text-[#C75B39]">
            SHIFT Step 1: Sensing · Verified Evidence, Not Assumptions
          </p>
          <h2 className="text-3xl font-bold text-[#143D36] mt-1">
            Built directly from real quotes of Indian caregivers, Kerala BUDS trainers, and neurodivergent adults
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <blockquote className="bg-white rounded-3xl border border-[#DDD5C7] p-6 flex flex-col justify-between gap-4 shadow-2xs">
            <p className="text-sm text-[#182623] leading-relaxed">
              "All I used to do was shout on my wife or mother when we were not able to get any idea
              what my child needed due to which he was showing aggressive behavior. At times my wife
              used to cry, and everything was upside down."
            </p>
            <footer className="text-xs font-semibold text-[#4C5F5A] border-t border-[#EEE7DB] pt-3">
              Indian Father (P2) · Indian Journal of Psychological Medicine (PMC8450736)
            </footer>
          </blockquote>

          <blockquote className="bg-white rounded-3xl border border-[#DDD5C7] p-6 flex flex-col justify-between gap-4 shadow-2xs">
            <p className="text-sm text-[#182623] leading-relaxed">
              "Some parents might be old and there will be only mothers at home… Some doctors will
              insist on bringing the child. It is difficult to bring the child on a bus and all, you
              know right?"
            </p>
            <footer className="text-xs font-semibold text-[#4C5F5A] border-t border-[#EEE7DB] pt-3">
              Kerala BUDS School Trainer 6 · Public Health Action (PMC9983811)
            </footer>
          </blockquote>

          <blockquote className="bg-white rounded-3xl border border-[#DDD5C7] p-6 flex flex-col justify-between gap-4 shadow-2xs">
            <p className="text-sm text-[#182623] leading-relaxed">
              "Sometimes when talking to people, my brain doesn't fully process or understand
              everything immediately… People might occasionally get frustrated with me because they
              think I struggle to understand things."
            </p>
            <footer className="text-xs font-semibold text-[#4C5F5A] border-t border-[#EEE7DB] pt-3">
              Autistic Adult · Live r/AutisticAdults Community Thread
            </footer>
          </blockquote>
        </div>
      </section>

      {/* Competitor Gap Matrix */}
      <section className="reveal-section bg-white border-y border-[#DDD5C7] py-14 sm:py-16">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="max-w-2xl mb-8">
            <p className="text-xs font-bold uppercase tracking-widest text-[#1B5E53]">
              Why This Hackathon Needs Sahachari
            </p>
            <h2 className="text-3xl font-bold text-[#143D36] mt-1">
              How Sahachari closes the exact gap existing tools leave open
            </h2>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-[#DDD5C7]">
            <table className="w-full text-left text-sm border-collapse">
              <thead>
                <tr className="bg-[#FAF7F2] text-[#143D36] border-b border-[#DDD5C7]">
                  <th className="p-4 font-bold">Product</th>
                  <th className="p-4 font-bold">Cost</th>
                  <th className="p-4 font-bold">Malayalam Voice + Icons</th>
                  <th className="p-4 font-bold">Ages 5–45 Daily Transitions</th>
                  <th className="p-4 font-bold">WhatsApp Care Handoff</th>
                  <th className="p-4 font-bold">A4 Paper + QR Fallback</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEE7DB]">
                <tr>
                  <td className="p-4 font-bold">Avaz AAC</td>
                  <td className="p-4 text-[#4C5F5A]">₹2,999/yr India</td>
                  <td className="p-4 text-[#4C5F5A]">Paid add-on</td>
                  <td className="p-4"><X className="w-4 h-4 text-[#B43D2C]" /></td>
                  <td className="p-4"><X className="w-4 h-4 text-[#B43D2C]" /></td>
                  <td className="p-4 text-[#4C5F5A]">Static boards</td>
                </tr>
                <tr>
                  <td className="p-4 font-bold">Vidyagni (NISH)</td>
                  <td className="p-4 text-[#4C5F5A]">School SaaS</td>
                  <td className="p-4"><Check className="w-4 h-4 text-[#1B5E53]" /></td>
                  <td className="p-4 text-[#4C5F5A]">Ages 3–8 classroom only</td>
                  <td className="p-4"><X className="w-4 h-4 text-[#B43D2C]" /></td>
                  <td className="p-4 text-[#4C5F5A]">Worksheets</td>
                </tr>
                <tr>
                  <td className="p-4 font-bold">Jellow Communicator</td>
                  <td className="p-4 text-[#4C5F5A]">Free</td>
                  <td className="p-4 text-[#4C5F5A]">EN/HI/EU portal</td>
                  <td className="p-4 text-[#4C5F5A]">6 split apps</td>
                  <td className="p-4"><X className="w-4 h-4 text-[#B43D2C]" /></td>
                  <td className="p-4 text-[#4C5F5A]">PDF booklets</td>
                </tr>
                <tr>
                  <td className="p-4 font-bold">Goblin Tools</td>
                  <td className="p-4 text-[#4C5F5A]">Free web / $2.99</td>
                  <td className="p-4"><X className="w-4 h-4 text-[#B43D2C]" /></td>
                  <td className="p-4 text-[#4C5F5A]">English text only</td>
                  <td className="p-4"><X className="w-4 h-4 text-[#B43D2C]" /></td>
                  <td className="p-4"><X className="w-4 h-4 text-[#B43D2C]" /></td>
                </tr>
                <tr className="bg-[#E6F0EC]/80">
                  <td className="p-4 font-bold text-[#143D36]">Sahachari (സഹചാരി)</td>
                  <td className="p-4 font-bold text-[#1B5E53]">Free for families</td>
                  <td className="p-4"><Check className="w-5 h-5 text-[#1B5E53]" /></td>
                  <td className="p-4"><Check className="w-5 h-5 text-[#1B5E53]" /></td>
                  <td className="p-4"><Check className="w-5 h-5 text-[#1B5E53]" /></td>
                  <td className="p-4"><Check className="w-5 h-5 text-[#1B5E53]" /></td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Post-Hackathon Sustainability & Kerala BUDS Pilot */}
      <section className="reveal-section max-w-6xl mx-auto px-4 sm:px-6 py-14 sm:py-16">
        <div className="rounded-3xl bg-[#143D36] text-[#FAF7F2] p-8 sm:p-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-8 space-y-4">
            <p className="text-xs font-bold uppercase tracking-widest text-[#9AD3C2]">
              SHIFT Step 3: Transforming · What Happens the Day After the Hackathon
            </p>
            <h2 className="text-3xl font-bold leading-tight">
              Free forever for families. Sustained by Kerala's 293 Kudumbashree BUDS schools and Grama Panchayat plan funds.
            </h2>
            <p className="text-sm sm:text-base text-[#D8EAE4] leading-relaxed">
              Field data from Kerala shows that Local Self-Government plan funds already finance 90%
              of BUDS operations, including smart classrooms. Sahachari launches with a zero-cost
              2-week micro-pilot in Ernakulam BUDS schools, then scales via a ₹2,000/year
              Panchayat/CSR institutional pack covering custom Malayalam templates, cloud A4 card
              archives, and trainer onboarding.
            </p>
          </div>
          <div className="lg:col-span-4 flex flex-col gap-3">
            <Link
              href="/app"
              className="min-h-14 px-6 rounded-2xl bg-[#FAF7F2] text-[#143D36] font-bold text-base flex items-center justify-center gap-2 hover:bg-white"
            >
              <Sparkles className="w-5 h-5 text-[#1B5E53]" />
              <span>Test Full Companion App</span>
            </Link>
            <Link
              href="/print/kochi-water-metro"
              className="min-h-14 px-6 rounded-2xl bg-[#1B5E53] text-white border border-white/20 font-bold text-base flex items-center justify-center gap-2 hover:bg-[#237466]"
            >
              <Printer className="w-5 h-5" />
              <span>Print Sample A4 Card</span>
            </Link>
          </div>
        </div>
      </section>

      <footer className="border-t border-[#DDD5C7] py-6 text-center text-xs text-[#4C5F5A]">
        Sahachari (സഹചാരി) · Built solo with Manus for TechX CogniCraft 2026 (RSET Kakkanad &amp; Kochi Water Metro) · Aligned with UN CRPD Article 2 &amp; India RPwD Act 2016 Section 2(ze)
      </footer>

      <CalmModeOverlay open={calmOpen} lang={lang} onClose={() => setCalmOpen(false)} />
    </div>
  );
}
