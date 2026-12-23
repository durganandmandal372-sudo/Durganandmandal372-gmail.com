import { useMemo, useState } from 'react';
import { Check, MapPin, MapPinPlus, Search, X } from 'lucide-react';
import { Language, LocationNode } from '../types';
import {
  DARBHANGA_BLOCKS,
  DARBHANGA_VILLAGES,
  DarbhangaVillage,
  getBlockById,
} from '../data/darbhangaLocations';
import { getTranslation } from '../data/translations';

interface LocationPickerModalProps {
  language: Language;
  mode: 'pickup' | 'drop';
  locations: LocationNode[];
  selectedId: string | null;
  onSelectSaved: (nodeId: string) => void;
  onSelectVillage: (village: DarbhangaVillage) => void;
  onOpenAddCustom: () => void;
  onClose: () => void;
}

export function LocationPickerModal({
  language,
  mode,
  locations,
  selectedId,
  onSelectSaved,
  onSelectVillage,
  onOpenAddCustom,
  onClose,
}: LocationPickerModalProps) {
  const t = getTranslation(language);
  const [query, setQuery] = useState('');
  const [selectedBlockId, setSelectedBlockId] = useState<string>('all');

  const normalizedQuery = query.trim().toLowerCase();

  const filteredSaved = useMemo(() => {
    if (!normalizedQuery) return locations;
    return locations.filter((loc) => {
      const hay = `${loc.nameEn} ${loc.nameHi} ${loc.landmarkEn} ${loc.landmarkHi}`.toLowerCase();
      return hay.includes(normalizedQuery);
    });
  }, [locations, normalizedQuery]);

  const filteredVillages = useMemo(() => {
    const savedIds = new Set(locations.map((l) => l.id));
    return DARBHANGA_VILLAGES.filter((v) => {
      if (savedIds.has(v.id)) return false;
      if (selectedBlockId !== 'all' && v.blockId !== selectedBlockId) return false;
      if (!normalizedQuery) return true;
      const block = getBlockById(v.blockId);
      const hay = `${v.nameEn} ${v.nameHi} ${block.nameEn} ${block.nameHi}`.toLowerCase();
      return hay.includes(normalizedQuery);
    });
  }, [locations, normalizedQuery, selectedBlockId]);

  // Keep DOM snappy when browsing all blocks without a query
  const visibleVillages = normalizedQuery
    ? filteredVillages.slice(0, 120)
    : selectedBlockId === 'all'
    ? filteredVillages.slice(0, 80)
    : filteredVillages;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0B1F3A]/60 backdrop-blur-sm sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={mode === 'pickup' ? t.choosePickupTitle : t.chooseDropTitle}
    >
      <div className="w-full sm:max-w-xl max-h-[90vh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3 shrink-0 bg-[#0B1F3A] text-white">
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-extrabold truncate">
              {mode === 'pickup' ? t.choosePickupTitle : t.chooseDropTitle}
            </h2>
            <p className="text-xs text-slate-300 tabular-nums">
              {DARBHANGA_BLOCKS.length}{' '}
              {language === 'hi' ? 'प्रखंड' : 'Blocks'} · {DARBHANGA_VILLAGES.length}+{' '}
              {language === 'hi' ? 'गाँव / स्टॉप' : 'Villages & Stops'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl text-slate-200 hover:bg-[#122D52] shrink-0"
            aria-label={t.closeModal}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Sticky Search & Block Filter */}
        <div className="p-4 border-b border-slate-200 bg-[#F4F6FA] space-y-3 shrink-0">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.searchVillagePlaceholder}
              className="w-full min-h-[48px] rounded-xl border border-slate-300 bg-white pl-10 pr-10 text-sm font-semibold text-[#0B1F3A] placeholder:text-slate-400 focus:border-[#0B1F3A] focus:outline-none focus:ring-2 focus:ring-[#FACC15]"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 h-8 w-8 inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-[#0B1F3A]"
                aria-label="Clear search"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Block Filter Chips */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setSelectedBlockId('all')}
              className={`min-h-[34px] rounded-lg px-3 text-xs font-bold border whitespace-nowrap shrink-0 transition-colors ${
                selectedBlockId === 'all'
                  ? 'bg-[#0B1F3A] text-white border-[#0B1F3A]'
                  : 'bg-white text-slate-700 border-slate-300 hover:border-[#0B1F3A]'
              }`}
            >
              {t.allBlocksLabel}
            </button>
            {DARBHANGA_BLOCKS.map((block) => {
              const active = selectedBlockId === block.id;
              return (
                <button
                  key={block.id}
                  type="button"
                  onClick={() => setSelectedBlockId(block.id)}
                  className={`min-h-[34px] rounded-lg px-3 text-xs font-semibold border whitespace-nowrap shrink-0 transition-colors ${
                    active
                      ? 'bg-[#FACC15] text-[#0B1F3A] border-[#0B1F3A]'
                      : 'bg-white text-slate-700 border-slate-200 hover:border-[#0B1F3A]'
                  }`}
                >
                  {language === 'hi' ? block.nameHi : block.nameEn}
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrollable Results */}
        <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
          {/* Saved & Primary Hubs */}
          {filteredSaved.length > 0 && selectedBlockId === 'all' && (
            <div className="p-3 sm:p-4 space-y-2">
              <p className="text-[11px] font-extrabold uppercase tracking-wide text-slate-500 px-1">
                {t.savedAndHubsTitle}
              </p>
              <div className="grid grid-cols-1 gap-1.5">
                {filteredSaved.map((loc) => {
                  const isSelected = loc.id === selectedId;
                  return (
                    <button
                      key={loc.id}
                      type="button"
                      onClick={() => {
                        onSelectSaved(loc.id);
                        onClose();
                      }}
                      className={`w-full min-h-[52px] rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-3 text-left border transition-colors ${
                        isSelected
                          ? 'bg-[#FEFCE8] border-[#0B1F3A]'
                          : 'bg-white border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`flex h-8 w-8 items-center justify-center rounded-lg shrink-0 ${
                            loc.isCustom
                              ? 'bg-[#FACC15] text-[#0B1F3A]'
                              : 'bg-[#0B1F3A]/10 text-[#0B1F3A]'
                          }`}
                        >
                          <MapPin className="w-4 h-4" />
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-[#0B1F3A] truncate">
                            {language === 'hi' ? loc.nameHi : loc.nameEn}
                          </p>
                          <p className="text-xs text-slate-500 truncate">
                            {language === 'hi' ? loc.landmarkHi : loc.landmarkEn}
                          </p>
                        </div>
                      </div>
                      {isSelected && <Check className="w-4 h-4 text-[#16A34A] shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Darbhanga District Villages */}
          <div className="p-3 sm:p-4 space-y-2">
            <p className="text-[11px] font-extrabold uppercase tracking-wide text-slate-500 px-1 flex items-center justify-between">
              <span>{t.darbhangaVillagesTitle}</span>
              <span className="font-mono tabular-nums">{filteredVillages.length}</span>
            </p>

            {visibleVillages.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 p-6 text-center space-y-2">
                <p className="text-sm font-semibold text-slate-600">{t.noVillageFound}</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-1.5">
                {visibleVillages.map((village) => {
                  const block = getBlockById(village.blockId);
                  return (
                    <button
                      key={village.id}
                      type="button"
                      onClick={() => {
                        onSelectVillage(village);
                        onClose();
                      }}
                      className="w-full min-h-[50px] rounded-xl px-3.5 py-2 flex items-center justify-between gap-3 text-left border border-slate-200 bg-white hover:bg-[#F8FAFC] hover:border-[#0B1F3A] transition-colors"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#0B1F3A] truncate">
                          {language === 'hi'
                            ? `${village.nameHi} (${village.nameEn})`
                            : `${village.nameEn} · ${village.nameHi}`}
                        </p>
                        <p className="text-xs text-slate-500 truncate">
                          {language === 'hi'
                            ? `${block.nameHi} प्रखंड, दरभंगा`
                            : `${block.nameEn} Block, Darbhanga`}
                        </p>
                      </div>
                      <MapPin className="w-4 h-4 text-slate-400 shrink-0" />
                    </button>
                  );
                })}
                {filteredVillages.length > visibleVillages.length && (
                  <p className="text-center text-xs text-slate-500 py-2">
                    {language === 'hi'
                      ? `${filteredVillages.length - visibleVillages.length} और गाँव — ऊपर नाम या प्रखंड से खोजें`
                      : `${filteredVillages.length - visibleVillages.length} more villages — search or filter by block above`}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Footer CTA to add custom stop / Google Maps search */}
        <div className="p-3.5 border-t border-slate-200 bg-slate-50 shrink-0">
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenAddCustom();
            }}
            className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#FACC15] hover:bg-[#EAB308] text-sm font-extrabold text-[#0B1F3A] transition-colors"
          >
            <MapPinPlus className="w-4 h-4" />
            {t.addCustomVillageCta}
          </button>
        </div>
      </div>
    </div>
  );
}
