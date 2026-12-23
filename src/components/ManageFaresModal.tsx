import React, { useState } from 'react';
import { IndianRupee, RotateCcw, Save, X } from 'lucide-react';
import { FareRateMap, Language, VehicleType } from '../types';
import {
  calculateFare,
  calculatePaymentSplit,
  DEFAULT_FARE_RATES,
  getEffectiveFareRate,
  VEHICLE_CONFIGS,
} from '../data/seed';
import { getTranslation } from '../data/translations';

interface ManageFaresModalProps {
  language: Language;
  fareRates?: FareRateMap;
  onSave: (rates: FareRateMap) => void;
  onReset: () => void;
  onClose: () => void;
}

type DraftRateStrings = Record<VehicleType, { baseFare: string; perKmRate: string }>;

function buildDraft(rates?: FareRateMap): DraftRateStrings {
  return {
    bike: {
      baseFare: String(getEffectiveFareRate('bike', rates).baseFare),
      perKmRate: String(getEffectiveFareRate('bike', rates).perKmRate),
    },
    'e-rickshaw': {
      baseFare: String(getEffectiveFareRate('e-rickshaw', rates).baseFare),
      perKmRate: String(getEffectiveFareRate('e-rickshaw', rates).perKmRate),
    },
    auto: {
      baseFare: String(getEffectiveFareRate('auto', rates).baseFare),
      perKmRate: String(getEffectiveFareRate('auto', rates).perKmRate),
    },
    cab: {
      baseFare: String(getEffectiveFareRate('cab', rates).baseFare),
      perKmRate: String(getEffectiveFareRate('cab', rates).perKmRate),
    },
  };
}

