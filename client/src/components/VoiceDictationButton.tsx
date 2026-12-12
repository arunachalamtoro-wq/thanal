import { trpc } from "@/lib/trpc";
import { Language } from "@shared/sahachariData";
import { Loader2, Mic, Square } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";

interface VoiceDictationButtonProps {
  lang: Language;
  onTranscript: (text: string) => void;
  label?: string;
}

export function VoiceDictationButton({
  lang,
  onTranscript,
  label,
}: VoiceDictationButtonProps) {
  const [recording, setRecording] = useState(false);
  const [mode, setMode] = useState<"idle" | "browser" | "whisper">("idle");
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recognitionRef = useRef<any>(null);
  const chunksRef = useRef<Blob[]>([]);

  const transcribeMutation = trpc.voice.transcribeBase64.useMutation({
    onSuccess: data => {
      if (data.text) {
        onTranscript(data.text.trim());
        toast.success(
          lang === "ml"
            ? "മലയാളം / English ശബ്ദം ടെക്സ്റ്റാക്കി മാറ്റി!"
            : "Voice transcribed via Whisper AI!"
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
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" });
        const reader = new FileReader();
        reader.onloadend = () => {
          const dataUrl = String(reader.result || "");
          const base64 = dataUrl.split(",")[1];
          if (base64) {
            transcribeMutation.mutate({
              audioBase64: base64,
              mimeType: blob.type || "audio/webm",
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
      setRecording(true);
      setMode("browser");

      rec.onresult = (event: any) => {
        const transcript = event?.results?.[0]?.[0]?.transcript;
        if (transcript) {
          onTranscript(transcript.trim());
          toast.success(
            lang === "ml" ? "ശബ്ദം രേഖപ്പെടുത്തി!" : "Voice captured!"
          );
        }
        setRecording(false);
        setMode("idle");
      };
      rec.onerror = (event: any) => {
        setRecording(false);
        setMode("idle");
        // Fall back to server Whisper if browser speech lacks ml-IN or fails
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
      if (mode === "browser" && recognitionRef.current) {
        recognitionRef.current.stop();
      } else if (mode === "whisper" && mediaRecorderRef.current) {
        mediaRecorderRef.current.stop();
      }
      setRecording(false);
      return;
    }

    if (!startBrowserSpeech()) {
      await startWhisperRecording();
    }
  };

  return (
    <button
      type="button"
      onClick={handleToggle}
      disabled={transcribeMutation.isPending}
      className={`min-h-12 px-4 rounded-xl font-semibold text-sm flex items-center gap-2 border transition-all ${
        recording
          ? "bg-[#C75B39] text-white border-[#C75B39] ring-4 ring-[#C75B39]/25"
          : "bg-[#E6F0EC] text-[#143D36] border-[#1B5E53]/25 hover:bg-[#D6E7E0]"
      }`}
    >
      {transcribeMutation.isPending ? (
        <Loader2 className="w-4 h-4 animate-spin" />
      ) : recording ? (
        <Square className="w-4 h-4 fill-current" />
      ) : (
        <Mic className="w-4 h-4" />
      )}
      <span>
        {transcribeMutation.isPending
          ? lang === "ml"
            ? "ശബ്ദം മാറ്റുന്നു..."
            : "Transcribing..."
          : recording
            ? lang === "ml"
              ? "കേൾക്കുന്നു · നിർത്തുക"
              : "Listening · Stop"
            : label || (lang === "ml" ? "മലയാളം / English പറയൂ" : "Speak Input")}
      </span>
    </button>
  );
}
