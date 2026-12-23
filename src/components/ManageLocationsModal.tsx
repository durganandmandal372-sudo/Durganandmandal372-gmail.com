import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useMapsLibrary } from '@vis.gl/react-google-maps';
import {
  Check,
  Edit3,
  Loader2,
  MapPinPlus,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { Language, LocationNode } from '../types';
import { DEFAULT_MAP_CENTER } from '../data/seed';
import { getTranslation } from '../data/translations';
import { notifyIfGmpQuotaError } from '../utils/gmpQuota';

interface ManageLocationsModalProps {
  language: Language;
  locations: LocationNode[];
  draftPin: { lat: number; lng: number } | null;
  onStartMapPinPick: () => void;
  onClearDraftPin: () => void;
  onSetDraftPin: (pin: { lat: number; lng: number } | null) => void;
  onAddLocation: (payload: {
    name: string;
    landmark: string;
    lat?: number;
    lng?: number;
    placeId?: string;
  }) => void;
  onUpdateLocation: (id: string, name: string, landmark: string) => void;
  onDeleteLocation: (id: string) => void;
  onResetLocations: () => void;
  onClose: () => void;
  onNotify: (msg: string) => void;
}

/**
 * Debounced Google Places (New) Autocomplete hook using AutocompleteSessionToken
 * and static AutocompleteSuggestion.fetchAutocompleteSuggestions().
 */
function usePlaceAutocomplete(inputValue: string, language: Language) {
  const placesLib = useMapsLibrary('places');

  const sessionTokenRef =
    useRef<google.maps.places.AutocompleteSessionToken | null>(null);
  const lastFetchedKeyRef = useRef<string | null>(null);

  const [suggestions, setSuggestions] = useState<
    google.maps.places.AutocompleteSuggestion[]
  >([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);

  const trimmed = inputValue.trim();

  useEffect(() => {
    if (!placesLib) return;
    if (trimmed.length < 2) {
      lastFetchedKeyRef.current = null;
      setSuggestions((prev) => (prev.length > 0 ? [] : prev));
      setError(null);
      setIsLoading(false);
      return;
    }

    const requestKey = `${trimmed}::${language}::${retryCount}`;
    if (lastFetchedKeyRef.current === requestKey) return;

    let cancelled = false;
    let completed = false;

    const timerId = window.setTimeout(() => {
      if (cancelled) return;
      lastFetchedKeyRef.current = requestKey;

      const { AutocompleteSessionToken, AutocompleteSuggestion } = placesLib;
      if (!sessionTokenRef.current) {
        sessionTokenRef.current = new AutocompleteSessionToken();
      }

      setIsLoading(true);
      setError(null);

      AutocompleteSuggestion.fetchAutocompleteSuggestions({
        input: trimmed,
        language,
        region: 'in',
        includedRegionCodes: ['in'],
        locationBias: {
          center: DEFAULT_MAP_CENTER,
          radius: 30000,
        },
        sessionToken: sessionTokenRef.current,
      })
        .then((res) => {
          if (cancelled) return;
          completed = true;
          setSuggestions(res?.suggestions ?? []);
          setIsLoading(false);
        })
        .catch((err: unknown) => {
          if (cancelled) return;
          completed = true;
          notifyIfGmpQuotaError(err);
          setSuggestions([]);
          setIsLoading(false);
          setError(err instanceof Error ? err.message : 'Search failed');
        });
    }, 300);

    return () => {
      cancelled = true;
      window.clearTimeout(timerId);
      if (!completed) {
        if (lastFetchedKeyRef.current === requestKey) {
          lastFetchedKeyRef.current = null;
        }
        setIsLoading(false);
      }
    };
  }, [placesLib, trimmed, language, retryCount]);

  const retry = useCallback(() => {
    lastFetchedKeyRef.current = null;
    setError(null);
    setRetryCount((c) => c + 1);
  }, []);

  const resetSession = useCallback(() => {
    sessionTokenRef.current = null;
    lastFetchedKeyRef.current = null;
    setSuggestions([]);
    setError(null);
    setIsLoading(false);
  }, []);

  return { suggestions, isLoading, error, retry, resetSession, ready: Boolean(placesLib) };
}

interface PlaceSearchFieldProps {
  language: Language;
  onPlacePicked: (payload: {
    name: string;
    landmark: string;
    placeId?: string;
    lat?: number;
    lng?: number;
  }) => void;
  onNotify: (msg: string) => void;
}

function PlaceSearchField({ language, onPlacePicked, onNotify }: PlaceSearchFieldProps) {
  const t = getTranslation(language);
  const [placeQuery, setPlaceQuery] = useState('');
  const [fetchingDetails, setFetchingDetails] = useState(false);
  const { suggestions, isLoading, error, retry, resetSession, ready } =
    usePlaceAutocomplete(placeQuery, language);

  if (!ready) return null;

  const handleSelectSuggestion = async (
    suggestion: google.maps.places.AutocompleteSuggestion
  ) => {
    const prediction = suggestion.placePrediction;
    if (!prediction) return;

    setFetchingDetails(true);
    try {
      const place = prediction.toPlace();
      await place.fetchFields({
        fields: ['displayName', 'formattedAddress', 'location', 'id'],
      });

      const resolvedName =
        place.displayName || prediction.mainText?.text || prediction.text?.text || '';
      const resolvedAddress =
        place.formattedAddress || prediction.secondaryText?.text || '';

      onPlacePicked({
        name: resolvedName,
        landmark: resolvedAddress,
        placeId: place.id ?? prediction.placeId,
        lat: place.location?.lat(),
        lng: place.location?.lng(),
      });
      setPlaceQuery('');
      resetSession();
    } catch (err: unknown) {
      notifyIfGmpQuotaError(err);
      onNotify(t.searchPlaceError);
    } finally {
      setFetchingDetails(false);
    }
  };

  return (
    <div className="space-y-1.5 relative">
      <label
        htmlFor="google-place-search"
        className="block text-xs font-bold text-[#0B1F3A]"
      >
        {t.searchPlaceLabel}
      </label>
      <div className="relative">
        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          id="google-place-search"
          type="text"
          value={placeQuery}
          onChange={(e) => setPlaceQuery(e.target.value)}
          placeholder={t.searchPlacePlaceholder}
          autoComplete="off"
          className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white pl-9 pr-9 text-sm text-[#0B1F3A] placeholder:text-slate-400 focus:border-[#0B1F3A] focus:outline-none focus:ring-2 focus:ring-[#FACC15]"
        />
        {(isLoading || fetchingDetails) && (
          <Loader2 className="w-4 h-4 animate-spin text-[#0B1F3A] absolute right-3 top-1/2 -translate-y-1/2" />
        )}
      </div>

      {error ? (
        <div className="flex items-center justify-between text-xs text-red-600 font-medium pt-0.5">
          <span>{t.searchPlaceError}</span>
          <button
            type="button"
            onClick={retry}
            className="underline font-bold text-[#0B1F3A]"
          >
            {t.retrySearch}
          </button>
        </div>
      ) : (
        <p className="text-[11px] text-slate-500">{t.searchPlaceHint}</p>
      )}

      {suggestions.length > 0 && (
        <ul className="max-h-48 overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-lg divide-y divide-slate-100">
          {suggestions.map((suggestion) => {
            const pred = suggestion.placePrediction;
            if (!pred) return null;
            return (
              <li key={pred.placeId || pred.text.text}>
                <button
                  type="button"
                  onClick={() => void handleSelectSuggestion(suggestion)}
                  className="w-full px-3.5 py-2.5 text-left hover:bg-[#FEFCE8] transition-colors"
                >
                  <p className="text-xs font-bold text-[#0B1F3A] truncate">
                    {pred.mainText?.text || pred.text.text}
                  </p>
                  {pred.secondaryText?.text && (
                    <p className="text-[11px] text-slate-500 truncate">
                      {pred.secondaryText.text}
                    </p>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export function ManageLocationsModal({
  language,
  locations,
  draftPin,
  onStartMapPinPick,
  onClearDraftPin,
  onSetDraftPin,
  onAddLocation,
  onUpdateLocation,
  onDeleteLocation,
  onResetLocations,
  onClose,
  onNotify,
}: ManageLocationsModalProps) {
  const t = getTranslation(language);
  const hasApiKey = Boolean(import.meta.env.VITE_GOOGLE_MAPS_API_KEY);

  const [selectedPlaceId, setSelectedPlaceId] = useState<string | undefined>(undefined);
  const [newName, setNewName] = useState('');
  const [newLandmark, setNewLandmark] = useState('');
  const [formError, setFormError] = useState('');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editLandmark, setEditLandmark] = useState('');

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) {
      setFormError(t.stopNameRequired);
      return;
    }
    onAddLocation({
      name: trimmed,
      landmark: newLandmark.trim(),
      lat: draftPin?.lat,
      lng: draftPin?.lng,
      placeId: selectedPlaceId,
    });
    setNewName('');
    setNewLandmark('');
    setSelectedPlaceId(undefined);
    setFormError('');
    onClearDraftPin();
  };

  const startEdit = (loc: LocationNode) => {
    setEditingId(loc.id);
    setEditName(language === 'hi' ? loc.nameHi : loc.nameEn);
    setEditLandmark(language === 'hi' ? loc.landmarkHi : loc.landmarkEn);
  };

  const commitEdit = (id: string) => {
    const trimmed = editName.trim();
    if (!trimmed) {
      onNotify(t.stopNameRequired);
      return;
    }
    onUpdateLocation(id, trimmed, editLandmark.trim());
    setEditingId(null);
  };

  const handleDelete = (id: string) => {
    if (locations.length <= 2) {
      onNotify(t.minStopsWarning);
      return;
    }
    onDeleteLocation(id);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0B1F3A]/60 backdrop-blur-sm sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={t.manageStopsTitle}
    >
      <div className="w-full sm:max-w-lg max-h-[90vh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-start justify-between gap-3 shrink-0">
          <div>
            <h2 className="text-lg font-extrabold text-[#0B1F3A]">{t.manageStopsTitle}</h2>
            <p className="mt-0.5 text-xs text-slate-600">{t.manageStopsSubtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-[#0B1F3A] shrink-0"
            aria-label={t.closeModal}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {/* Add New Stop Form */}
          <form
            onSubmit={handleAdd}
            className="rounded-2xl bg-[#F4F6FA] border border-slate-200 p-4 space-y-3.5"
          >
            {/* Optional Google Places (New) Search */}
            {hasApiKey && (
              <PlaceSearchField
                language={language}
                onNotify={onNotify}
                onPlacePicked={({ name, landmark, placeId, lat, lng }) => {
                  setNewName(name);
                  setNewLandmark(landmark);
                  setSelectedPlaceId(placeId);
                  if (lat !== undefined && lng !== undefined) {
                    onSetDraftPin({ lat, lng });
                  }
                  setFormError('');
                }}
              />
            )}

            <div>
              <label
                htmlFor="custom-stop-name"
                className="block text-xs font-bold text-[#0B1F3A] mb-1"
              >
                {t.newStopNameLabel}
              </label>
              <input
                id="custom-stop-name"
                type="text"
                value={newName}
                onChange={(e) => {
                  setNewName(e.target.value);
                  if (formError) setFormError('');
                }}
                placeholder={t.newStopNamePlaceholder}
                className="w-full min-h-[46px] rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-semibold text-[#0B1F3A] placeholder:text-slate-400 focus:border-[#0B1F3A] focus:outline-none focus:ring-2 focus:ring-[#FACC15]"
              />
              {formError && <p className="mt-1 text-xs font-semibold text-red-600">{formError}</p>}
            </div>

            <div>
              <label
                htmlFor="custom-stop-landmark"
                className="block text-xs font-bold text-slate-700 mb-1"
              >
                {t.newStopLandmarkLabel}
              </label>
              <input
                id="custom-stop-landmark"
                type="text"
                value={newLandmark}
                onChange={(e) => setNewLandmark(e.target.value)}
                placeholder={t.newStopLandmarkPlaceholder}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-[#0B1F3A] placeholder:text-slate-400 focus:border-[#0B1F3A] focus:outline-none focus:ring-2 focus:ring-[#FACC15]"
              />
            </div>

            {/* Map pin picker button */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={onStartMapPinPick}
                className="min-h-[40px] inline-flex items-center gap-1.5 rounded-lg border border-[#0B1F3A] bg-white hover:bg-slate-50 px-3 text-xs font-bold text-[#0B1F3A] transition-colors"
              >
                <MapPinPlus className="w-4 h-4" />
                {t.placePinOnMap}
              </button>
              <span className="text-[11px] font-medium text-slate-600 tabular-nums">
                {draftPin
                  ? `${t.pinCoordinatesLabel} (${draftPin.lat.toFixed(4)}, ${draftPin.lng.toFixed(4)})`
                  : t.autoPlacePinNote}
              </span>
            </div>

            <button
              type="submit"
              className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#FACC15] hover:bg-[#EAB308] text-sm font-extrabold text-[#0B1F3A] transition-colors"
            >
              <MapPinPlus className="w-4 h-4" />
              {t.addStopBtn}
            </button>
          </form>

          {/* Saved Stops List */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-[#0B1F3A]">
                {t.savedStopsTitle} ({locations.length})
              </h3>
              <button
                type="button"
                onClick={onResetLocations}
                className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-[#0B1F3A]"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                {t.resetStopsBtn}
              </button>
            </div>

            <div className="rounded-xl border border-slate-200 divide-y divide-slate-100 overflow-hidden bg-white">
              {locations.map((loc) => {
                const isEditing = editingId === loc.id;
                const displayName = language === 'hi' ? loc.nameHi : loc.nameEn;
                const displayLandmark = language === 'hi' ? loc.landmarkHi : loc.landmarkEn;

                return (
                  <div key={loc.id} className="p-3.5 flex items-center justify-between gap-3">
                    {isEditing ? (
                      <div className="flex-1 flex flex-col sm:flex-row gap-2">
                        <input
                          type="text"
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          className="flex-1 min-h-[40px] rounded-lg border border-[#0B1F3A] px-2.5 text-sm font-semibold text-[#0B1F3A]"
                        />
                        <input
                          type="text"
                          value={editLandmark}
                          onChange={(e) => setEditLandmark(e.target.value)}
                          placeholder={t.newStopLandmarkLabel}
                          className="flex-1 min-h-[40px] rounded-lg border border-slate-300 px-2.5 text-xs text-slate-700"
                        />
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => commitEdit(loc.id)}
                            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg bg-[#16A34A] text-white"
                            aria-label={t.saveStopBtn}
                          >
                            <Check className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg border border-slate-200 text-slate-600"
                            aria-label={t.cancel}
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-bold text-[#0B1F3A] truncate">{displayName}</p>
                          <p className="text-xs text-slate-500 truncate">
                            {loc.isCustom ? t.customStopTag : t.defaultStopTag}
                            {displayLandmark ? ` · ${displayLandmark}` : ''}
                          </p>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => startEdit(loc)}
                            className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-[#0B1F3A]"
                            aria-label={t.editStop}
                            title={t.editStop}
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(loc.id)}
                            className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-red-50 hover:text-red-600"
                            aria-label={t.deleteStop}
                            title={t.deleteStop}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="w-full min-h-[44px] rounded-xl bg-[#0B1F3A] hover:bg-[#122D52] text-sm font-bold text-white transition-colors"
          >
            {t.closeModal}
          </button>
        </div>
      </div>
    </div>
  );
}
