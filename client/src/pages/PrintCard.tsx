import { StepIcon } from "@/components/StepIcon";
import { loadLocalPassport, loadLocalRoutines } from "@/lib/speech";
import { trpc } from "@/lib/trpc";
import { PRESET_ROUTINES } from "@shared/thanalData";
import { ArrowLeft, CloudUpload, ExternalLink, Loader2, Printer, Scissors } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { useState } from "react";
import { toast } from "sonner";
import { Link, useRoute } from "wouter";

export default function PrintCard() {
  const [, params] = useRoute("/print/:slug");
  const slug = params?.slug ?? "kochi-water-metro";

  const isOnline = typeof navigator !== "undefined" ? navigator.onLine : true;
  const authQuery = trpc.auth.me.useQuery(undefined, {
    enabled: isOnline,
    retry: false,
  });
  const isAuthed = Boolean(authQuery.data);

  const { data: serverRoutines } = trpc.routines.list.useQuery(undefined, {
    enabled: isOnline && isAuthed,
    retry: false,
  });
  const { data: serverPassport } = trpc.care.getPassport.useQuery(undefined, {
    enabled: isOnline && isAuthed,
    retry: false,
  });

  const routines = serverRoutines ?? loadLocalRoutines() ?? PRESET_ROUTINES;
  const routine = routines.find(r => r.slug === slug) ?? null;
  const passport = serverPassport ?? loadLocalPassport();

  const [archivedUrl, setArchivedUrl] = useState<string | null>(null);
  const [includeEmergencyInArchive, setIncludeEmergencyInArchive] = useState(false);
  const saveArchiveMutation = trpc.archive.saveCard.useMutation({
    onSuccess: data => {
      setArchivedUrl(data.signedUrl);
      toast.success("Saved private A4 card to Cloud Archive!");
    },
    onError: err => {
      const msg =
        err?.data?.code === "UNAUTHORIZED"
          ? "Please sign in to save cards to your private Cloud Archive. Direct A4 printing works without sign-in."
          : "Could not archive right now — you can still print directly offline.";
      toast.error(msg);
    },
  });

  if (!routine) {
    return (
      <div className="min-h-screen bg-[#F6F8F7] dark:bg-[#111413] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white dark:bg-[#171B1A] rounded-xl border border-[#E2E6E4] dark:border-[#2C3331] p-8 text-center space-y-4">
          <p className="text-xs font-semibold uppercase tracking-widest text-[#BA1A1A]">
            404 · Routine Not Found
          </p>
          <h1 className="text-2xl font-semibold text-[#181C1B] dark:text-[#E6EAE8]">
            Printable Card Not Found
          </h1>
          <p className="text-sm text-[#4A5350] dark:text-[#9BA5A1]">
            The routine slug <code className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800">{slug}</code> does not exist. Choose a valid routine from Thanal before printing.
          </p>
          <Link
            href="/app"
            className="inline-flex items-center gap-2 min-h-11 px-5 py-2.5 rounded-lg bg-[#005F55] text-white font-medium text-sm hover:opacity-90"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Open Thanal Companion App</span>
          </Link>
        </div>
      </div>
    );
  }

  const isPlaceholderPhone =
    !passport.emergencyContact ||
    passport.emergencyContact.includes("98470 00000") ||
    passport.emergencyContact.includes("00000");
  const safeEmergencyContact = isPlaceholderPhone
    ? "Write real caregiver phone before laminating: ________________________"
    : passport.emergencyContact;

  const appUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/app?routine=${encodeURIComponent(routine.slug)}`
      : `/app?routine=${routine.slug}`;

  const handleSaveArchive = () => {
    if (!isOnline) {
      toast.error("Cloud archive requires internet. Direct A4 printing works offline.");
      return;
    }
    if (!isAuthed) {
      toast.error("Please sign in to save cards to your private Cloud Archive.");
      return;
    }
    saveArchiveMutation.mutate({
      titleEn: routine.nameEn,
      titleMl: routine.nameMl,
      routineSlug: routine.slug,
      steps: routine.steps,
      displayName: passport.displayName,
      communicationStyleEn: passport.communicationStyleEn,
      communicationStyleMl: passport.communicationStyleMl,
      emergencyContact: passport.emergencyContact,
      includeEmergencyContact: includeEmergencyInArchive,
    });
  };

  return (
    <div className="min-h-screen bg-[#F6F8F7] dark:bg-[#111413] py-6 px-4 text-[#181C1B] dark:text-[#E6EAE8]">
      <div className="no-print max-w-3xl mx-auto mb-6 flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/app"
          className="min-h-11 px-4 py-2 rounded-lg bg-white dark:bg-[#171B1A] border border-[#E2E6E4] dark:border-[#2C3331] text-[#181C1B] dark:text-[#E6EAE8] font-medium text-sm inline-flex items-center gap-2 hover:bg-[#EFF2F0] dark:hover:bg-[#1E2321]"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Back to Companion App</span>
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <label className="min-h-11 px-3 py-2 rounded-lg bg-white dark:bg-[#171B1A] border border-[#E2E6E4] dark:border-[#2C3331] text-xs font-medium inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={includeEmergencyInArchive}
              onChange={e => setIncludeEmergencyInArchive(e.target.checked)}
              className="w-4 h-4 accent-[#005F55]"
            />
            <span>Include phone in archive</span>
          </label>
          <button
            type="button"
            disabled={saveArchiveMutation.isPending}
            onClick={handleSaveArchive}
            className="min-h-11 px-4 py-2 rounded-lg bg-[#E3F2EF] dark:bg-[#0B4D45] border border-[#005F55]/25 text-[#003D36] dark:text-[#BCECE4] font-medium text-sm inline-flex items-center gap-2 hover:opacity-90 disabled:opacity-50"
          >
            {saveArchiveMutation.isPending ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <CloudUpload className="w-4 h-4" aria-hidden="true" />
            )}
            <span>Save to Private Cloud Archive</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="min-h-11 px-5 py-2 rounded-lg bg-[#005F55] dark:bg-[#7CD6C8] text-white dark:text-[#00332D] font-medium text-sm inline-flex items-center gap-2 hover:opacity-90"
          >
            <Printer className="w-4 h-4" aria-hidden="true" />
            <span>Print A4 / Save PDF</span>
          </button>
        </div>
      </div>

      {archivedUrl && (
        <div
          role="status"
          aria-live="polite"
          className="no-print max-w-3xl mx-auto mb-4 p-4 rounded-xl bg-[#E3F2EF] dark:bg-[#0B4D45] border border-[#005F55]/25 flex flex-wrap items-center justify-between gap-3"
        >
          <p className="text-sm font-medium text-[#003D36] dark:text-[#BCECE4]">
            Private archived printable card ready (short-lived signed link).
          </p>
          <a
            href={archivedUrl}
            target="_blank"
            rel="noreferrer"
            className="min-h-11 px-3 text-sm font-semibold text-[#005F55] dark:text-[#7CD6C8] inline-flex items-center gap-1 hover:underline"
          >
            <span>Open Signed Card Link</span>
            <ExternalLink className="w-4 h-4" aria-hidden="true" />
          </a>
        </div>
      )}

      {/* A4 Print Sheet */}
      <article className="print-sheet max-w-3xl mx-auto bg-white text-[#181C1B] rounded-xl border-2 border-[#005F55] p-6 sm:p-8">
        <header className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E2E6E4] pb-5 mb-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-[#005F55]">
              Thanal · തണൽ — Printable A4 Visual Routine Strip
            </p>
            <h1 className="text-2xl sm:text-3xl font-semibold text-[#181C1B] mt-1 leading-relaxed">
              {routine.nameMl}
            </h1>
            <p className="text-base text-[#4A5350] font-medium mt-0.5">{routine.nameEn}</p>
          </div>
          <div className="flex flex-col items-center p-2.5 rounded-xl bg-[#F6F8F7] border border-[#E2E6E4]">
            <QRCodeSVG value={appUrl} size={82} fgColor="#005F55" bgColor="#F6F8F7" />
            <span className="text-[10px] font-medium text-[#4A5350] mt-1">
              Scan for Malayalam Voice
            </span>
          </div>
        </header>

        <section className="space-y-3">
          {routine.steps.map((step, idx) => (
            <div
              key={step.id}
              className="flex items-start gap-4 p-4 rounded-xl bg-[#F6F8F7] border border-[#E2E6E4]"
            >
              <div className="w-10 h-10 rounded-full bg-[#005F55] text-white font-semibold text-base flex items-center justify-center shrink-0">
                {idx + 1}
              </div>
              <div className="w-10 h-10 rounded-lg bg-white border border-[#E2E6E4] text-[#005F55] flex items-center justify-center shrink-0">
                <StepIcon icon={step.icon} className="w-5 h-5" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-base font-semibold text-[#181C1B] leading-relaxed">{step.titleMl}</p>
                <p className="text-sm font-medium text-[#4A5350] mt-0.5">{step.titleEn}</p>
                <p className="text-xs text-[#005F55] mt-1 leading-relaxed">
                  {step.transitionWarningMl} · {step.transitionWarningEn}
                </p>
              </div>
              <div className="w-6 h-6 rounded border-2 border-[#005F55]/40 shrink-0 mt-1" />
            </div>
          ))}
        </section>

        {/* Cut-and-laminate Wallet Pocket Calm Card */}
        <section className="mt-8 pt-6 border-t-2 border-dashed border-[#C75B39]">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#B5472E] mb-3">
            <Scissors className="w-4 h-4" aria-hidden="true" />
            <span>Cut &amp; Laminate — Wallet Pocket Calm Card (₹5 Akshaya Print Ready)</span>
          </div>

          <div className="rounded-2xl bg-[#E6F0EC] border-2 border-[#1B5E53] p-5 grid grid-cols-1 sm:grid-cols-4 gap-4 items-center">
            <div className="sm:col-span-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-lg font-bold text-[#143D36]">
                  {passport.displayName} — Care &amp; Calm Card
                </h2>
                <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-[#1B5E53] text-white">
                  RPwD Universal Design
                </span>
              </div>
              <p className="text-sm font-semibold text-[#143D36] leading-relaxed">
                മലയാളം: {passport.communicationStyleMl}
              </p>
              <p className="text-xs text-[#2E423E]">
                English: {passport.communicationStyleEn}
              </p>
              <p className="text-xs font-bold text-[#8A4329] pt-1">
                Care Circle Contact: {safeEmergencyContact}
              </p>
            </div>
            <div className="flex flex-col items-center justify-center bg-white rounded-xl p-3 border border-[#1B5E53]/20">
              <QRCodeSVG value={appUrl} size={74} fgColor="#1B5E53" bgColor="#FFFFFF" />
              <span className="text-[10px] font-semibold text-[#143D36] mt-1 text-center">
                No App Install Needed
              </span>
            </div>
          </div>
        </section>
      </article>
    </div>
  );
}
