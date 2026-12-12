import { playRoutineReady, playTapChime } from "@/lib/sensoryFeedback";
import { trpc } from "@/lib/trpc";
import { CarePassportData, Language } from "@shared/sahachariData";
import {
  Ban,
  CheckCircle2,
  Copy,
  ExternalLink,
  Lock,
  QrCode,
  ShieldCheck,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { useState } from "react";
import { toast } from "sonner";

interface SmartQrPassportPanelProps {
  lang: Language;
  passport: CarePassportData;
  topTriggers: string[];
  topCalmers: string[];
}

export function SmartQrPassportPanel({
  lang,
  passport,
  topTriggers,
  topCalmers,
}: SmartQrPassportPanelProps) {
  const [consentChecked, setConsentChecked] = useState(false);
  const [includeEmergency, setIncludeEmergency] = useState(false);
  const [pin, setPin] = useState("");
  const [expiryHours, setExpiryHours] = useState<"24" | "168" | "720">("168");
  const [activeToken, setActiveToken] = useState<string | null>(null);

  const utils = trpc.useUtils();
  const listQuery = trpc.passportShare.list.useQuery(undefined, { retry: 1 });

  const createMutation = trpc.passportShare.create.useMutation({
    onSuccess: created => {
      playRoutineReady();
      setActiveToken(created.token);
      setConsentChecked(false);
      utils.passportShare.list.invalidate();
      toast.success(
        lang === "ml"
          ? "സുരക്ഷിത QR കെയർ പാസ്‌പോർട്ട് തയ്യാറായി!"
          : "Privacy-protected QR Care Passport created!"
      );
    },
    onError: () => {
      toast.error("Please check your internet connection to create a live QR passport.");
    },
  });

  const revokeMutation = trpc.passportShare.revoke.useMutation({
    onSuccess: (_res, vars) => {
      playTapChime();
      if (activeToken === vars.token) setActiveToken(null);
      utils.passportShare.list.invalidate();
      toast.success(
        lang === "ml" ? "QR ആക്സസ് ഉടൻ റദ്ദാക്കി!" : "QR Passport access revoked immediately."
      );
    },
  });

  const activePassports = (listQuery.data ?? []).filter(
    p => !p.revoked && new Date(p.expiresAt).getTime() > Date.now()
  );

  const displayToken = activeToken ?? activePassports[0]?.token ?? null;
  const shareUrl =
    displayToken && typeof window !== "undefined"
      ? `${window.location.origin}/passport/${displayToken}`
      : "";

  return (
    <div className="thanal-glass-strong rounded-[32px] p-6 space-y-5 border-emerald-200/80">
      <div className="flex items-start justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full">
            <ShieldCheck className="w-3.5 h-3.5" />
            Smart Emergency QR Care Passport
          </span>
          <h3 className="text-xl font-bold text-[#0F172A] mt-2">
            {lang === "ml"
              ? "സ്വകാര്യതയുള്ള QR കെയർ പാസ്‌പോർട്ട്"
              : "Privacy-Protected QR for Teachers & Helpers"}
          </h3>
          <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
            {lang === "ml"
              ? "ആപ്പ് ഇൻസ്റ്റാൾ ചെയ്യാതെ തന്നെ അധ്യാപകർക്കും നഴ്സുമാർക്കും സ്കാൻ ചെയ്യാം. എപ്പോൾ വേണമെങ്കിലും റദ്ദാക്കാം."
              : "A teacher, nurse, or helper scans to see communication preferences with zero app install. Consent-gated, PIN-optional, time-limited, and revocable in 1 tap."}
          </p>
        </div>
        <QrCode className="w-7 h-7 text-emerald-600 shrink-0" />
      </div>

      {/* Live Scannable QR Preview */}
      {displayToken && shareUrl && (
        <div className="rounded-2xl bg-white/95 border border-emerald-200 p-4 flex flex-col sm:flex-row items-center gap-4">
          <div className="p-2.5 rounded-2xl bg-white border border-slate-200 shrink-0 shadow-xs">
            <QRCodeSVG value={shareUrl} size={116} bgColor="#FFFFFF" fgColor="#0F172A" />
          </div>
          <div className="flex-1 space-y-2 text-center sm:text-left">
            <div className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{lang === "ml" ? "സജീവ QR പാസ്‌പോർട്ട്" : "Active Scannable QR"}</span>
            </div>
            <p className="text-[11px] font-mono text-slate-500 break-all">{shareUrl}</p>
            <div className="flex flex-wrap justify-center sm:justify-start gap-2 pt-1">
              <a
                href={shareUrl}
                target="_blank"
                rel="noreferrer"
                className="h-8 px-3 rounded-full bg-[#111111] text-white text-xs font-bold inline-flex items-center gap-1"
              >
                <ExternalLink className="w-3 h-3" />
                <span>{lang === "ml" ? "തുറന്നു നോക്കാം" : "Test Scan View"}</span>
              </a>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(shareUrl);
                  toast.success("Passport link copied!");
                }}
                className="h-8 px-3 rounded-full bg-slate-100 text-slate-700 text-xs font-bold inline-flex items-center gap-1 hover:bg-slate-200"
              >
                <Copy className="w-3 h-3" />
                <span>Copy</span>
              </button>
              <button
                type="button"
                onClick={() => revokeMutation.mutate({ token: displayToken })}
                className="h-8 px-3 rounded-full bg-rose-50 text-rose-600 border border-rose-200 text-xs font-bold inline-flex items-center gap-1 hover:bg-rose-100"
              >
                <Ban className="w-3 h-3" />
                <span>{lang === "ml" ? "റദ്ദാക്കുക" : "Revoke Now"}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Privacy & Consent Controls */}
      <div className="space-y-3 pt-1">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-[11px] font-bold text-slate-500 mb-1">
              {lang === "ml" ? "കാലാവധി (Expiry)" : "Auto-Expiry"}
            </label>
            <select
              value={expiryHours}
              onChange={e => setExpiryHours(e.target.value as "24" | "168" | "720")}
              className="w-full h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold"
            >
              <option value="24">24 Hours (Single Trip / Visit)</option>
              <option value="168">7 Days (School Week)</option>
              <option value="720">30 Days (Monthly BUDS Pass)</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-500 mb-1 flex items-center gap-1">
              <Lock className="w-3 h-3 text-[#2563EB]" />
              <span>{lang === "ml" ? "ഹെൽപ്പർ പിൻ (ഐച്ഛികം)" : "Optional 4-Digit Helper PIN"}</span>
            </label>
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={pin}
              onChange={e => setPin(e.target.value.replace(/\D/g, ""))}
              placeholder="e.g. 2026 (blank = open scan)"
              className="w-full h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold"
            />
          </div>
        </div>

        <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer bg-white/80 rounded-xl p-3 border border-slate-200/80">
          <input
            type="checkbox"
            checked={includeEmergency}
            onChange={e => setIncludeEmergency(e.target.checked)}
            className="mt-0.5 rounded"
          />
          <span>
            <strong>Include Emergency Contact</strong> ({passport.emergencyContact}) on the scanned
            card (hidden by default for privacy).
          </span>
        </label>

        <label className="flex items-start gap-2.5 text-xs text-[#0F172A] cursor-pointer bg-emerald-50/70 rounded-xl p-3 border border-emerald-200">
          <input
            type="checkbox"
            checked={consentChecked}
            onChange={e => setConsentChecked(e.target.checked)}
            className="mt-0.5 rounded"
          />
          <span>
            <strong>Explicit Sharing Consent:</strong> I confirm I want to share these limited
            communication preferences via QR code, and I understand I can revoke access anytime.
          </span>
        </label>

        <button
          type="button"
          disabled={!consentChecked || createMutation.isPending}
          onClick={() =>
            createMutation.mutate({
              consentConfirmed: true,
              displayName: passport.displayName,
              communicationStyleEn: passport.communicationStyleEn,
              communicationStyleMl: passport.communicationStyleMl,
              triggers: topTriggers.length > 0 ? topTriggers : ["Sudden loud noise"],
              calmers: topCalmers.length > 0 ? topCalmers : ["2-minute visual warning", "Quiet space"],
              emergencyContact: passport.emergencyContact,
              includeEmergencyContact: includeEmergency,
              accessPin: pin.trim() || undefined,
              expiryHours,
            })
          }
          className="w-full h-11 rounded-full bg-emerald-600 text-white font-bold text-xs sm:text-sm hover:bg-emerald-700 disabled:opacity-45 transition-colors flex items-center justify-center gap-2"
        >
          <QrCode className="w-4 h-4" />
          <span>
            {createMutation.isPending
              ? "Generating Protected QR..."
              : lang === "ml"
              ? "പുതിയ സുരക്ഷിത QR പാസ്‌പോർട്ട് ഉണ്ടാക്കാം"
              : "Generate Protected Emergency QR"}
          </span>
        </button>
      </div>

      {/* Issued Passports Revocation List */}
      {listQuery.data && listQuery.data.length > 0 && (
        <div className="pt-3 border-t border-slate-200/70 space-y-2">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Issued QR Passports ({listQuery.data.length})
          </p>
          <div className="space-y-1.5 max-h-36 overflow-y-auto">
            {listQuery.data.slice(0, 5).map(p => {
              const expired = new Date(p.expiresAt).getTime() <= Date.now();
              const status = p.revoked ? "Revoked" : expired ? "Expired" : "Active";
              return (
                <div
                  key={p.token}
                  className="flex items-center justify-between gap-2 text-xs bg-white/80 rounded-xl px-3 py-2 border border-slate-100"
                >
                  <div className="truncate">
                    <span className="font-bold text-[#0F172A]">{p.displayName}</span>
                    <span className="text-slate-400 ml-1.5">
                      · {p.pinProtected ? "PIN" : "Open"} · {p.scanCount} scans
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        status === "Active"
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-slate-100 text-slate-500"
                      }`}
                    >
                      {status}
                    </span>
                    {status === "Active" && (
                      <button
                        type="button"
                        onClick={() => revokeMutation.mutate({ token: p.token })}
                        className="text-[11px] font-bold text-rose-600 hover:underline"
                      >
                        Revoke
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
