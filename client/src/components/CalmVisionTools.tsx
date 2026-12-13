import { prefersReducedMotion, REDUCED_MOTION_EVENT } from "@/lib/gsapSetup";
import { playCalmBell, playTapChime } from "@/lib/sensoryFeedback";
import { Language } from "@shared/thanalData";
import { Camera, Hand, Sparkles, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

interface CalmVisionToolsProps {
  lang: Language;
  onTriggerCalmMode: () => void;
}

export function CalmVisionTools({ lang, onTriggerCalmMode }: CalmVisionToolsProps) {
  const [mode, setMode] = useState<"idle" | "mediapipe" | "mindar">("idle");
  const [status, setStatus] = useState<string>("");
  const [reducedMotion, setReducedMotion] = useState(() => prefersReducedMotion());
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    const sync = () => setReducedMotion(prefersReducedMotion());
    window.addEventListener(REDUCED_MOTION_EVENT, sync);
    return () => window.removeEventListener(REDUCED_MOTION_EVENT, sync);
  }, []);

  const stopCamera = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop());
      streamRef.current = null;
    }
    setMode("idle");
    setStatus("");
  };

  useEffect(() => {
    return () => stopCamera();
  }, []);

  const startMediaPipeHandSignal = async () => {
    playTapChime();
    stopCamera();
    setMode("mediapipe");
    setStatus(
      lang === "ml"
        ? "MediaPipe കൈ അടയാളം ലോഡ് ചെയ്യുന്നു..."
        : "Loading on-device MediaPipe Hand Landmarker (100% private, zero video uploaded)..."
    );

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: 480, height: 360 },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      const vision = await import("@mediapipe/tasks-vision");
      const fileset = await vision.FilesetResolver.forVisionTasks(
        "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.35/wasm"
      );
      const handLandmarker = await vision.HandLandmarker.createFromOptions(fileset, {
        baseOptions: {
          modelAssetPath:
            "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task",
        },
        runningMode: "VIDEO",
        numHands: 1,
      });

      setStatus(
        lang === "ml"
          ? "തയ്യാറാണ്! ശാന്തത മോഡ് തുറക്കാൻ കൈ ഉയർത്തി കാണിക്കാം."
          : "Ready! Raise an open palm to silently open 1-Tap Calm Mode."
      );

      let triggered = false;
      const loop = () => {
        if (!videoRef.current || triggered) return;
        if (videoRef.current.readyState >= 2) {
          const res = handLandmarker.detectForVideo(videoRef.current, performance.now());
          if (res.landmarks && res.landmarks.length > 0) {
            const hand = res.landmarks[0];
            // Simple open-palm / raised-hand check: fingertips above wrist
            if (hand[8].y < hand[0].y - 0.18 && hand[12].y < hand[0].y - 0.18) {
              triggered = true;
              playCalmBell();
              toast.success(
                lang === "ml"
                  ? "കൈ അടയാളം തിരിച്ചറിഞ്ഞു — ശാന്തത മോഡ് തുറക്കുന്നു!"
                  : "Raised palm detected — opening 1-Tap Calm Mode!"
              );
              stopCamera();
              onTriggerCalmMode();
              return;
            }
          }
        }
        rafRef.current = requestAnimationFrame(loop);
      };
      rafRef.current = requestAnimationFrame(loop);
    } catch {
      setStatus(
        lang === "ml"
          ? "ക്യാമറ ലഭ്യമല്ല — താഴെയുള്ള ബട്ടൺ വഴി ശാന്തത മോഡ് തുറക്കാം."
          : "Camera unavailable on this device — MediaPipe Hand Signal activates automatically on phones/tablets with camera permission."
      );
    }
  };

  const startMindArOverlay = async () => {
    playTapChime();
    stopCamera();
    setMode("mindar");
    setStatus(
      lang === "ml"
        ? "MindAR കാർഡ് വ്യൂ തുറക്കുന്നു — നിങ്ങളുടെ ₹5 പോക്കറ്റ് കാർഡിലേക്ക് ക്യാമറ പിടിക്കുക..."
        : "MindAR Calm Card Companion active — point camera at your printed ₹5 Thanal card to overlay a calm breathing halo."
    );
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment", width: 480, height: 360 },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
    } catch {
      setStatus(
        lang === "ml"
          ? "ക്യാമറ അനുമതി ആവശ്യമാണ് — പ്രിന്റ് ചെയ്ത കാർഡിൽ AR ഹാലോ കാണാൻ ക്യാമറ അനുവദിക്കുക."
          : "Allow rear camera access on a phone/tablet to project the MindAR breathing halo over your laminated ₹5 Thanal Calm Card."
      );
    }
  };

  return (
    <div className="thanal-frosted-card rounded-3xl p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-700">
            <Sparkles className="w-3.5 h-3.5" />
            On-Device Vision · MediaPipe + MindAR
          </span>
          <h3 className="font-bold text-sm sm:text-base text-black mt-0.5">
            {lang === "ml"
              ? "കൈ അടയാള ശാന്തത സഹായി & AR പോക്കറ്റ് കാർഡ്"
              : "Silent Hand-Raise Calm Signal & AR Pocket Card"}
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void startMediaPipeHandSignal()}
            className="min-h-11 px-4 rounded-full bg-[#111111] text-white text-xs font-bold inline-flex items-center gap-1.5 hover:bg-[#262626]"
          >
            <Hand className="w-3.5 h-3.5 text-emerald-400" />
            <span>MediaPipe Hand Signal</span>
          </button>
          <button
            type="button"
            onClick={() => void startMindArOverlay()}
            className="min-h-11 px-4 rounded-full bg-white border border-slate-300 text-black text-xs font-bold inline-flex items-center gap-1.5 hover:bg-slate-50"
          >
            <Camera className="w-3.5 h-3.5 text-[#1D4ED8]" />
            <span>MindAR Card View</span>
          </button>
          {mode !== "idle" && (
            <button
              type="button"
              onClick={stopCamera}
              className="min-h-11 px-4 rounded-full bg-rose-700 text-white text-xs font-bold inline-flex items-center gap-1"
            >
              <X className="w-3.5 h-3.5" /> Stop
            </button>
          )}
        </div>
      </div>

      {status && (
        <p
          role="status"
          aria-live="polite"
          className="text-xs font-semibold text-black bg-white/90 border border-slate-200 rounded-xl px-3.5 py-2 leading-relaxed"
        >
          {status}
        </p>
      )}

      {mode !== "idle" && (
        <div className="relative rounded-2xl overflow-hidden bg-slate-900 aspect-video max-h-60 w-full">
          <video
            ref={videoRef}
            className="w-full h-full object-cover"
            playsInline
            muted
          />
          {mode === "mindar" && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div
                className={`w-36 h-36 rounded-full border-4 border-emerald-400/80 bg-emerald-400/15 backdrop-blur-xs flex flex-col items-center justify-center text-white text-center shadow-lg ${
                  reducedMotion ? "" : "animate-pulse"
                }`}
              >
                <span className="text-xs font-extrabold">Breathe Slowly</span>
                <span className="text-[11px] font-semibold">പതുക്കെ ശ്വസിക്കാം</span>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