export function ManageFaresModal({
  language,
  fareRates,
  onSave,
  onReset,
  onClose,
}: ManageFaresModalProps) {
  const t = getTranslation(language);
  const [draft, setDraft] = useState<DraftRateStrings>(() => buildDraft(fareRates));
  const [error, setError] = useState('');

  const handleChange = (
    type: VehicleType,
    field: 'baseFare' | 'perKmRate',
    value: string
  ) => {
    const cleaned = value.replace(/[^0-9.]/g, '');
    setDraft((prev) => ({
      ...prev,
      [type]: {
        ...prev[type],
        [field]: cleaned,
      },
    }));
    if (error) setError('');
  };

  const parseDraftRates = (): FareRateMap | null => {
    const result = {} as FareRateMap;
    for (const v of VEHICLE_CONFIGS) {
      const baseNum = Number(draft[v.type].baseFare);
      const perKmNum = Number(draft[v.type].perKmRate);
      if (
        draft[v.type].baseFare.trim() === '' ||
        draft[v.type].perKmRate.trim() === '' ||
        !Number.isFinite(baseNum) ||
        !Number.isFinite(perKmNum) ||
        baseNum < 0 ||
        perKmNum < 0
      ) {
        return null;
      }
      result[v.type] = {
        baseFare: Math.round(baseNum * 100) / 100,
        perKmRate: Math.round(perKmNum * 100) / 100,
      };
    }
    return result;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseDraftRates();
    if (!parsed) {
      setError(t.fareValidationError);
      return;
    }
    onSave(parsed);
    onClose();
  };

  const handleReset = () => {
    setDraft(buildDraft(DEFAULT_FARE_RATES));
    setError('');
    onReset();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="manage-fares-title"
    >
      <div className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden">
        {/* Header */}
        <div className="bg-[#0B1F3A] text-white px-5 py-4 flex items-start justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h2
              id="manage-fares-title"
              className="text-lg font-extrabold flex items-center gap-2"
            >
              <IndianRupee className="w-5 h-5 text-[#FACC15]" />
              {t.manageFaresTitle}
            </h2>
            <p className="mt-0.5 text-xs text-slate-300">{t.manageFaresSubtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors shrink-0"
            aria-label={t.closeModal}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form body */}
        <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden">
          <div className="p-5 overflow-y-auto space-y-4">
            <div className="grid grid-cols-1 gap-3.5">
              {VEHICLE_CONFIGS.map((v) => {
                const label = language === 'hi' ? v.labelHi : v.labelEn;
                const baseNum = Number(draft[v.type].baseFare);
                const perKmNum = Number(draft[v.type].perKmRate);
                const isValidRow =
                  draft[v.type].baseFare.trim() !== '' &&
                  draft[v.type].perKmRate.trim() !== '' &&
                  Number.isFinite(baseNum) &&
                  Number.isFinite(perKmNum) &&
                  baseNum >= 0 &&
                  perKmNum >= 0;

                const previewRates: FareRateMap | undefined = isValidRow
                  ? {
                      ...DEFAULT_FARE_RATES,
                      [v.type]: { baseFare: baseNum, perKmRate: perKmNum },
                    }
                  : undefined;

                const fare5 = isValidRow ? calculateFare(v.type, 5, previewRates) : 0;
                const fare10 = isValidRow ? calculateFare(v.type, 10, previewRates) : 0;
                const split10 = calculatePaymentSplit(fare10);

                return (
                  <div
                    key={v.type}
                    className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-3 min-w-0">
                        <img
                          src={v.imageUrl}
                          alt={label}
                          referrerPolicy="no-referrer"
                          className="h-10 w-12 object-contain rounded-md bg-white border border-slate-200 p-0.5 shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-extrabold text-[#0B1F3A] truncate">
                            {label}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {v.seats} {v.seats === 1 ? t.seatLabel : t.seatsLabel} ·{' '}
                            {t.fareExample5km}:{' '}
                            <strong className="font-mono text-[#0B1F3A] tabular-nums">
                              ₹{fare5}
                            </strong>
                          </p>
                        </div>
                      </div>

                      {isValidRow && (
                        <div className="text-right text-[11px] tabular-nums">
                          <p className="font-bold text-[#0B1F3A]">
                            {t.fareExample10km}:{' '}
                            <span className="font-mono text-sm">₹{fare10}</span>
                          </p>
                          <p className="text-slate-600">
                            <span className="text-amber-800 font-semibold">
                              20%: ₹{split10.commission}
                            </span>
                            {' · '}
                            <span className="text-[#15803D] font-semibold">
                              80%: ₹{split10.driverPayout}
                            </span>
                          </p>
                        </div>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label
                          htmlFor={`fare-base-${v.type}`}
                          className="block text-xs font-bold text-slate-700 mb-1"
                        >
                          {t.baseFareLabel}
                        </label>
                        <input
                          id={`fare-base-${v.type}`}
                          type="text"
                          inputMode="decimal"
                          value={draft[v.type].baseFare}
                          onChange={(e) => handleChange(v.type, 'baseFare', e.target.value)}
                          className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 font-mono text-base font-bold text-[#0B1F3A] tabular-nums focus:border-[#0B1F3A] focus:outline-none focus:ring-2 focus:ring-[#FACC15]"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor={`fare-perkm-${v.type}`}
                          className="block text-xs font-bold text-slate-700 mb-1"
                        >
                          {t.perKmRateLabel}
                        </label>
                        <input
                          id={`fare-perkm-${v.type}`}
                          type="text"
                          inputMode="decimal"
                          value={draft[v.type].perKmRate}
                          onChange={(e) => handleChange(v.type, 'perKmRate', e.target.value)}
                          className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 font-mono text-base font-bold text-[#0B1F3A] tabular-nums focus:border-[#0B1F3A] focus:outline-none focus:ring-2 focus:ring-[#FACC15]"
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {error && (
              <p className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs font-bold text-red-700">
                {error}
              </p>
            )}
          </div>

          {/* Footer actions */}
          <div className="px-5 py-4 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleReset}
              className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 px-3.5 text-xs font-bold text-slate-700 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {t.resetFaresBtn}
            </button>

            <div className="flex items-center gap-2 ml-auto">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] rounded-xl border border-slate-300 bg-white hover:bg-slate-100 px-4 text-xs font-bold text-slate-700 transition-colors"
              >
                {t.cancel}
              </button>
              <button
                type="submit"
                className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl bg-[#FACC15] hover:bg-[#EAB308] px-5 text-sm font-extrabold text-[#0B1F3A] transition-colors shadow-sm"
              >
                <Save className="w-4 h-4" />
                {t.saveFaresBtn}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
