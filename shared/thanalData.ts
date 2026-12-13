export type Language = "ml" | "en";
export type RoutineContext = "home" | "school" | "transit" | "hospital";

export interface RoutineStep {
  id: string;
  titleEn: string;
  titleMl: string;
  icon:
    | "bag"
    | "shoes"
    | "bus"
    | "ship"
    | "ticket"
    | "seat"
    | "headphones"
    | "water"
    | "heart"
    | "hospital"
    | "clock"
    | "book"
    | "sparkles"
    | "home"
    | "check"
    | "hand";
  transitionWarningEn: string;
  transitionWarningMl: string;
}

export interface RoutineItem {
  id?: number;
  slug: string;
  nameEn: string;
  nameMl: string;
  context: RoutineContext;
  steps: RoutineStep[];
  createdBy: string;
  createdAt?: string;
  source?: "ai" | "fallback" | "preset";
  isFallback?: boolean;
  fallbackReason?: string | null;
  disclaimer?: string | null;
}

export interface TriggerLogItem {
  id?: number;
  clientId?: string;
  clientSyncId?: string | null;
  triggerTag: string;
  calmerTag: string;
  effectiveness: 1 | 2 | 3;
  context: RoutineContext;
  loggedBy: string;
  note: string;
  createdAt: string | Date;
}

export interface CarePassportData {
  profileKey: string;
  displayName: string;
  preferredLanguage: Language;
  communicationStyleEn: string;
  communicationStyleMl: string;
  emergencyContact: string;
}

export interface CalmNeedCard {
  id: string;
  icon: "volume" | "water" | "shield" | "clock";
  labelMl: string;
  labelEn: string;
  speakMl: string;
  speakEn: string;
  bystanderNoteEn: string;
  bystanderNoteMl: string;
}

export interface SupportCentre {
  id: string;
  nameEn: string;
  nameMl: string;
  category: "BUDS" | "DEIC" | "NISH" | "PHC" | "TRANSIT";
  district: string;
  address: string;
  services: string;
  lat: number;
  lng: number;
}

