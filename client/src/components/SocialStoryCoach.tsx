import { playTapChime } from "@/lib/sensoryFeedback";
import { speakText } from "@/lib/speech";
import { Language } from "@shared/thanalData";
import { Story } from "inkjs";
import { BookOpen, Hand, RotateCcw, Sparkles, Volume2 } from "lucide-react";
import { useMemo, useState } from "react";

// Valid compiled Ink v21 JSON (every text token prefixed with '^', verified with inkjs)
const STORIES = {
  metro: {
    labelEn: "Kochi Water Metro",
    labelMl: "കൊച്ചി വാട്ടർ മെട്രോ",
    json: {
      inkVersion: 21,
      root: [
        [
          "^You are at the Kochi Water Metro jetty. The ticket gate makes a loud BEEP. What helps you feel calm right now?",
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
              "^Great choice! Putting on headphones lowers the echo right away. You breathe in for 4 seconds and step onto the quiet window seat.",
              "\n",
              "done",
              { "#f": 5 },
            ],
            "c-1": [
              "\n",
              "^Wonderful! The Water Metro staff sees your calm card, smiles warmly, and guides you to the quiet priority bench with zero rush.",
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
    },
  },
  sports: {
    labelEn: "School Sports Day",
    labelMl: "സ്കൂൾ സ്പോർട്സ് ഡേ",
    json: {
      inkVersion: 21,
      root: [
        [
          "^Tomorrow is School Sports Day and whistles will be loud. What is your calm plan with your teacher?",
          "\n",
          "ev",
          "str",
          "^Sit in the quiet shaded tree corner with water",
          "/str",
          "/ev",
          { "*": "0.c-0", flg: 20 },
          "ev",
          "str",
          "^Ask for a 2-minute visual cue before cheering starts",
          "/str",
          "/ev",
          { "*": "0.c-1", flg: 20 },
          {
            "c-0": [
              "\n",
              "^Awesome plan! You stay cool under the shade, sip water slowly, and join in only when you feel ready.",
              "\n",
              "done",
              { "#f": 5 },
            ],
            "c-1": [
              "\n",
              "^Smart choice! Your BUDS teacher shows a 2-minute card before the whistle so there are zero sudden surprises.",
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
    },
  },
} as const;

type StoryKey = keyof typeof STORIES;

function readNextLines(story: Story): string[] {
  const out: string[] = [];
  while (story.canContinue) {
    const t = story.Continue();
    if (t?.trim()) out.push(t.trim());
  }
  return out;
}

interface SocialStoryCoachProps {
  lang: Language;
}

export function SocialStoryCoach({ lang }: SocialStoryCoachProps) {
  const [storyKey, setStoryKey] = useState<StoryKey>("metro");
  const [runId, setRunId] = useState(0);

  const story = useMemo(() => new Story(STORIES[storyKey].json), [storyKey, runId]);
  const [lines, setLines] = useState<string[]>(() => readNextLines(story));
  const [choices, setChoices] = useState(() =>
    story.currentChoices.map(c => ({ index: c.index, text: c.text }))
  );

  const startStory = (nextKey: StoryKey) => {
    playTapChime();
    const fresh = new Story(STORIES[nextKey].json);
    const initial = readNextLines(fresh);
    setStoryKey(nextKey);
    setRunId(r => r + 1);
    setLines(initial);
    setChoices(fresh.currentChoices.map(c => ({ index: c.index, text: c.text })));
  };

  const handleChoose = (idx: number) => {
    playTapChime();
    try {
      story.ChooseChoiceIndex(idx);
      const next = readNextLines(story);
      if (next[0]) speakText(next[0], lang);
      setLines(prev => [...prev, ...next]);
      setChoices(story.currentChoices.map(c => ({ index: c.index, text: c.text })));
    } catch {
      startStory(storyKey);
    }
  };

  return (
    <div className="thanal-frosted-card rounded-3xl p-5 space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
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
                ? "യാത്രയ്ക്ക് മുൻപ് ശാന്തമായി പരിശീലിക്കാം"
                : "Practice real Kerala sensory choices calmly before leaving home"}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {(Object.keys(STORIES) as StoryKey[]).map(key => (
            <button
              key={key}
              type="button"
              onClick={() => startStory(key)}
              className={`min-h-11 px-3.5 rounded-full text-xs font-bold transition-all ${
                storyKey === key
                  ? "bg-[#111111] text-white"
                  : "bg-white border border-slate-300 text-black hover:bg-slate-50"
              }`}
            >
              {lang === "ml" ? STORIES[key].labelMl : STORIES[key].labelEn}
            </button>
          ))}
          <button
            type="button"
            onClick={() => startStory(storyKey)}
            aria-label={lang === "ml" ? "കഥ വീണ്ടും തുടങ്ങാം" : "Restart social story"}
            className="min-h-11 min-w-11 px-3 rounded-full bg-white border border-slate-300 text-xs font-bold text-black inline-flex items-center justify-center gap-1 hover:bg-slate-50"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="space-y-2" aria-live="polite">
        {lines.map((line, i) => (
          <div
            key={i}
            className="rounded-2xl bg-white/90 border border-slate-200/80 px-4 py-3 text-xs sm:text-sm font-medium text-black flex items-start justify-between gap-2 leading-relaxed"
          >
            <span>{line}</span>
            <button
              type="button"
              onClick={() => speakText(line, lang)}
              className="min-w-11 min-h-11 rounded-full bg-blue-50 text-[#1D4ED8] hover:bg-blue-100 shrink-0 inline-flex items-center justify-center"
              aria-label="Speak line"
            >
              <Volume2 className="w-4 h-4" />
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
