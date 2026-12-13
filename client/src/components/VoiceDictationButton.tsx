import {
  playRecordStart,
  playRecordStop,
  playRoutineReady,
} from "@/lib/sensoryFeedback";
import { trpc } from "@/lib/trpc";
import { Language } from "@shared/thanalData";
import { Loader2, Mic, Square } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";

interface VoiceDictationButtonProps {
  lang: Language;
  onTranscript: (text: string) => void;
  label?: string;
  offline?: boolean;
}

export function VoiceDictationButton({
  lang,
  onTranscript,
  label,
  offline = false,
}: VoiceDictationButtonProps) {
  const [recording, setRecording] = useState(false);
  const [mode, setMode] = useState<"idle" | "browser" | "whisper">("idle");
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recognitionRef = useRef<any>(null);
  const chunksRef = useRef<Blob[]>([]);

  const transcribeMutation = trpc.voice.transcribeBase64.useMutation({
    onSuccess: data => {
      if (data.text) {
        playRoutineReady();
        onTranscript(data.text.trim());
        toast.success(
          lang === "ml"
            ? `Sarvam AI വഴി ടെക്സ്റ്റാക്കി: "${data.text.trim()}"`
            : `Transcribed via ${data.provider || "Sarvam AI"}!`
        );
      }
      setMode("idle");
    },
    onError: () => {
      toast.error(
        lang === "ml"
          ? "ശബ്ദം തിരിച്ചറിയാൻ കഴിഞ്ഞില്ല. വ്യക്തമായി സംസാരിക്കുകയോ ടൈപ്പ് ചെയ്യുകയോ ചെയ്യാം."
          : "Could not transcribe audio. Try speaking closer or typing."
      );
      setMode("idle");
    },
  });

  const startWhisperRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = e => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach(t => t.stop());
        const rawMime = recorder.mimeType || "audio/webm";
        const cleanMime = rawMime.split(";")[0].trim() || "audio/webm";
        const blob = new Blob(chunksRef.current, { type: cleanMime });
        const reader = new FileReader();
        reader.onloadend = () => {
          const dataUrl = String(reader.result || "");
          const base64 = dataUrl.split(",")[1];
          if (base64) {
            transcribeMutation.mutate({
              audioBase64: base64,
              mimeType: cleanMime,
              language: lang,
            });
          } else {
            setMode("idle");
          }
        };
        reader.readAsDataURL(blob);
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      playRecordStart();
      setRecording(true);
      setMode("whisper");
      toast.info(
        lang === "ml"
          ? "സംസാരിച്ചു തുടങ്ങാം... കഴിഞ്ഞാൽ 'നിർത്തുക' അമർത്തുക."
          : "Listening... tap Stop when finished speaking."
      );
    } catch {
      toast.error(
        lang === "ml"
          ? "മൈക്രോഫോൺ അനുമതി ലഭ്യമല്ല."
          : "Microphone permission is unavailable in this browser."
      );
      setMode("idle");
    }
  };

  const startBrowserSpeech = (): boolean => {
    const SpeechRec =
      (
        window as unknown as {
          SpeechRecognition?: new () => any;
          webkitSpeechRecognition?: new () => any;
        }
      ).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => any })
        .webkitSpeechRecognition;
    if (!SpeechRec) return false;

    try {
      const rec = new SpeechRec();
      rec.lang = lang === "ml" ? "ml-IN" : "en-IN";
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      recognitionRef.current = rec;
      playRecordStart();
      setRecording(true);
      setMode("browser");

      rec.onresult = (event: any) => {
        const transcript = event?.results?.[0]?.[0]?.transcript;
        if (transcript) {
          playRoutineReady();
          onTranscript(transcript.trim());
          toast.success(lang === "ml" ? "ശബ്ദം രേഖപ്പെടുത്തി!" : "Voice captured!");
        }
        setRecording(false);
        setMode("idle");
      };
      rec.onerror = (event: any) => {
        setRecording(false);
        setMode("idle");
        if (event?.error === "language-not-supported" || event?.error === "network") {
          void startWhisperRecording();
        }
      };
      rec.onend = () => {
        setRecording(false);
        setMode("idle");
      };
      rec.start();
      return true;
    } catch {
      setRecording(false);
      setMode("idle");
      return false;
    }
  };

  const handleToggle = async () => {
    if (recording) {
      playRecordStop();
      if (mode === "browser" && recognitionRef.current) {
        recognitionRef.current.stop();
      } else if (mode === "whisper" && mediaRecorderRef.current) {
        mediaRecorderRef.current.stop();
      }
      setRecording(false);
      return;
    }

    const online = !offline && (typeof navigator === "undefined" ? true : navigator.onLine);
    if (!online) {
      // Do not fire server tRPC mutation while offline; try browser speech recognition or notify clearly.
      const startedBrowser = startBrowserSpeech();
      if (!startedBrowser) {
        toast.info(
          lang === "ml"
            ? "ഓഫ്‌ലൈൻ മോഡിൽ Sarvam AI ലഭ്യമല്ല — താഴെ ടൈപ്പ് ചെയ്യാം."
            : "Sarvam AI voice transcription requires internet — you can type your routine below."
        );
      }
      return;
    }

    // Always use Sarvam AI saaras:v3 (Malayalam -> Manglish, English -> English) via MediaRecorder
    await startWhisperRecording();
  };

  return (
    <button
      type="button"
      onClick={handleToggle}
      disabled={transcribeMutation.isPending}
      className={`min-h-12 px-5 rounded-full font-semibold text-sm flex items-center gap-2 border transition-all active:scale-[0.97] ${
        recording
          ? "bg-[#E05A3F] text-white border-[#E05A3F] ring-4 ring-[#E05A3F]/25"
          : "thanal-glass text-[#0F172A] hover:bg-white hover:border-[#2563EB]/40"
      }`}
    >
      {transcribeMutation.isPending ? (
        <Loader2 className="w-4 h-4 animate-spin text-[#2563EB]" />
      ) : recording ? (
        <Square className="w-4 h-4 fill-current" />
      ) : (
        <Mic className="w-4 h-4 text-[#2563EB]" />
      )}
      <span>
        {transcribeMutation.isPending
          ? lang === "ml"
            ? "Sarvam AI ശബ്ദം മാറ്റുന്നു..."
            : "Transcribing via Sarvam AI..."
          : recording
            ? lang === "ml"
              ? "കേൾക്കുന്നു · നിർത്തുക"
              : "Listening · Stop"
            : label || (lang === "ml" ? "Sarvam AI · മലയാളം / English പറയൂ" : "Speak (Sarvam AI)")}
      </span>
    </button>
  );
}
