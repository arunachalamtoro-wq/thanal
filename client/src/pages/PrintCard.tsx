import { StepIcon } from "@/components/StepIcon";
import { loadLocalPassport, loadLocalRoutines } from "@/lib/speech";
import { trpc } from "@/lib/trpc";
import { PRESET_ROUTINES } from "@shared/sahachariData";
import { ArrowLeft, CloudUpload, ExternalLink, Loader2, Printer, Scissors } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { useState } from "react";
import { toast } from "sonner";
import { Link, useRoute } from "wouter";

export default function PrintCard() {
  const [, params] = useRoute("/print/:slug");
  const slug = params?.slug ?? "kochi-water-metro";

  const { data: serverRoutines } = trpc.routines.list.useQuery(undefined, {
    retry: 1,
  });
  const { data: serverPassport } = trpc.care.getPassport.useQuery(undefined, {
    retry: 1,
  });

  const routines = serverRoutines ?? loadLocalRoutines() ?? PRESET_ROUTINES;
  const routine = routines.find(r => r.slug === slug) ?? null;
  const passport = serverPassport ?? loadLocalPassport();

  const [archivedUrl, setArchivedUrl] = useState<string | null>(null);
  const saveArchiveMutation = trpc.archive.saveCard.useMutation({
    onSuccess: data => {
      setArchivedUrl(data.publicUrl);
      toast.success("Saved shareable A4 card to Cloud Archive!");
    },
    onError: () => {
      toast.error("Could not archive right now — you can still print directly offline.");
    },
  });

  if (!routine) {
    return (
      <div className="min-h-screen bg-[#FAF7F2] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white rounded-3xl border border-[#DDD5C7] p-8 text-center space-y-4 shadow-sm">
          <p className="text-xs font-bold uppercase tracking-widest text-[#E05A3F]">
            404 · Routine Not Found
          </p>
          <h1 className="text-2xl font-bold text-[#143D36]">
            Printable Card Not Found
          </h1>
          <p className="text-sm text-[#4C5F5A]">
            The routine slug <code className="px-1.5 py-0.5 rounded bg-slate-100">{slug}</code> does not exist. Choose a valid routine from Thanal before printing.
          </p>
          <Link
            href="/app"
            className="inline-flex items-center gap-2 min-h-12 px-5 rounded-xl bg-[#1B5E53] text-white font-semibold text-sm hover:bg-[#14473E]"
          >
            <ArrowLeft className="w-4 h-4" />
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

  return (
    <div className="min-h-screen bg-[#FAF7F2] py-6 px-4">
      <div className="no-print max-w-3xl mx-auto mb-6 flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/app"
          className="min-h-12 px-4 rounded-xl bg-white border border-[#DDD5C7] text-[#182623] font-semibold text-sm inline-flex items-center gap-2 hover:bg-[#E6F0EC]"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Companion App</span>
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={saveArchiveMutation.isPending}
            onClick={() =>
              saveArchiveMutation.mutate({
                titleEn: routine.nameEn,
                titleMl: routine.nameMl,
                routineSlug: routine.slug,
                steps: routine.steps,
                displayName: passport.displayName,
                communicationStyleEn: passport.communicationStyleEn,
                communicationStyleMl: passport.communicationStyleMl,
                emergencyContact: passport.emergencyContact,
              })
            }
            className="min-h-12 px-4 rounded-xl bg-[#E6F0EC] border border-[#1B5E53]/30 text-[#143D36] font-semibold text-sm inline-flex items-center gap-2 hover:bg-[#D5E6DF]"
          >
            {saveArchiveMutation.isPending ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <CloudUpload className="w-4 h-4" />
            )}
            <span>Save to Cloud Archive</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="min-h-12 px-5 rounded-xl bg-[#1B5E53] text-white font-semibold text-sm inline-flex items-center gap-2 hover:bg-[#14473E]"
          >
            <Printer className="w-4 h-4" />
            <span>Print A4 / Save PDF</span>
          </button>
        </div>
      </div>

      {archivedUrl && (
        <div className="no-print max-w-3xl mx-auto mb-4 p-4 rounded-2xl bg-[#E6F0EC] border border-[#1B5E53]/30 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm font-medium text-[#143D36]">
            Cloud-archived printable card is ready to share with BUDS teachers or Akshaya centres.
          </p>
          <a
            href={archivedUrl}
            target="_blank"
            rel="noreferrer"
            className="text-sm font-bold text-[#1B5E53] inline-flex items-center gap-1 hover:underline"
          >
            <span>Open Shareable Link</span>
            <ExternalLink className="w-4 h-4" />
          </a>
        </div>
      )}

      {/* A4 Print Sheet */}
      <article className="print-sheet max-w-3xl mx-auto bg-white rounded-3xl border-2 border-[#1B5E53] p-6 sm:p-8 shadow-sm">
        <header className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-[#E6F0EC] pb-5 mb-6">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-[#1B5E53]">
              Thanal · തണൽ — Printable A4 Visual Routine Strip
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#143D36] mt-1">
              {routine.nameMl}
            </h1>
            <p className="text-base text-[#4C5F5A] font-medium mt-0.5">{routine.nameEn}</p>
          </div>
          <div className="flex flex-col items-center p-2.5 rounded-2xl bg-[#FAF7F2] border border-[#DDD5C7]">
            <QRCodeSVG value={appUrl} size={82} fgColor="#143D36" bgColor="#FAF7F2" />
            <span className="text-[10px] font-semibold text-[#4C5F5A] mt-1">
              Scan for Malayalam Voice
            </span>
          </div>
        </header>

        <section className="space-y-3">
          {routine.steps.map((step, idx) => (
            <div
              key={step.id}
              className="flex items-start gap-4 p-4 rounded-2xl bg-[#FAF7F2] border border-[#DDD5C7]"
            >
              <div className="w-11 h-11 rounded-full bg-[#1B5E53] text-white font-bold text-lg flex items-center justify-center shrink-0">
                {idx + 1}
              </div>
              <div className="w-11 h-11 rounded-xl bg-white border border-[#1B5E53]/20 text-[#1B5E53] flex items-center justify-center shrink-0">
                <StepIcon icon={step.icon} className="w-6 h-6" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-base font-bold text-[#143D36]">{step.titleMl}</p>
                <p className="text-sm font-semibold text-[#2E423E] mt-0.5">{step.titleEn}</p>
                <p className="text-xs text-[#8A4329] mt-1">
                  {step.transitionWarningMl} · {step.transitionWarningEn}
                </p>
              </div>
              <div className="w-7 h-7 rounded-md border-2 border-[#1B5E53]/40 shrink-0 mt-1" />
            </div>
          ))}
        </section>

        {/* Cut-and-laminate Wallet Pocket Calm Card */}
        <section className="mt-8 pt-6 border-t-2 border-dashed border-[#C75B39]">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#C75B39] mb-3">
            <Scissors className="w-4 h-4" />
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
              <p className="text-sm font-semibold text-[#143D36]">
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
