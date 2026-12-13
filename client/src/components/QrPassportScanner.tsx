import { Language } from "@shared/thanalData";
import { Camera, CheckCircle2, QrCode, X } from "lucide-react";
import QrScanner from "qr-scanner";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { useLocation } from "wouter";

interface QrPassportScannerProps {
  lang: Language;
}

export function QrPassportScanner({ lang }: QrPassportScannerProps) {
  const [scanning, setScanning] = useState(false);
  const [lastScanned, setLastScanned] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const scannerRef = useRef<QrScanner | null>(null);
  const [, setLocation] = useLocation();

  useEffect(() => {
    if (!scanning || !videoRef.current) return;
    setErrorMsg(null);

    const scanner = new QrScanner(
      videoRef.current,
      result => {
        const text = result.data.trim();
        setLastScanned(text);
        scanner.stop();
        setScanning(false);
        toast.success(
          lang === "ml" ? "QR കോഡ് വായിച്ചു!" : "Care Passport QR scanned!"
        );
        try {
          const url = new URL(text);
          if (url.pathname.startsWith("/passport/") || url.pathname.startsWith("/app")) {
            setLocation(url.pathname + url.search);
          }
        } catch {
          if (text.startsWith("/passport/") || text.startsWith("/app")) {
            setLocation(text);
          }
        }
      },
      {
        highlightScanRegion: true,
        highlightCodeOutline: true,
      }
    );

    scannerRef.current = scanner;
    scanner.start().catch(() => {
      setErrorMsg(
        lang === "ml"
          ? "ക്യാമറ അനുമതി ലഭിച്ചില്ല. നിങ്ങളുടെ ഫോണിൽ ക്യാമറ അനുവദിക്കുക."
          : "Camera permission unavailable in this browser. Allow camera access on a phone or tablet to scan laminated QR cards."
      );
      setScanning(false);
    });

    return () => {
      scanner.stop();
      scanner.destroy();
      scannerRef.current = null;
    };
  }, [scanning, lang, setLocation]);

  return (
    <div className="thanal-frosted-card rounded-3xl p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-2xl bg-blue-50 border border-blue-200/70 text-[#2563EB] flex items-center justify-center">
            <QrCode className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-bold text-sm sm:text-base text-black">
              {lang === "ml"
                ? "ലൈവ് QR സ്കാനർ (ക്യാമറ)"
                : "Live Care Passport QR Scanner"}
            </h3>
            <p className="text-xs text-black/75">
              {lang === "ml"
                ? "A4 പോക്കറ്റ് കാർഡിലെ QR സ്കാൻ ചെയ്യാൻ ക്യാമറ തുറക്കാം"
                : "Powered by nimiq/qr-scanner · Scan any laminated ₹5 card or Smart Emergency QR"}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setScanning(s => !s)}
          className={`min-h-11 px-4 rounded-full font-bold text-xs inline-flex items-center gap-1.5 transition-all ${
            scanning
              ? "bg-rose-700 text-white"
              : "bg-[#111111] text-white hover:bg-[#262626]"
          }`}
        >
          {scanning ? <X className="w-4 h-4" /> : <Camera className="w-4 h-4" />}
          <span>
            {scanning
              ? lang === "ml"
                ? "നിർത്തുക"
                : "Stop Camera"
              : lang === "ml"
                ? "ക്യാമറ സ്കാൻ"
                : "Scan QR Now"}
          </span>
        </button>
      </div>

      {scanning && (
        <div className="relative rounded-2xl overflow-hidden bg-slate-900 aspect-video max-h-64 w-full">
          <video
            ref={videoRef}
            className="w-full h-full object-cover"
            playsInline
            muted
          />
          <div className="absolute bottom-2 inset-x-0 text-center">
            <span className="px-3 py-1 rounded-full bg-black/65 text-white text-[11px] font-semibold">
              {lang === "ml"
                ? "QR കോഡ് ക്യാമറയ്ക്ക് മുന്നിൽ പിടിക്കുക..."
                : "Point camera at a Thanal QR Care Passport..."}
            </span>
          </div>
        </div>
      )}

      {errorMsg && (
        <p
          role="alert"
          aria-live="assertive"
          className="text-xs font-medium text-amber-900 bg-amber-50 border border-amber-300 rounded-xl px-3.5 py-2.5"
        >
          {errorMsg}
        </p>
      )}

      {lastScanned && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center gap-2 text-xs font-semibold text-emerald-900 bg-emerald-50 border border-emerald-200 rounded-xl px-3.5 py-2"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span className="truncate">Scanned: {lastScanned}</span>
        </div>
      )}
    </div>
  );
}
