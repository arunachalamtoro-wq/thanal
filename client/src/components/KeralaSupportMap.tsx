import { KERALA_SUPPORT_CENTRES, Language, SupportCentre } from "@shared/thanalData";
import { ExternalLink, MapPin } from "lucide-react";
import { useState } from "react";

interface KeralaSupportMapProps {
  lang: Language;
}

const CATEGORY_LABELS: Record<SupportCentre["category"], { en: string; ml: string; badge: string }> = {
  BUDS: { en: "Kudumbashree BUDS", ml: "കുടുംബശ്രീ ബഡ്സ്", badge: "bg-[#1B5E53] text-white" },
  DEIC: { en: "DEIC Therapy", ml: "DEIC തെറാപ്പി", badge: "bg-[#C75B39] text-white" },
  NISH: { en: "NISH Apex Centre", ml: "NISH കേന്ദ്രം", badge: "bg-[#2C4E73] text-white" },
  PHC: { en: "PHC / ASHA Health", ml: "ആരോഗ്യ കേന്ദ്രം (PHC)", badge: "bg-[#4A6B4E] text-white" },
  TRANSIT: { en: "Kochi Hackathon & Transit", ml: "കൊച്ചി വാട്ടർ മെട്രോ / RSET", badge: "bg-[#6E4F3A] text-white" },
};

export function KeralaSupportMap({ lang }: KeralaSupportMapProps) {
  const [filter, setFilter] = useState<SupportCentre["category"] | "ALL">("ALL");
  const [selected, setSelected] = useState<SupportCentre>(KERALA_SUPPORT_CENTRES[3]);

  const filtered =
    filter === "ALL"
      ? KERALA_SUPPORT_CENTRES
      : KERALA_SUPPORT_CENTRES.filter(c => c.category === filter);

  const handleFilterChange = (cat: SupportCentre["category"] | "ALL") => {
    setFilter(cat);
    const nextList =
      cat === "ALL"
        ? KERALA_SUPPORT_CENTRES
        : KERALA_SUPPORT_CENTRES.filter(c => c.category === cat);
    if (nextList[0]) setSelected(nextList[0]);
  };

  const focusCentre = (centre: SupportCentre) => {
    setSelected(centre);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {(["ALL", "BUDS", "DEIC", "PHC", "NISH", "TRANSIT"] as const).map(cat => (
          <button
            key={cat}
            type="button"
            onClick={() => handleFilterChange(cat)}
            className={`min-h-11 px-4 rounded-full text-sm font-semibold border transition-colors ${
              filter === cat
                ? "bg-[#1B5E53] text-white border-[#1B5E53]"
                : "bg-white text-[#182623] border-[#DDD5C7] hover:bg-[#E6F0EC]"
            }`}
          >
            {cat === "ALL"
              ? lang === "ml"
                ? "എല്ലാ കേന്ദ്രങ്ങളും"
                : "All Kerala Centres"
              : lang === "ml"
                ? CATEGORY_LABELS[cat].ml
                : CATEGORY_LABELS[cat].en}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
        <div className="lg:col-span-3 rounded-2xl overflow-hidden border border-[#DDD5C7] bg-[#E6F0EC] shadow-xs flex flex-col">
          <div className="px-4 py-2.5 bg-white border-b border-[#DDD5C7] flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-bold text-[#143D36] truncate">
                {lang === "ml" ? selected.nameMl : selected.nameEn}
              </p>
              <p className="text-[11px] text-[#4C5F5A]">{selected.district} · {selected.lat.toFixed(4)}, {selected.lng.toFixed(4)}</p>
            </div>
            <a
              href={`https://www.google.com/maps/dir/?api=1&destination=${selected.lat},${selected.lng}`}
              target="_blank"
              rel="noreferrer"
              className="text-xs font-bold text-[#1B5E53] hover:underline inline-flex items-center gap-1 shrink-0"
            >
              <span>{lang === "ml" ? "ഗൂഗിൾ മാപ്പിൽ തുറക്കാം" : "Open in Google Maps"}</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
          <iframe
            key={selected.id}
            title={selected.nameEn}
            src={`https://www.openstreetmap.org/export/embed.html?bbox=${(selected.lng - 0.045).toFixed(4)}%2C${(selected.lat - 0.035).toFixed(4)}%2C${(selected.lng + 0.045).toFixed(4)}%2C${(selected.lat + 0.035).toFixed(4)}&layer=mapnik&marker=${selected.lat}%2C${selected.lng}`}
            className="w-full h-[350px] sm:h-[380px] border-0 bg-[#E6F0EC]"
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
          />
        </div>

        <div className="lg:col-span-2 flex flex-col gap-3 max-h-[420px] overflow-y-auto pr-1">
          {filtered.map(centre => {
            const isSelected = selected.id === centre.id;
            const meta = CATEGORY_LABELS[centre.category];
            return (
              <div
                key={centre.id}
                className={`p-4 rounded-2xl border-2 transition-all ${
                  isSelected
                    ? "bg-[#E6F0EC] border-[#1B5E53]"
                    : "bg-white border-[#DDD5C7] hover:border-[#1B5E53]/50"
                }`}
              >
                <button
                  type="button"
                  onClick={() => focusCentre(centre)}
                  aria-pressed={isSelected}
                  className="w-full text-left"
                >
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className={`text-xs font-semibold px-2.5 py-0.5 rounded-full ${meta.badge}`}>
                      {lang === "ml" ? meta.ml : meta.en}
                    </span>
                    <span className="text-xs text-[#4C5F5A]">{centre.district}</span>
                  </div>
                  <h4 className="font-bold text-[#143D36] text-sm sm:text-base leading-relaxed">
                    {lang === "ml" ? centre.nameMl : centre.nameEn}
                  </h4>
                  <p className="text-xs text-[#4C5F5A] mt-1">{centre.services}</p>
                </button>
                <div className="flex items-center justify-between mt-3 pt-2 border-t border-[#1B5E53]/10">
                  <span className="text-xs text-[#4C5F5A] flex items-start gap-1.5 min-w-0 flex-1 break-words leading-snug">
                    <MapPin className="w-3.5 h-3.5 shrink-0 text-[#1B5E53] mt-0.5" />
                    <span>{centre.address}</span>
                  </span>
                  <a
                    href={`https://www.google.com/maps/dir/?api=1&destination=${centre.lat},${centre.lng}`}
                    target="_blank"
                    rel="noreferrer"
                    className="min-h-11 px-2 text-xs font-semibold text-[#1B5E53] hover:underline inline-flex items-center gap-1 shrink-0 ml-3"
                  >
                    <span>{lang === "ml" ? "വഴി" : "Directions"}</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
