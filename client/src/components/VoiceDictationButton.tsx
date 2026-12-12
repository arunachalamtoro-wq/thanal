import { Language } from "@shared/sahachariData";
import { trpc } from "@/lib/trpc";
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
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  const transcribeMutation = trpc.voice.transcribeBase64.useMutation({
    onSuccess: data => {
      if (data.text) {
        onTranscript(data.text);
        toast.success(
          lang === "ml" ? "ശബ്ദം ടെക്സ്റ്റാക്കി മാറ്റി!" : "Voice transcribed!"
        );
      }
    },
    onError: () => {
      toast.error(
        lang === "ml"
          ? "ശബ്ദം തിരിച്ചറിയാൻ കഴിഞ്ഞില്ല. ടൈപ്പ് ചെയ്യുകയോ വീണ്ടും ശ്രമിക്കുകയോ ചെയ്യാം."
          : "Could not transcribe audio. Please try again or type."
      );
    },
  });

  const startBrowserSpeech = () => {
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => any; webkitSpeechRecognition?: new () => any })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => any }).webkitSpeechRecognition;
    if (!SpeechRec) return false;

    try {
      const rec = new SpeechRec();
      rec.lang = lang === "ml" ? "ml-IN" : "en-IN";
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      setRecording(true);
      rec.onresult = (event: any) => {
        const transcript = event?.results?.[0]?.[0]?.transcript;
        if (transcript) {
          onTranscript(transcript);
          toast.success(lang === "ml" ? "ശബ്ദം രേഖപ്പെടുത്തി" : "Voice captured");
        }
        setRecording(false);
      };
      rec.onerror = () => {
        setRecording(false);
      };
      rec.onend = () => {
        setRecording(false);
      };
      rec.start();
      return true;
    } catch {
      setRecording(false);
      return false;
    }
  };

  const handleToggle = async () => {
    if (recording && mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setRecording(false);
      return;
    }

    if (startBrowserSpeech()) {
      return;
    }

    // Fallback to MediaRecorder + Server Whisper STT
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = e => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = async () => {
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
          }
        };
        reader.readAsDataURL(blob);
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch {
      toast.error(
        lang === "ml"
          ? "മൈക്രോഫോൺ അനുമതി ലഭ്യമല്ല."
          : "Microphone permission is unavailable in this browser."
      );
    }
  };

  return (
    <button
      type="button"
      onClick={handleToggle}
      disabled={transcribeMutation.isPending}
      className={`min-h-12 px-4 rounded-xl font-semibold text-sm flex items-center gap-2 border transition-colors ${
        recording
          ? "bg-[#C75B39] text-white border-[#C75B39]"
          : "bg-[#E6F0EC] text-[#143D36] border-[#1B5E53]/25 hover:bg-[#D6E7E0]"
      }`}
    >
      {transcribeMutation.isPending ? (
        <Loader2 className="w-4 h-4 animate-spin" />
      ) : recording ? (
        <Square className="w-4 h-4" />
      ) : (
        <Mic className="w-4 h-4" />
      )}
      <span>
        {transcribeMutation.isPending
          ? lang === "ml"
            ? "മാറ്റുന്നു..."
            : "Transcribing..."
          : recording
            ? lang === "ml"
              ? "നിർത്തുക"
              : "Stop"
            : label || (lang === "ml" ? "ശബ്ദം ഉപയോഗിക്കാം" : "Speak Input")}
      </span>
    </button>
  );
}
