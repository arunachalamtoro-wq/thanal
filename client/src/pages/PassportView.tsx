import { speakText } from "@/lib/speech";
import { trpc } from "@/lib/trpc";
import {
  AlertTriangle,
  CheckCircle2,
  HeartHandshake,
  Lock,
  Phone,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Volume2,
} from "lucide-react";
import { useState } from "react";
import { Link, useRoute } from "wouter";

const LOGO_MARK_URL =
  "/manus-storage/public/async-images/VRku7a1Rkq5Wn1Y9YT2Pe8/image-3.webp";

export default function PassportView() {
  const [, params] = useRoute("/passport/:token");
  const token = params?.token ?? "";
  const [pinInput, setPinInput] = useState("");
  const [submittedPin, setSubmittedPin] = useState<string | undefined>(undefined);
  const [lang, setLang] = useState<"ml" | "en">("ml");

  const query = trpc.passportShare.view.useQuery(
    { token, pin: submittedPin },
    { enabled: Boolean(token), retry: false }
  );

  const data = query.data;

  return (
    <div className="min-h-screen bg-gradient-to-b from-white via-[#F4FAFF] to-[#E6F4FE] text-[#0F172A] px-4 py-6 sm:py-10">
      <div className="max-w-lg mx-auto space-y-5">
        {/* Top Frosted Glass Brand Bar */}
        <header className="thanal-glass-strong rounded-full px-4 py-2.5 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2">
            <img src={LOGO_MARK_URL} alt="Thanal" className="w-7 h-7 rounded-lg object-cover" />
            <span className="font-bold text-sm tracking-tight">
              Thanal <span className="text-[#2563EB]">· തണൽ</span>
            </span>
          </Link>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full">
              <ShieldCheck className="w-3.5 h-3.5" />
              Care Passport
            </span>
            <button
              type="button"
              onClick={() => setLang(l => (l === "ml" ? "en" : "ml"))}
              className="text-xs font-bold px-2.5 py-1 rounded-full bg-white border border-slate-200"
            >
              {lang === "ml" ? "EN" : "മല"}
            </button>
          </div>
        </header>

        {query.isLoading && (
          <div className="thanal-glass-strong rounded-[28px] p-8 text-center">
            <Sparkles className="w-8 h-8 text-[#2563EB] mx-auto animate-pulse mb-3" />
            <p className="text-sm font-semibold text-slate-600">
              {lang === "ml"
                ? "സുരക്ഷിത കെയർ പാസ്‌പോർട്ട് തുറക്കുന്നു..."
                : "Opening protected Care Passport..."}
            </p>
          </div>
        )}

        {/* Revoked / Expired / Not Found */}
        {data && (data.status === "revoked" || data.status === "expired" || data.status === "not_found") && (
          <div className="thanal-glass-strong rounded-[30px] p-8 text-center space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
              <ShieldAlert className="w-7 h-7" />
            </div>
            <h1 className="text-xl font-extrabold text-[#0F172A]">
              {data.status === "revoked"
                ? lang === "ml"
                  ? "ഈ QR പാസ്‌പോർട്ട് റദ്ദാക്കിയിരിക്കുന്നു"
                  : "Access Revoked by Caregiver"
                : data.status === "expired"
                ? lang === "ml"
                  ? "ഈ QR പാസ്‌പോർട്ടിന്റെ കാലാവധി കഴിഞ്ഞു"
                  : "Care Passport Expired"
                : "Care Passport Not Found"}
            </h1>
            <p className="text-sm text-slate-500 leading-relaxed">
              {lang === "ml"
                ? "സ്വകാര്യത സംരക്ഷിക്കുന്നതിനായി ഈ കെയർ പാസ്‌പോർട്ട് ഇപ്പോൾ ലഭ്യമല്ല. പുതിയ QR കോഡിനായി കുടുംബാംഗവുമായി ബന്ധപ്പെടുക."
                : "To protect privacy, this QR Care Passport is no longer active. Please ask the caregiver for a fresh QR code if needed."}
            </p>
          </div>
        )}

        {/* PIN Protection Gate */}
        {data && data.status === "pin_required" && (
          <div className="thanal-glass-strong rounded-[30px] p-7 space-y-5 text-center">
            <div className="w-14 h-14 rounded-2xl bg-blue-50 text-[#2563EB] flex items-center justify-center mx-auto">
              <Lock className="w-7 h-7" />
            </div>
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#2563EB]">
                Protected Care Passport
              </span>
              <h1 className="text-xl font-extrabold mt-1">
                {lang === "ml"
                  ? `${data.displayName} — പിൻ (PIN) നൽകുക`
                  : `Enter Helper PIN for ${data.displayName}`}
              </h1>
              <p className="text-xs text-slate-500 mt-1">
                {lang === "ml"
                  ? "അംഗീകൃത അധ്യാപകർക്കോ സഹായികൾക്കോ മാത്രമേ ഈ വിവരങ്ങൾ കാണാൻ കഴിയൂ."
                  : "Only authorised teachers, nurses, or helpers with the caregiver's PIN can view these preferences."}
              </p>
            </div>

            <form
              onSubmit={e => {
                e.preventDefault();
                setSubmittedPin(pinInput.trim());
              }}
              className="space-y-3"
            >
              <input
                type="password"
                inputMode="numeric"
                maxLength={8}
                value={pinInput}
                onChange={e => setPinInput(e.target.value)}
                placeholder="4-digit PIN (e.g. 1234)"
                className="w-full h-12 rounded-2xl border border-slate-200 bg-white px-4 text-center text-lg font-bold tracking-[0.3em]"
                required
              />
              {data.wrongPin && (
                <p className="text-xs font-bold text-rose-600">
                  {lang === "ml" ? "പിൻ തെറ്റാണ്. വീണ്ടും ശ്രമിക്കുക." : "Incorrect PIN. Please try again."}
                </p>
              )}
              <button
                type="submit"
                className="w-full h-12 rounded-full bg-[#111111] text-white font-bold text-sm hover:bg-[#262626]"
              >
                {lang === "ml" ? "പാസ്‌പോർട്ട് തുറക്കാം" : "Unlock Care Passport"}
              </button>
            </form>
          </div>
        )}

        {/* Active Consented Care Passport */}
        {data && data.status === "ok" && (
          <div className="space-y-4">
            {/* Hero Identity & Speak Card */}
            <div className="thanal-glass-strong rounded-[30px] p-6 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#2563EB] bg-blue-50 px-2.5 py-1 rounded-full">
                    <HeartHandshake className="w-3.5 h-3.5" />
                    {lang === "ml" ? "എന്നെ സഹായിക്കാൻ" : "How to Support Me"}
                  </span>
                  <h1 className="text-2xl font-extrabold text-[#0F172A] mt-2">
                    {data.passport.displayName}
                  </h1>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    speakText(
                      lang === "ml"
                        ? data.passport.communicationStyleMl
                        : data.passport.communicationStyleEn,
                      lang
                    )
                  }
                  className="h-10 px-3.5 rounded-full bg-blue-50 text-[#2563EB] font-bold text-xs inline-flex items-center gap-1.5 hover:bg-blue-100 shrink-0"
                >
                  <Volume2 className="w-4 h-4" />
                  <span>{lang === "ml" ? "കേൾക്കാം" : "Speak"}</span>
                </button>
              </div>

              <div className="rounded-2xl bg-white/90 border border-slate-200/80 p-4 space-y-1.5">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  {lang === "ml" ? "എന്നോട് സംസാരിക്കേണ്ട വിധം" : "How to Communicate With Me"}
                </p>
                <p className="text-base font-bold text-[#0F172A] leading-snug">
                  {data.passport.communicationStyleMl}
                </p>
                <p className="text-sm text-slate-600 leading-relaxed">
                  {data.passport.communicationStyleEn}
                </p>
              </div>
            </div>

            {/* What Causes Discomfort */}
            <div className="thanal-glass-strong rounded-[28px] p-5 space-y-3">
              <h2 className="text-sm font-bold text-[#E05A3F] flex items-center gap-2">
                <AlertTriangle className="w-4 h-4" />
                <span>
                  {lang === "ml"
                    ? "അസ്വസ്ഥത ഉണ്ടാക്കുന്ന സാഹചര്യങ്ങൾ"
                    : "Situations That Cause Discomfort"}
                </span>
              </h2>
              <div className="flex flex-wrap gap-2">
                {data.passport.triggers.map((t, i) => (
                  <span
                    key={i}
                    className="text-xs font-semibold px-3 py-1.5 rounded-full bg-orange-50 border border-orange-200/80 text-orange-900"
                  >
                    {t}
                  </span>
                ))}
              </div>
            </div>

            {/* What Helps Them Feel Comfortable */}
            <div className="thanal-glass-strong rounded-[28px] p-5 space-y-3">
              <h2 className="text-sm font-bold text-emerald-700 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4" />
                <span>
                  {lang === "ml"
                    ? "ശാന്തമാകാൻ സഹായിക്കുന്ന കാര്യങ്ങൾ"
                    : "What Helps Me Feel Comfortable"}
                </span>
              </h2>
              <div className="flex flex-wrap gap-2">
                {data.passport.calmers.map((c, i) => (
                  <span
                    key={i}
                    className="text-xs font-semibold px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-200/80 text-emerald-900"
                  >
                    {c}
                  </span>
                ))}
              </div>
            </div>

            {/* Consented Emergency Contact */}
            {data.passport.includeEmergencyContact && data.passport.emergencyContact && (
              <div className="thanal-glass-strong rounded-[28px] p-5 flex items-center justify-between gap-3">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    {lang === "ml" ? "അടിയന്തര കോൺടാക്റ്റ് (സമ്മതത്തോടെ)" : "Emergency Contact (Consented)"}
                  </p>
                  <p className="text-sm font-bold text-[#0F172A] mt-0.5">
                    {data.passport.emergencyContact}
                  </p>
                </div>
                <a
                  href={`tel:${data.passport.emergencyContact.replace(/[^+\d]/g, "")}`}
                  className="h-10 px-4 rounded-full bg-emerald-600 text-white font-bold text-xs inline-flex items-center gap-1.5 shrink-0 hover:bg-emerald-700"
                >
                  <Phone className="w-3.5 h-3.5" />
                  <span>{lang === "ml" ? "വിളിക്കുക" : "Call"}</span>
                </a>
              </div>
            )}

            {/* Privacy Footer */}
            <p className="text-[11px] text-center text-slate-500 px-3 leading-relaxed">
              Shared with explicit caregiver consent via <strong>Thanal · തണൽ</strong>. Valid until{" "}
              {new Date(data.passport.expiresAt).toLocaleDateString()}. Caregivers can revoke this QR
              code anytime.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
