import { prefersReducedMotion } from "@/lib/gsapSetup";
import { speakText } from "@/lib/speech";
import { trpc } from "@/lib/trpc";
import { TRPCClientError } from "@trpc/client";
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
  WifiOff,
} from "lucide-react";
import { useState } from "react";
import { Link, useRoute } from "wouter";

const LOGO_MARK_URL = "/assets/stitch/logo.png";

export default function PassportView() {
  const [, params] = useRoute("/passport/:token");
  const token = params?.token ?? "";
  const [pinInput, setPinInput] = useState("");
  const [submittedPin, setSubmittedPin] = useState<string | undefined>(undefined);
  const [lang, setLang] = useState<"ml" | "en">("ml");
  const isOnline = typeof navigator !== "undefined" ? navigator.onLine : true;
  const reducedMotion = prefersReducedMotion();

  const query = trpc.passportShare.view.useQuery(
    { token, pin: submittedPin },
    { enabled: Boolean(token) && isOnline, retry: false }
  );

  const data = query.data as
    | {
        status: string;
        message?: string;
        passport?: {
          displayName: string;
          communicationStyleEn: string;
          communicationStyleMl: string;
          triggers: string[];
          calmers: string[];
          includeEmergencyContact?: boolean;
          emergencyContact?: string | null;
          expiresAt: string | Date;
        };
      }
    | undefined;

  const queryError = query.error instanceof TRPCClientError ? query.error : null;
  const isRateLimited =
    queryError?.data?.code === "TOO_MANY_REQUESTS" ||
    data?.status === "rate_limited" ||
    data?.status === "locked";
  const isUnavailable =
    data?.status === "revoked" ||
    data?.status === "expired" ||
    data?.status === "not_found" ||
    data?.status === "unavailable" ||
    queryError?.data?.code === "NOT_FOUND" ||
    queryError?.data?.code === "FORBIDDEN" ||
    queryError?.data?.code === "UNAUTHORIZED";
  const isPinGate = data?.status === "pin_required" || data?.status === "denied";

  return (
    <div className="min-h-screen bg-[#F6F8F7] dark:bg-[#111413] text-[#181C1B] dark:text-[#E6EAE8] px-4 py-6 sm:py-10">
      <div className="max-w-lg mx-auto space-y-5">
        {/* Top Calm Brand Bar */}
        <header className="bg-white dark:bg-[#171B1A] border border-[#E2E6E4] dark:border-[#2C3331] rounded-xl px-4 py-2.5 flex items-center justify-between gap-2">
          <Link href="/" className="flex items-center gap-2 min-h-11">
            <img src={LOGO_MARK_URL} alt="Thanal" className="w-7 h-7 rounded object-contain" />
            <span className="font-semibold text-sm tracking-tight">
              THANAL <span className="text-[#005F55] dark:text-[#7CD6C8]">· തണൽ</span>
            </span>
          </Link>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#003D36] dark:text-[#BCECE4] bg-[#E3F2EF] dark:bg-[#0B4D45] px-2.5 py-1.5 rounded-md">
              <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
              Care Passport
            </span>
            <button
              type="button"
              onClick={() => setLang(l => (l === "ml" ? "en" : "ml"))}
              aria-label={lang === "ml" ? "Switch to English" : "മലയാളത്തിലേക്ക് മാറുക"}
              className="min-h-11 min-w-11 text-xs font-medium px-3 py-1.5 rounded-md bg-[#F6F8F7] dark:bg-[#111413] border border-[#E2E6E4] dark:border-[#2C3331]"
            >
              {lang === "ml" ? "EN" : "മല"}
            </button>
          </div>
        </header>

        {!isOnline && (
          <div
            role="alert"
            aria-live="assertive"
            className="bg-white dark:bg-[#171B1A] border border-amber-300 dark:border-amber-700 rounded-xl p-7 text-center space-y-3"
          >
            <div className="w-14 h-14 rounded-xl bg-amber-50 text-amber-800 flex items-center justify-center mx-auto">
              <WifiOff className="w-7 h-7" aria-hidden="true" />
            </div>
            <h1 className="text-lg font-semibold leading-relaxed">
              {lang === "ml"
                ? "QR പാസ്‌പോർട്ട് പരിശോധിക്കാൻ ഇന്റർനെറ്റ് ആവശ്യമാണ്"
                : "Internet Required to Verify QR Care Passport"}
            </h1>
            <p className="text-sm text-[#4A5350] dark:text-[#9BA5A1] leading-relaxed">
              {lang === "ml"
                ? "സുരക്ഷയ്ക്കായി തത്സമയ QR പാസ്‌പോർട്ടുകൾ സെർവറിൽ നിന്നാണ് പരിശോധിക്കുന്നത്. ദയവായി ഇന്റർനെറ്റ് കണക്റ്റ് ചെയ്ത് വീണ്ടും ശ്രമിക്കുക."
                : "For privacy and live revocation checks, QR Care Passports verify online. Please reconnect and refresh."}
            </p>
          </div>
        )}

        {isOnline && query.isLoading && (
          <div
            role="status"
            aria-live="polite"
            className="bg-white dark:bg-[#171B1A] border border-[#E2E6E4] dark:border-[#2C3331] rounded-xl p-8 text-center"
          >
            <Sparkles
              className={`w-8 h-8 text-[#005F55] dark:text-[#7CD6C8] mx-auto mb-3 ${
                reducedMotion ? "" : "animate-pulse"
              }`}
              aria-hidden="true"
            />
            <p className="text-sm font-medium text-[#4A5350] dark:text-[#9BA5A1] leading-relaxed">
              {lang === "ml"
                ? "സുരക്ഷിത കെയർ പാസ്‌പോർട്ട് തുറക്കുന്നു..."
                : "Opening protected Care Passport..."}
            </p>
          </div>
        )}

        {/* Rate Limit / Lockout */}
        {isOnline && isRateLimited && (
          <div
            role="alert"
            aria-live="assertive"
            className="bg-white dark:bg-[#171B1A] border border-[#E2E6E4] dark:border-[#2C3331] rounded-xl p-8 text-center space-y-4"
          >
            <div className="w-14 h-14 rounded-xl bg-amber-50 text-amber-800 flex items-center justify-center mx-auto">
              <ShieldAlert className="w-7 h-7" aria-hidden="true" />
            </div>
            <h1 className="text-xl font-semibold leading-relaxed">
              {lang === "ml"
                ? "കൂടുതൽ ശ്രമങ്ങൾ നടന്നതിനാൽ താൽക്കാലികമായി നിർത്തി"
                : "Too Many Attempts — Please Wait"}
            </h1>
            <p className="text-sm text-[#4A5350] dark:text-[#9BA5A1] leading-relaxed">
              {lang === "ml"
                ? "സുരക്ഷയ്ക്കായി കുറച്ച് മിനിറ്റിന് ശേഷം വീണ്ടും ശ്രമിക്കുക അല്ലെങ്കിൽ കുടുംബാംഗവുമായി ബന്ധപ്പെടുക."
                : "To protect privacy, verification is temporarily paused. Please wait a few minutes or contact the caregiver."}
            </p>
          </div>
        )}

        {/* Revoked / Expired / Not Found / Generic Error */}
        {isOnline && !isRateLimited && (isUnavailable || (queryError && !data)) && (
          <div
            role="alert"
            aria-live="assertive"
            className="bg-white dark:bg-[#171B1A] border border-[#E2E6E4] dark:border-[#2C3331] rounded-xl p-8 text-center space-y-4"
          >
            <div className="w-14 h-14 rounded-xl bg-rose-50 text-[#BA1A1A] flex items-center justify-center mx-auto">
              <ShieldAlert className="w-7 h-7" aria-hidden="true" />
            </div>
            <h1 className="text-xl font-semibold leading-relaxed">
              {data?.status === "revoked"
                ? lang === "ml"
                  ? "ഈ QR പാസ്‌പോർട്ട് റദ്ദാക്കിയിരിക്കുന്നു"
                  : "Access Revoked by Caregiver"
                : data?.status === "expired"
                  ? lang === "ml"
                    ? "ഈ QR പാസ്‌പോർട്ടിന്റെ കാലാവധി കഴിഞ്ഞു"
                    : "Care Passport Expired"
                  : lang === "ml"
                    ? "കെയർ പാസ്‌പോർട്ട് ലഭ്യമല്ല"
                    : "Care Passport Unavailable"}
            </h1>
            <p className="text-sm text-[#4A5350] dark:text-[#9BA5A1] leading-relaxed">
              {lang === "ml"
                ? "സ്വകാര്യത സംരക്ഷിക്കുന്നതിനായി ഈ കെയർ പാസ്‌പോർട്ട് ഇപ്പോൾ ലഭ്യമല്ല. പുതിയ QR കോഡിനായി കുടുംബാംഗവുമായി ബന്ധപ്പെടുക."
                : "To protect privacy, this QR Care Passport is unavailable, expired, or revoked. Please ask the caregiver for a fresh QR code if needed."}
            </p>
          </div>
        )}

        {/* PIN Protection Gate (never discloses displayName or existence before PIN verification) */}
        {isOnline && !isRateLimited && isPinGate && (
          <div className="bg-white dark:bg-[#171B1A] border border-[#E2E6E4] dark:border-[#2C3331] rounded-xl p-7 space-y-5 text-center">
            <div className="w-14 h-14 rounded-xl bg-[#E3F2EF] dark:bg-[#0B4D45] text-[#005F55] dark:text-[#7CD6C8] flex items-center justify-center mx-auto">
              <Lock className="w-7 h-7" aria-hidden="true" />
            </div>
            <div>
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#005F55] dark:text-[#7CD6C8]">
                Protected Care Passport
              </span>
              <h1 className="text-xl font-semibold mt-1 leading-relaxed">
                {lang === "ml"
                  ? "കെയർ പാസ്‌പോർട്ട് തുറക്കാൻ പിൻ (PIN) നൽകുക"
                  : "Enter Helper PIN to Unlock Care Passport"}
              </h1>
              <p className="text-xs text-[#4A5350] dark:text-[#9BA5A1] mt-1 leading-relaxed">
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
              <label htmlFor="passport-pin-input" className="sr-only">
                {lang === "ml" ? "ഹെൽപ്പർ പിൻ നൽകുക" : "Enter Helper PIN"}
              </label>
              <input
                id="passport-pin-input"
                type="password"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={8}
                value={pinInput}
                onChange={e => setPinInput(e.target.value)}
                placeholder="4–8 digit PIN"
                className="w-full min-h-12 rounded-lg border border-[#C6CECB] dark:border-[#3C4542] bg-[#F6F8F7] dark:bg-[#111413] px-4 text-center text-lg font-semibold tracking-[0.3em]"
                required
              />
              {data?.status === "denied" && (
                <p
                  role="alert"
                  aria-live="assertive"
                  className="text-xs font-semibold text-[#BA1A1A] dark:text-rose-300"
                >
                  {data.message ||
                    (lang === "ml"
                      ? "പാസ്‌പോർട്ട് തുറക്കാൻ കഴിഞ്ഞില്ല. പിൻ പരിശോധിച്ച് വീണ്ടും ശ്രമിക്കുക."
                      : "Unable to unlock Care Passport. Please check the PIN and try again.")}
                </p>
              )}
              <button
                type="submit"
                className="w-full min-h-12 rounded-lg bg-[#005F55] dark:bg-[#7CD6C8] text-white dark:text-[#00332D] font-medium text-sm hover:opacity-90"
              >
                {lang === "ml" ? "പാസ്‌പോർട്ട് തുറക്കാം" : "Unlock Care Passport"}
              </button>
            </form>
          </div>
        )}

        {/* Active Consented Care Passport */}
        {isOnline && data && data.status === "ok" && data.passport && (
          <div className="space-y-4">
            {/* Hero Identity & Speak Card */}
            <div className="bg-white dark:bg-[#171B1A] border border-[#E2E6E4] dark:border-[#2C3331] rounded-xl p-6 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#003D36] dark:text-[#BCECE4] bg-[#E3F2EF] dark:bg-[#0B4D45] px-2.5 py-1 rounded-md">
                    <HeartHandshake className="w-3.5 h-3.5" aria-hidden="true" />
                    {lang === "ml" ? "എന്നെ സഹായിക്കാൻ" : "How to Support Me"}
                  </span>
                  <h1 className="text-2xl font-semibold mt-2 leading-relaxed">
                    {data.passport.displayName}
                  </h1>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    speakText(
                      lang === "ml"
                        ? data.passport!.communicationStyleMl
                        : data.passport!.communicationStyleEn,
                      lang
                    )
                  }
                  className="min-h-11 px-4 rounded-lg bg-[#E3F2EF] dark:bg-[#0B4D45] text-[#003D36] dark:text-[#BCECE4] font-medium text-xs inline-flex items-center gap-1.5 hover:opacity-90 shrink-0"
                >
                  <Volume2 className="w-4 h-4" aria-hidden="true" />
                  <span>{lang === "ml" ? "കേൾക്കാം" : "Speak"}</span>
                </button>
              </div>

              <div className="rounded-lg bg-[#F6F8F7] dark:bg-[#111413] border border-[#E2E6E4] dark:border-[#2C3331] p-4 space-y-1.5">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#4A5350] dark:text-[#9BA5A1]">
                  {lang === "ml" ? "എന്നോട് സംസാരിക്കേണ്ട വിധം" : "How to Communicate With Me"}
                </p>
                <p className="text-base font-semibold leading-relaxed">
                  {data.passport.communicationStyleMl}
                </p>
                <p className="text-sm text-[#4A5350] dark:text-[#9BA5A1] leading-relaxed">
                  {data.passport.communicationStyleEn}
                </p>
              </div>
            </div>

            {/* What Causes Discomfort */}
            <div className="bg-white dark:bg-[#171B1A] border border-[#E2E6E4] dark:border-[#2C3331] rounded-xl p-5 space-y-3">
              <h2 className="text-sm font-semibold text-[#B5472E] dark:text-[#F09A84] flex items-center gap-2">
                <AlertTriangle className="w-4 h-4" aria-hidden="true" />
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
                    className="text-xs font-medium px-3 py-1.5 rounded-md bg-[#F6F8F7] dark:bg-[#111413] border border-[#E2E6E4] dark:border-[#2C3331]"
                  >
                    {t}
                  </span>
                ))}
              </div>
            </div>

            {/* What Helps Them Feel Comfortable */}
            <div className="bg-white dark:bg-[#171B1A] border border-[#E2E6E4] dark:border-[#2C3331] rounded-xl p-5 space-y-3">
              <h2 className="text-sm font-semibold text-[#005F55] dark:text-[#7CD6C8] flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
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
                    className="text-xs font-medium px-3 py-1.5 rounded-md bg-[#E3F2EF] dark:bg-[#0B4D45] text-[#003D36] dark:text-[#BCECE4]"
                  >
                    {c}
                  </span>
                ))}
              </div>
            </div>

            {/* Consented Emergency Contact */}
            {data.passport.includeEmergencyContact && data.passport.emergencyContact && (
              <div className="bg-white dark:bg-[#171B1A] border border-[#E2E6E4] dark:border-[#2C3331] rounded-xl p-5 flex items-center justify-between gap-3">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#4A5350] dark:text-[#9BA5A1]">
                    {lang === "ml" ? "അടിയന്തര കോൺടാക്റ്റ് (സമ്മതത്തോടെ)" : "Emergency Contact (Consented)"}
                  </p>
                  <p className="text-sm font-semibold mt-0.5">
                    {data.passport.emergencyContact}
                  </p>
                </div>
                <a
                  href={`tel:${data.passport.emergencyContact.replace(/[^+\d]/g, "")}`}
                  className="min-h-11 px-4 rounded-lg bg-[#005F55] dark:bg-[#7CD6C8] text-white dark:text-[#00332D] font-medium text-xs inline-flex items-center gap-1.5 shrink-0 hover:opacity-90"
                >
                  <Phone className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{lang === "ml" ? "വിളിക്കുക" : "Call"}</span>
                </a>
              </div>
            )}

            {/* Privacy Footer */}
            <p className="text-xs text-center text-slate-600 dark:text-slate-400 px-3 leading-relaxed">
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