export const PRESET_ROUTINES: RoutineItem[] = [
  {
    slug: "kochi-water-metro",
    nameEn: "Kochi Water Metro & Bus Trip",
    nameMl: "കൊച്ചി വാട്ടർ മെട്രോയും ബസ് യാത്രയും",
    context: "transit",
    createdBy: "preset",
    source: "preset",
    steps: [
      {
        id: "wm-1",
        titleEn: "Pack water bottle and ear cover",
        titleMl: "വെള്ളക്കുപ്പിയും ചെവി സംരക്ഷണവും ബാഗിൽ വെക്കാം",
        icon: "bag",
        transitionWarningEn: "In 2 minutes, we will step outside.",
        transitionWarningMl: "2 മിനിറ്റിനുള്ളിൽ നമുക്ക് പുറത്തേക്ക് ഇറങ്ങാം.",
      },
      {
        id: "wm-2",
        titleEn: "Wait calmly at the ticket gate",
        titleMl: "ടിക്കറ്റ് ഗേറ്റിനടുത്ത് ശാന്തമായി കാത്തിരിക്കാം",
        icon: "ticket",
        transitionWarningEn: "There may be beeping sounds at the gate. That is okay.",
        transitionWarningMl: "ഗേറ്റിൽ ബീപ്പ് ശബ്ദം കേൾക്കാം. പേടിക്കേണ്ട.",
      },
      {
        id: "wm-3",
        titleEn: "Board the Water Metro slowly",
        titleMl: "വാട്ടർ മെട്രോയിൽ സാവധാനം കയറാം",
        icon: "ship",
        transitionWarningEn: "Hold the handrail. Look for a quiet window seat.",
        transitionWarningMl: "കൈവരി പിടിക്കാം. ശാന്തമായ ജനൽ സീറ്റിൽ ഇരിക്കാം.",
      },
      {
        id: "wm-4",
        titleEn: "Watch the water or sip water",
        titleMl: "വെള്ളം നോക്കി ഇരിക്കാം അല്ലെങ്കിൽ കുറച്ച് വെള്ളം കുടിക്കാം",
        icon: "water",
        transitionWarningEn: "If it feels too loud, tap Calm Mode anytime.",
        transitionWarningMl: "ശബ്ദം കൂടുതലായാൽ എപ്പോൾ വേണമെങ്കിലും 'ശാന്തമാകൂ' അമർത്താം.",
      },
      {
        id: "wm-5",
        titleEn: "Stand up only after the boat stops",
        titleMl: "ബോട്ട് പൂർണ്ണമായും നിന്ന ശേഷം മാത്രം എഴുന്നേൽക്കാം",
        icon: "check",
        transitionWarningEn: "Great job! Next we walk to our destination.",
        transitionWarningMl: "വളരെ നന്നായി ചെയ്തു! ഇനി നമുക്ക് പുറത്തേക്ക് നടക്കാം.",
      },
    ],
  },
  {
    slug: "buds-morning",
    nameEn: "BUDS School Morning",
    nameMl: "ബഡ്സ് സ്കൂൾ പ്രഭാതം",
    context: "school",
    createdBy: "preset",
    source: "preset",
    steps: [
      {
        id: "bm-1",
        titleEn: "Wash face and drink warm water",
        titleMl: "മുഖം കഴുകി ചെറുചൂടുവെള്ളം കുടിക്കാം",
        icon: "water",
        transitionWarningEn: "Take your time. Next comes breakfast.",
        transitionWarningMl: "സാവധാനം ചെയ്യാം. അടുത്തത് പ്രഭാതഭക്ഷണമാണ്.",
      },
      {
        id: "bm-2",
        titleEn: "Put on comfortable school clothes",
        titleMl: "സുഖപ്രദമായ സ്കൂൾ വസ്ത്രം ധരിക്കാം",
        icon: "sparkles",
        transitionWarningEn: "Soft cotton clothes without tight tags.",
        transitionWarningMl: "അസ്വസ്ഥതയില്ലാത്ത മൃദുവായ വസ്ത്രം ധരിക്കാം.",
      },
      {
        id: "bm-3",
        titleEn: "Put lunch box and Calm Card in bag",
        titleMl: "ചോറ്റുപാത്രവും ശാന്തത കാർഡും ബാഗിൽ വെക്കാം",
        icon: "bag",
        transitionWarningEn: "In 2 minutes, we will wear sandals.",
        transitionWarningMl: "2 മിനിറ്റിനുള്ളിൽ ചെരുപ്പ് ഇടാം.",
      },
      {
        id: "bm-4",
        titleEn: "Wave goodbye and meet the BUDS teacher",
        titleMl: "ടാറ്റാ പറഞ്ഞ് ബഡ്സ് ടീച്ചറെ കാണാം",
        icon: "hand",
        transitionWarningEn: "Your teacher already has today's care note.",
        transitionWarningMl: "ഇന്നത്തെ വിവരങ്ങൾ ടീച്ചർക്ക് ലഭിച്ചിട്ടുണ്ട്.",
      },
    ],
  },
  {
    slug: "phc-hospital",
    nameEn: "PHC Hospital Visit",
    nameMl: "ആശുപത്രി സന്ദർശനം (PHC)",
    context: "hospital",
    createdBy: "preset",
    source: "preset",
    steps: [
      {
        id: "phc-1",
        titleEn: "Bring health card and Pocket Calm Card",
        titleMl: "ഹെൽത്ത് കാർഡും പോക്കറ്റ് കാം കാർഡും കയ്യിൽ എടുക്കാം",
        icon: "hospital",
        transitionWarningEn: "Show the Calm Card at the reception desk.",
        transitionWarningMl: "റിസപ്ഷനിൽ കാം കാർഡ് കാണിക്കാം.",
      },
      {
        id: "phc-2",
        titleEn: "Sit in a quieter corner while waiting",
        titleMl: "കാത്തിരിക്കുമ്പോൾ ശബ്ദം കുറഞ്ഞ മൂലയിൽ ഇരിക്കാം",
        icon: "seat",
        transitionWarningEn: "Waiting takes a few minutes. Drink water if needed.",
        transitionWarningMl: "കുറച്ചു സമയം കാത്തിരിക്കേണ്ടി വരാം. വേണമെങ്കിൽ വെള്ളം കുടിക്കാം.",
      },
      {
        id: "phc-3",
        titleEn: "Meet the doctor one step at a time",
        titleMl: "ഡോക്ടറെ കാണാം — ഒരു സമയം ഒരു കാര്യം മാത്രം",
        icon: "heart",
        transitionWarningEn: "You can ask the doctor to speak slowly.",
        transitionWarningMl: "സാവധാനം സംസാരിക്കാൻ ഡോക്ടറോട് ആവശ്യപ്പെടാം.",
      },
      {
        id: "phc-4",
        titleEn: "Collect medicine and head home",
        titleMl: "മരുന്ന് വാങ്ങി ശാന്തമായി വീട്ടിലേക്ക് മടങ്ങാം",
        icon: "home",
        transitionWarningEn: "You did well! Quiet rest time at home next.",
        transitionWarningMl: "വളരെ നന്നായി ചെയ്തു! വീട്ടിൽ എത്തിയ ഉടൻ വിശ്രമിക്കാം.",
      },
    ],
  },
  {
    slug: "homework-break",
    nameEn: "Homework & Sensory Break",
    nameMl: "പഠനവും സെൻസറി വിശ്രമവും",
    context: "home",
    createdBy: "preset",
    source: "preset",
    steps: [
      {
        id: "hb-1",
        titleEn: "Clear the table to one notebook only",
        titleMl: "മേശപ്പുറത്ത് ഒരു നോട്ട്ബുക്ക് മാത്രം വെക്കാം",
        icon: "book",
        transitionWarningEn: "Less clutter helps the mind stay calm.",
        transitionWarningMl: "കുറച്ച് സാധനങ്ങൾ മാത്രം വെക്കുന്നത് മനസ്സിന് ശാന്തത നൽകും.",
      },
      {
        id: "hb-2",
        titleEn: "Finish just 3 small questions",
        titleMl: "വെറും 3 ചെറിയ ചോദ്യങ്ങൾ മാത്രം ചെയ്യാം",
        icon: "check",
        transitionWarningEn: "No rush. One line at a time.",
        transitionWarningMl: "ധൃതി വേണ്ട. ഓരോ വരിയായി ചെയ്യാം.",
      },
      {
        id: "hb-3",
        titleEn: "Take a 5-minute stretch and water break",
        titleMl: "5 മിനിറ്റ് എഴുന്നേറ്റ് നടന്ന് വെള്ളം കുടിക്കാം",
        icon: "water",
        transitionWarningEn: "Step away from the desk and breathe slowly.",
        transitionWarningMl: "മേശയിൽ നിന്ന് മാറി സാവധാനം ശ്വാസം എടുക്കാം.",
      },
      {
        id: "hb-4",
        titleEn: "Put the book away — all done!",
        titleMl: "പുസ്തകം എടുത്തുവെക്കാം — ഇന്നത്തെ പഠനം കഴിഞ്ഞു!",
        icon: "sparkles",
        transitionWarningEn: "Time for your favourite calm activity.",
        transitionWarningMl: "ഇനി നിങ്ങൾക്ക് ഇഷ്ടമുള്ള ശാന്തമായ കാര്യം ചെയ്യാം.",
      },
    ],
  },
];

