import { MapView } from "@/components/Map";
import { KERALA_SUPPORT_CENTRES, Language, SupportCentre } from "@shared/sahachariData";
import { ExternalLink, MapPin } from "lucide-react";
import { useRef, useState } from "react";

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
  const mapRef = useRef<google.maps.Map | null>(null);
  const markersRef = useRef<google.maps.marker.AdvancedMarkerElement[]>([]);

  const filtered =
    filter === "ALL"
      ? KERALA_SUPPORT_CENTRES
      : KERALA_SUPPORT_CENTRES.filter(c => c.category === filter);

  const renderMarkers = (map: google.maps.Map, list: SupportCentre[]) => {
    markersRef.current.forEach(m => {
      m.map = null;
    });
    markersRef.current = [];

    if (!window.google?.maps?.marker?.AdvancedMarkerElement) return;
    list.forEach(centre => {
      const marker = new window.google!.maps.marker.AdvancedMarkerElement({
        map,
        position: { lat: centre.lat, lng: centre.lng },
        title: centre.nameEn,
      });
      marker.addListener("click", () => {
        setSelected(centre);
        map.panTo({ lat: centre.lat, lng: centre.lng });
      });
      markersRef.current.push(marker);
    });
  };

  const handleFilterChange = (cat: SupportCentre["category"] | "ALL") => {
    setFilter(cat);
    const nextList =
      cat === "ALL"
        ? KERALA_SUPPORT_CENTRES
        : KERALA_SUPPORT_CENTRES.filter(c => c.category === cat);
    if (nextList[0]) setSelected(nextList[0]);
    if (mapRef.current) {
      renderMarkers(mapRef.current, nextList);
      if (nextList[0]) {
        mapRef.current.panTo({ lat: nextList[0].lat, lng: nextList[0].lng });
      }
    }
  };

  const focusCentre = (centre: SupportCentre) => {
    setSelected(centre);
    if (mapRef.current) {
      mapRef.current.panTo({ lat: centre.lat, lng: centre.lng });
      mapRef.current.setZoom(13);
    }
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
        <div className="lg:col-span-3 rounded-2xl overflow-hidden border border-[#DDD5C7] bg-white shadow-xs">
          <MapView
            className="h-[380px] sm:h-[420px]"
            initialCenter={{ lat: 9.9936, lng: 76.335 }}
            initialZoom={11}
            onMapReady={map => {
              mapRef.current = map;
              renderMarkers(map, filtered);
            }}
          />
        </div>

        <div className="lg:col-span-2 flex flex-col gap-3 max-h-[420px] overflow-y-auto pr-1">
          {filtered.map(centre => {
            const isSelected = selected.id === centre.id;
            const meta = CATEGORY_LABELS[centre.category];
            return (
              <div
                key={centre.id}
                onClick={() => focusCentre(centre)}
                className={`p-4 rounded-2xl border-2 cursor-pointer transition-all ${
                  isSelected
                    ? "bg-[#E6F0EC] border-[#1B5E53]"
                    : "bg-white border-[#DDD5C7] hover:border-[#1B5E53]/50"
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <span className={`text-xs font-semibold px-2.5 py-0.5 rounded-full ${meta.badge}`}>
                    {lang === "ml" ? meta.ml : meta.en}
                  </span>
                  <span className="text-xs text-[#4C5F5A]">{centre.district}</span>
                </div>
                <h4 className="font-bold text-[#143D36] text-sm sm:text-base leading-snug">
                  {lang === "ml" ? centre.nameMl : centre.nameEn}
                </h4>
                <p className="text-xs text-[#4C5F5A] mt-1">{centre.services}</p>
                <div className="flex items-center justify-between mt-3 pt-2 border-t border-[#1B5E53]/10">
                  <span className="text-xs text-[#4C5F5A] flex items-center gap-1 truncate">
                    <MapPin className="w-3.5 h-3.5 shrink-0 text-[#1B5E53]" />
                    {centre.address}
                  </span>
                  <a
                    href={`https://www.google.com/maps/dir/?api=1&destination=${centre.lat},${centre.lng}`}
                    target="_blank"
                    rel="noreferrer"
                    onClick={e => e.stopPropagation()}
                    className="text-xs font-semibold text-[#1B5E53] hover:underline flex items-center gap-1 shrink-0 ml-2"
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
