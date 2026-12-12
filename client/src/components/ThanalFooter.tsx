import { Language } from "@shared/sahachariData";
import { ArrowRight, HeartHandshake, MapPin, Printer, Sparkles } from "lucide-react";
import { useState } from "react";
import { Link } from "wouter";

const THANAL_LOGO =
  "/manus-storage/public/async-images/VRku7a1Rkq5Wn1Y9YT2Pe8/image-3.webp";
const HERO_SKY_FALLBACK =
  "/manus-storage/public/async-images/VRku7a1Rkq5Wn1Y9YT2Pe8/image-1.webp";

interface ThanalFooterProps {
  lang: Language;
}

export function ThanalFooter({ lang }: ThanalFooterProps) {
  const [videoReady, setVideoReady] = useState(false);

  return (
    <footer className="relative overflow-hidden bg-white pt-14 sm:pt-20">
      {/* Seamless Top-White to Feel-Good Backwaters Sky Backdrop */}
      <div className="relative w-full">
        <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 pb-10">
          <div className="bg-white/55 backdrop-blur-2xl border border-white/85 shadow-[0_24px_60px_-15px_rgba(15,23,42,0.16)] rounded-[34px] p-7 sm:p-10 grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
            <div className="md:col-span-6 space-y-3">
              <div className="flex items-center gap-2.5">
                <img
                  src={THANAL_LOGO}
                  alt="Thanal logo"
                  className="w-9 h-9 rounded-xl object-contain"
                />
                <span className="font-display font-bold text-xl text-[#0F172A]">
                  Thanal <span className="text-[#2563EB]">· തണൽ</span>
                </span>
              </div>
              <h3 className="font-editorial text-2xl sm:text-3xl text-[#0F172A] leading-snug">
                {lang === "ml"
                  ? "ഓരോ യാത്രയും, ഓരോ ദിവസവും, അല്പം കൂടി ശാന്തമാകട്ടെ."
                  : "A cooler shade for every daily transition."}
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed max-w-md">
                {lang === "ml"
                  ? "ടെക്-എക്സ് കോഗ്നിക്രാഫ്റ്റ് 2026 (കൊച്ചി) വേണ്ടി നിർമ്മിച്ച മലയാളം-ഫസ്റ്റ്, ഓഫ്‌ലൈൻ കെയർ കമ്പാനിയൻ."
                  : "Malayalam-first, offline-capable transition guide, Calm Mode, WhatsApp Care Passport, and ₹5 printable A4 cards—free forever for families."}
              </p>
            </div>

            <div className="md:col-span-3 space-y-2.5 text-sm">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Explore Live App
              </p>
              <div className="flex flex-col gap-2 font-medium text-slate-700">
                <Link href="/app?tab=bots" className="hover:text-[#2563EB] inline-flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-[#E05A3F]" /> Interactive 3D Bots
                </Link>
                <Link href="/app?tab=guide" className="hover:text-[#2563EB] inline-flex items-center gap-1.5">
                  <ArrowRight className="w-3.5 h-3.5 text-[#2563EB]" /> Transition Guide
                </Link>
                <Link href="/app?tab=builder" className="hover:text-[#2563EB] inline-flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-violet-600" /> Malayalam Voice AI
                </Link>
                <Link href="/app?tab=care" className="hover:text-[#2563EB] inline-flex items-center gap-1.5">
                  <HeartHandshake className="w-3.5 h-3.5 text-emerald-600" /> Care Circle Handoff
                </Link>
                <Link href="/print/kochi-water-metro" className="hover:text-[#2563EB] inline-flex items-center gap-1.5">
                  <Printer className="w-3.5 h-3.5 text-[#E05A3F]" /> ₹5 Printable A4 Card
                </Link>
              </div>
            </div>

            <div className="md:col-span-3 space-y-3">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Kerala Ecosystem
              </p>
              <p className="text-xs text-slate-600 leading-relaxed">
                Aligned with UN CRPD Article 2, India RPwD Act 2016 Section 2(ze), and Kerala's 293 Kudumbashree BUDS schools.
              </p>
              <Link
                href="/app?tab=map"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#2563EB] hover:underline"
              >
                <MapPin className="w-3.5 h-3.5" /> Open Kerala Support Map →
              </Link>
            </div>
          </div>

          <div className="mt-6 flex justify-center">
            <div className="inline-flex items-center px-5 py-2 rounded-full bg-white/65 backdrop-blur-xl border border-white/85 text-xs font-semibold text-slate-800 shadow-xs">
              Thanal · തണൽ — TechX CogniCraft 2026 · RSET Kakkanad &amp; Kochi Water Metro · ₹0 for Families
            </div>
          </div>
        </div>

        {/* Atmospheric Seedance 2.5 Backwaters / Sky Backdrop Behind Footer */}
        <div className="absolute inset-0 -z-0 pointer-events-none overflow-hidden">
          <img
            src={HERO_SKY_FALLBACK}
            alt=""
            aria-hidden="true"
            className="w-full h-full object-cover object-bottom opacity-85"
          />
          <video
            autoPlay
            loop
            muted
            playsInline
            onCanPlay={() => setVideoReady(true)}
            className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-1000 ${
              videoReady ? "opacity-90" : "opacity-0"
            }`}
          >
            <source src="/assets/thanal-backwaters-calm.mp4" type="video/mp4" />
          </video>
          <div
            className="absolute inset-x-0 top-0 h-[55%]"
            style={{
              background:
                "linear-gradient(to bottom, #FFFFFF 0%, rgba(255,255,255,0.92) 35%, rgba(255,255,255,0.3) 75%, transparent 100%)",
            }}
          />
        </div>
      </div>
    </footer>
  );
}