export const CALM_NEED_CARDS: CalmNeedCard[] = [
  {
    id: "too-loud",
    icon: "volume",
    labelMl: "ശബ്ദം കൂടുതലാണ്",
    labelEn: "Too loud here",
    speakMl: "ഇവിടെ ശബ്ദം വളരെ കൂടുതലാണ്. ദയവായി കുറച്ച് ശാന്തത നൽകൂ.",
    speakEn: "It is too loud for me right now. Please lower the sound.",
    bystanderNoteEn: "I am experiencing sensory overload from noise. Please speak softly.",
    bystanderNoteMl: "ശബ്ദം കാരണം എനിക്ക് അസ്വസ്ഥതയുണ്ട്. ദയവായി പതുക്കെ സംസാരിക്കൂ.",
  },
  {
    id: "need-water",
    icon: "water",
    labelMl: "വെള്ളം വേണം",
    labelEn: "I need water",
    speakMl: "എനിക്ക് കുറച്ച് കുടിവെള്ളം വേണം.",
    speakEn: "I need a sip of water please.",
    bystanderNoteEn: "A small sip of water helps me reset and calm down.",
    bystanderNoteMl: "കുറച്ച് വെള്ളം കുടിക്കുന്നത് എനിക്ക് ശാന്തമാകാൻ സഹായിക്കും.",
  },
  {
    id: "quiet-space",
    icon: "shield",
    labelMl: "ശാന്തമായ സ്ഥലം വേണം",
    labelEn: "Need quiet corner",
    speakMl: "എനിക്ക് അഞ്ച് മിനിറ്റ് ശാന്തമായ ഒരു സ്ഥലത്ത് ഇരിക്കണം.",
    speakEn: "I need five minutes in a quiet corner with no crowd.",
    bystanderNoteEn: "Please give me space and do not crowd around me.",
    bystanderNoteMl: "ദയവായി ചുറ്റും കൂടരുത്. എനിക്ക് കുറച്ച് ശാന്തമായ സ്ഥലം നൽകൂ.",
  },
  {
    id: "wait-minute",
    icon: "clock",
    labelMl: "ഒരു നിമിഷം കാത്തിരിക്കൂ",
    labelEn: "Give me a minute",
    speakMl: "എനിക്ക് മനസ്സിലാക്കാൻ കുറച്ച് സമയം വേണം. ദയവായി ഒരു നിമിഷം കാത്തിരിക്കൂ.",
    speakEn: "I process speech slowly. Please give me ten seconds and one short step.",
    bystanderNoteEn: "I understand you, I just need extra processing time without repeated questions.",
    bystanderNoteMl: "എനിക്ക് മനസ്സിലാകുന്നുണ്ട്, മറുപടി പറയാൻ അല്പം സമയം കൂടി നൽകൂ.",
  },
];

