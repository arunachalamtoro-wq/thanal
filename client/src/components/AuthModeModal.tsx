import { startLogin } from "@/const";
import { playTapChime } from "@/lib/sensoryFeedback";
import { trpc } from "@/lib/trpc";
import { Language } from "@shared/thanalData";
import { CheckCircle2, Cloud, LogOut, ShieldCheck, Smartphone, User, X } from "lucide-react";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";

interface AuthControlProps {
  lang: Language;
}

export function AuthControl({ lang }: AuthControlProps) {
  const [open, setOpen] = useState(false);
  const [localName, setLocalName] = useState(() =>
    typeof window !== "undefined"
      ? localStorage.getItem("thanal_offline_profile") || "Family Caregiver"
      : "Family Caregiver"
  );

  const isOnline = typeof navigator !== "undefined" ? navigator.onLine : true;
  const meQuery = trpc.auth.me.useQuery(undefined, {
    enabled: isOnline,
    retry: false,
  });
  const utils = trpc.useUtils();
  const logoutMutation = trpc.auth.logout.useMutation({
    onSuccess: () => {
      utils.auth.me.setData(undefined, null);
      utils.auth.me.invalidate();
      toast.success(
        lang === "ml"
          ? "ഓഫ്‌ലൈൻ ലോക്കൽ മോഡിലേക്ക് മാറി (ഡാറ്റ സുരക്ഷിതമാണ്)."
          : "Switched to Offline Local Mode (your local routines stay safe)."
      );
    },
  });

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const user = meQuery.data;
  const isCloud = Boolean(user);

  const handleSaveOfflineProfile = () => {
    playTapChime();
    localStorage.setItem("thanal_offline_profile", localName.trim() || "Family Caregiver");
    toast.success(
      lang === "ml" ? "ഓഫ്‌ലൈൻ പ്രൊഫൈൽ സേവ് ചെയ്തു!" : "Offline local profile saved!"
    );
    setOpen(false);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => {
          playTapChime();
          setOpen(true);
        }}
        className="min-h-11 px-3.5 rounded-full thanal-glass text-xs font-semibold text-slate-800 inline-flex items-center gap-1.5 hover:bg-white transition-all"
      >
        {isCloud ? (
          <>
            <Cloud className="w-3.5 h-3.5 text-emerald-600" />
            <span className="max-w-[90px] truncate">{user?.name || "Cloud"}</span>
          </>
        ) : (
          <>
            <User className="w-3.5 h-3.5 text-[#2563EB]" />
            <span className="hidden sm:inline">
              {lang === "ml" ? "ഓഫ്‌ലൈൻ / ക്ലൗഡ്" : "Offline / Cloud"}
            </span>
          </>
        )}
      </button>

      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="auth-modal-title"
            className="fixed inset-0 z-[999] bg-slate-900/40 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto"
            onClick={() => setOpen(false)}
          >
            <div
              className="thanal-glass-strong w-full max-w-md max-h-[90vh] overflow-y-auto rounded-[32px] p-6 sm:p-7 space-y-5 text-left my-auto"
              onClick={e => e.stopPropagation()}
            >
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#2563EB]">
                  Hybrid Auth · Cloud + Offline
                </span>
                <h3 id="auth-modal-title" className="text-xl font-bold text-[#0F172A] mt-0.5">
                  {lang === "ml" ? "അക്കൗണ്ട് & ഓഫ്‌ലൈൻ സിങ്ക്" : "Cloud Sync & Offline Mode"}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="min-w-11 min-h-11 rounded-full bg-slate-100 flex items-center justify-center text-slate-700 hover:bg-slate-200"
                aria-label="Close account modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Cloud Sync Card */}
            <div className="rounded-2xl bg-blue-50/70 border border-blue-200/70 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 font-bold text-sm text-[#0F172A]">
                  <Cloud className="w-4 h-4 text-[#2563EB]" />
                  <span>{lang === "ml" ? "ക്ലൗഡ് സിങ്ക് അക്കൗണ്ട്" : "Cloud Sync Account"}</span>
                </div>
                {isCloud && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">
                    <CheckCircle2 className="w-3 h-3" /> Active
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                {lang === "ml"
                  ? "അമ്മ, അച്ഛൻ, BUDS ടീച്ചർ എന്നിവരുടെ ഫോണുകളിൽ റൂട്ടീനുകളും A4 കാർഡുകളും സിങ്ക് ചെയ്യാൻ സൈൻ ഇൻ ചെയ്യാം."
                  : "Sign in to sync routines, Care Passports, and S3 A4 archives across family phones and BUDS school tablets."}
              </p>
              {isCloud ? (
                <div className="flex items-center justify-between pt-1">
                  <div className="text-xs font-semibold text-[#0F172A]">
                    {user?.name || user?.email || "Signed-in Caregiver"}
                  </div>
                  <button
                    type="button"
                    onClick={() => logoutMutation.mutate()}
                    className="h-9 px-3.5 rounded-full bg-white border border-slate-200 text-xs font-bold text-rose-600 inline-flex items-center gap-1.5 hover:bg-rose-50"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Sign Out</span>
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    playTapChime();
                    try {
                      startLogin();
                    } catch {
                      toast.info(
                        lang === "ml"
                          ? "ഓഫ്‌ലൈൻ മോഡ് സജീവമാണ് — ക്ലൗഡ് ലോഗിൻ പബ്ലിഷ് ചെയ്തതിനു ശേഷം പ്രവർത്തിക്കും."
                          : "Offline Mode active — Cloud OAuth activates once published."
                      );
                    }
                  }}
                  className="w-full h-11 rounded-full bg-[#111111] text-white font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-2 hover:bg-[#262626] transition-colors"
                >
                  <ShieldCheck className="w-4 h-4 text-sky-300" />
                  <span>
                    {lang === "ml" ? "ക്ലൗഡ് അക്കൗണ്ട് വഴി സൈൻ ഇൻ" : "Sign In for Cloud Sync"}
                  </span>
                </button>
              )}
            </div>

            {/* Offline Zero-Login Card */}
            <div className="rounded-2xl bg-white/90 border border-slate-200/80 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 font-bold text-sm text-[#0F172A]">
                  <Smartphone className="w-4 h-4 text-emerald-600" />
                  <span>{lang === "ml" ? "ഓഫ്‌ലൈൻ ലോക്കൽ മോഡ്" : "Offline Local Mode (No Login)"}</span>
                </div>
                {!isCloud && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                    Active
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-700 leading-relaxed">
                {lang === "ml"
                  ? "ലോഗിൻ ഇല്ലാതെ തന്നെ preset റൂട്ടീനുകളും ശാന്തത മോഡും പ്രാദേശിക കുറിപ്പുകളും പ്രവർത്തിക്കും."
                  : "Preset routines, Calm Mode, local logs, and A4 printing work without login."}
              </p>
              <div className="flex gap-2">
                <label htmlFor="offline-profile-name" className="sr-only">
                  Caregiver or family profile name
                </label>
                <input
                  id="offline-profile-name"
                  type="text"
                  value={localName}
                  onChange={e => setLocalName(e.target.value)}
                  placeholder="Caregiver / Family Name"
                  className="flex-1 min-h-11 rounded-full border border-slate-300 bg-slate-50 px-3.5 text-xs font-medium text-[#0F172A] focus:border-[#2563EB]"
                />
                <button
                  type="button"
                  onClick={handleSaveOfflineProfile}
                  className="min-h-11 px-4 rounded-full bg-emerald-700 text-white font-bold text-xs hover:bg-emerald-800"
                >
                  {lang === "ml" ? "സേവ്" : "Use Offline"}
                </button>
              </div>
            </div>
          </div>
          </div>,
          document.body
        )}
    </>
  );
}
