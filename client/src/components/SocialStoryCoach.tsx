import { speakText } from "@/lib/speech";
import { playTapChime } from "@/lib/sensoryFeedback";
import { Language } from "@shared/sahachariData";
import { Story } from "inkjs";
import { BookOpen, Hand, RotateCcw, Sparkles, Volume2 } from "lucide-react";
import { useMemo, useState } from "react";

// Compiled minimal Ink JSON story for Kochi Water Metro sensory transition rehearsal (powered by inkjs)
const KOCHI_STORY_JSON = {
  inkVersion: 21,
  root: [
    [
      "You are at the Kochi Water Metro jetty. The ticket gate makes a loud BEEP. What helps you feel calm right now?",
      "\n",
      "ev",
      "str",
      "^Put on soft headphones & take 1 slow breath",
      "/str",
      "/ev",
      { "*": "0.c-0", flg: 20 },
      "ev",
      "str",
      "^Show my 'Please give me 2 minutes' Malayalam card",
      "/str",
      "/ev",
      { "*": "0.c-1", flg: 20 },
      {
        "c-0": [
          "\n",
          "Great choice! Putting on headphones lowers the echo right away. You breathe in for 4 seconds, and step onto the quiet window seat.",
          "\n",
          "done",
          { "#f": 5 },
        ],
        "c-1": [
          "\n",
          "Wonderful! The Water Metro staff sees your calm card, smiles warmly, and guides you to the quiet priority bench with zero rush.",
          "\n",
          "done",
          { "#f": 5 },
        ],
      },
    ],
    "done",
    { "#f": 1 },
  ],
  listDefs: {},
};

interface SocialStoryCoachProps {
  lang: Language;
}

export function SocialStoryCoach({ lang }: SocialStoryCoachProps) {
  const [runId, setRunId] = useState(0);
  const story = useMemo(() => new Story(KOCHI_STORY_JSON), [runId]);
  const [lines, setLines] = useState<string[]>(() => {
    const out: string[] = [];
    while (story.canContinue) {
      const t = story.Continue();
      if (t?.trim()) out.push(t.trim());
    }
    return out;
  });
  const [choices, setChoices] = useState(() =>
    story.currentChoices.map(c => ({ index: c.index, text: c.text }))
  );

  const resetStory = () => {
    playTapChime();
    const next = new Story(KOCHI_STORY_JSON);
    const out: string[] = [];
    while (next.canContinue) {
      const t = next.Continue();
      if (t?.trim()) out.push(t.trim());
    }
    setRunId(r => r + 1);
    setLines(out);
    setChoices(next.currentChoices.map(c => ({ index: c.index, text: c.text })));
  };

  const handleChoose = (idx: number) => {
    playTapChime();
    story.ChooseChoiceIndex(idx);
    const out: string[] = [...lines];
    while (story.canContinue) {
      const t = story.Continue();
      if (t?.trim()) {
        out.push(t.trim());
        speakText(t.trim(), lang);
      }
    }
    setLines(out);
    setChoices(story.currentChoices.map(c => ({ index: c.index, text: c.text })));
  };

  return (
    <div className="thanal-frosted-card rounded-3xl p-5 space-y-3.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-2xl bg-violet-50 border border-violet-200 text-violet-700 flex items-center justify-center">
            <BookOpen className="w-4 h-4" />
          </div>
          <div>
            <h3 className="font-bold text-sm text-black">
              {lang === "ml"
                ? "ഇന്ററാക്ടീവ് സോഷ്യൽ സ്റ്റോറി (inkjs)"
                : "Interactive Calm Social Story (inkjs)"}
            </h3>
            <p className="text-[11px] text-black/70">
              {lang === "ml"
                ? "യാത്രയ്ക്ക് മുൻപ് ശാന്തമായി പരിശീലിക്കാം · MediaPipe & MindAR Ready"
                : "Practice Kochi Water Metro choices calmly before leaving home"}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={resetStory}
          className="h-8 px-3 rounded-full bg-white border border-slate-200 text-xs font-bold text-black inline-flex items-center gap-1 hover:bg-slate-50"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>{lang === "ml" ? "വീണ്ടും" : "Replay"}</span>
        </button>
      </div>

      <div className="space-y-2">
        {lines.map((line, i) => (
          <div
            key={i}
            className="rounded-2xl bg-white/90 border border-slate-200/80 px-4 py-3 text-xs sm:text-sm font-medium text-black flex items-start justify-between gap-2"
          >
            <span>{line}</span>
            <button
              type="button"
              onClick={() => speakText(line, lang)}
              className="p-1.5 rounded-full bg-blue-50 text-[#2563EB] hover:bg-blue-100 shrink-0"
              aria-label="Speak line"
            >
              <Volume2 className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>

      {choices.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {choices.map(c => (
            <button
              key={c.index}
              type="button"
              onClick={() => handleChoose(c.index)}
              className="p-3 rounded-2xl bg-[#111111] text-white text-xs font-bold text-left hover:bg-[#262626] transition-all flex items-center gap-2"
            >
              <Sparkles className="w-3.5 h-3.5 text-sky-300 shrink-0" />
              <span>{c.text}</span>
            </button>
          ))}
        </div>
      ) : (
        <div className="flex items-center justify-between gap-2 rounded-2xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs font-bold text-emerald-900">
          <span className="inline-flex items-center gap-1.5">
            <Hand className="w-4 h-4 text-emerald-600" />
            {lang === "ml"
              ? "മികച്ച തിരഞ്ഞെടുപ്പ്! നിങ്ങൾ യാത്രയ്ക്ക് തയ്യാറാണ്."
              : "Story complete! You practiced a calm transition choice."}
          </span>
        </div>
      )}
    </div>
  );
}