export const TRIGGER_OPTIONS = [
  { id: "loud-noise", en: "Sudden loud noise", ml: "പെട്ടെന്നുള്ള വലിയ ശബ്ദം" },
  { id: "stopped-activity", en: "Stopped favourite activity", ml: "ഇഷ്ടമുള്ള കാര്യം പെട്ടെന്ന് നിർത്തിയത്" },
  { id: "waiting-crowd", en: "Waiting in crowd / queue", ml: "ആൾക്കൂട്ടത്തിൽ കാത്തിരുന്നത്" },
  { id: "repeated-questions", en: "Repeated verbal questions", ml: "ആവർത്തിച്ചുള്ള ചോദ്യങ്ങൾ" },
  { id: "bus-transit", en: "Bus / vehicle transition", ml: "ബസ് / യാത്രാ മാറ്റം" },
  { id: "bright-lights", en: "Bright glare / sensory heat", ml: "കടുത്ത വെളിച്ചം / ചൂട്" },
];

export const CALMER_OPTIONS = [
  { id: "two-min-warning", en: "2-minute visual warning", ml: "2 മിനിറ്റ് മുൻകൂർ സൂചന" },
  { id: "quiet-corner", en: "5 minutes in quiet corner", ml: "ശാന്തമായ സ്ഥലത്ത് 5 മിനിറ്റ്" },
  { id: "sip-water", en: "Sip of cool water", ml: "കുറച്ച് വെള്ളം കുടിച്ചത്" },
  { id: "slow-breathing", en: "Guided slow breathing", ml: "സാവധാനമുള്ള ശ്വസനം" },
  { id: "visual-card", en: "Showing icon step card", ml: "ചിത്രമുള്ള സ്റ്റെപ്പ് കാർഡ് കാണിച്ചത്" },
  { id: "ear-cover", en: "Ear cover / lowering sound", ml: "ശബ്ദം കുറച്ചത് / ചെവി മൂടിയത്" },
];

export const DEFAULT_PASSPORT: CarePassportData = {
  profileKey: "local",
  displayName: "Aarav (Demo Profile)",
  preferredLanguage: "ml",
  communicationStyleEn:
    "Give 10 seconds to respond. Use one short step at a time with icons instead of repeated verbal questions.",
  communicationStyleMl:
    "മറുപടി പറയാൻ 10 സെക്കൻഡ് സമയം നൽകൂ. ആവർത്തിച്ച് ചോദിക്കുന്നതിന് പകരം ചിത്രം കാണിച്ച് ഒരു കാര്യം മാത്രം പറയൂ.",
  emergencyContact: "Amma (Caregiver) · +91 98470 00000",
};

export const INITIAL_TRIGGER_LOGS: TriggerLogItem[] = [
  {
    triggerTag: "Waiting in crowd / queue",
    calmerTag: "5 minutes in quiet corner",
    effectiveness: 3,
    context: "hospital",
    loggedBy: "Mother",
    note: "At Kakkanad PHC waiting room; showing the Malayalam Calm Card helped the nurse give us a quieter bench.",
    createdAt: new Date(Date.now() - 86400000).toISOString(),
  },
  {
    triggerTag: "Stopped favourite activity",
    calmerTag: "2-minute visual warning",
    effectiveness: 3,
    context: "school",
    loggedBy: "BUDS Trainer",
    note: "Used the Next-Step card before switching from drawing to lunch. Zero meltdown.",
    createdAt: new Date(Date.now() - 43200000).toISOString(),
  },
];

export const KERALA_SUPPORT_CENTRES: SupportCentre[] = [
  {
    id: "rset-kakkanad",
    nameEn: "Rajagiri School of Engineering & Technology (TechX CogniCraft Host)",
    nameMl: "രാജഗിരി എഞ്ചിനീയറിംഗ് കോളേജ് (കാക്കനാട്)",
    category: "TRANSIT",
    district: "Ernakulam",
    address: "Rajagiri Valley, Kakkanad, Kochi 682039",
    services: "TechX CogniCraft 2026 Day 1 Innovation Hub & Inclusive Prototyping",
    lat: 9.9936,
    lng: 76.3581,
  },
  {
    id: "water-metro-vyttila",
    nameEn: "Kochi Water Metro — Vyttila Mobility Hub Terminal",
    nameMl: "കൊച്ചി വാട്ടർ മെട്രോ — വൈറ്റില ടെർമിനൽ",
    category: "TRANSIT",
    district: "Ernakulam",
    address: "Vyttila Mobility Hub, Kochi 682019",
    services: "Accessible barrier-free electric ferry transit & TechX Day 2 buildathon route",
    lat: 9.9682,
    lng: 76.3183,
  },
  {
    id: "deic-ernakulam",
    nameEn: "District Early Intervention Centre (DEIC) — General Hospital Ernakulam",
    nameMl: "ജില്ലാ ഏർലി ഇന്റർവെൻഷൻ സെന്റർ (എറണാകുളം ജനറൽ ആശുപത്രി)",
    category: "DEIC",
    district: "Ernakulam",
    address: "Hospital Road, Ernakulam South, Kochi 682011",
    services: "Free RBSK developmental screening, speech & occupational therapy, autism support",
    lat: 9.9728,
    lng: 76.2804,
  },
  {
    id: "buds-thrikkakara",
    nameEn: "Thrikkakara Kudumbashree BUDS Special School",
    nameMl: "തൃക്കാക്കര കുടുംബശ്രീ ബഡ്സ് സ്പെഷ്യൽ സ്കൂൾ",
    category: "BUDS",
    district: "Ernakulam",
    address: "Thrikkakara Municipality, Kakkanad, Kochi 682021",
    services: "Free LSGI-funded special education, daily meals, caregiver livelihood & therapy",
    lat: 10.0252,
    lng: 76.3418,
  },
  {
    id: "buds-aluva",
    nameEn: "Aluva Block BUDS Rehabilitation Centre (BRC)",
    nameMl: "ആലുവ ബ്ലോക്ക് ബഡ്സ് പുനരധിവാസ കേന്ദ്രം (BRC)",
    category: "BUDS",
    district: "Ernakulam",
    address: "Aluva, Ernakulam 683101",
    services: "Vocational rehabilitation & life-skills training for neurodivergent adults (18+)",
    lat: 10.1076,
    lng: 76.3516,
  },
  {
    id: "phc-kakkanad",
    nameEn: "Family Health Centre (PHC) — Kakkanad / Thrikkakara",
    nameMl: "കുടുംബാരോഗ്യ കേന്ദ്രം (PHC) — കാക്കനാട്",
    category: "PHC",
    district: "Ernakulam",
    address: "Kakkanad, Ernakulam 682030",
    services: "Primary healthcare, ASHA worker coordination, Niramaya health card support",
    lat: 10.0159,
    lng: 76.3419,
  },
  {
    id: "nish-tvm",
    nameEn: "National Institute of Speech & Hearing (NISH)",
    nameMl: "നാഷണൽ ഇൻസ്റ്റിറ്റ്യൂട്ട് ഓഫ് സ്പീച്ച് ആൻഡ് ഹിയറിംഗ് (NISH)",
    category: "NISH",
    district: "Thiruvananthapuram",
    address: "NISH Road, Sreekariyam, Thiruvananthapuram 695017",
    services: "State apex centre for autism, neurodevelopmental sciences & NCAHT assistive tech",
    lat: 8.5562,
    lng: 76.9068,
  },
];
