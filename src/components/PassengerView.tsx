import { useState } from 'react';
import {
  ArrowLeftRight,
  Banknote,
  BellRing,
  CheckCircle2,
  Clock,
  Crosshair,
  IndianRupee,
  MapPinPlus,
  Phone,
  RotateCcw,
  Search,
  Smartphone,
  Star,
  UserCheck,
  X,
} from 'lucide-react';
import {
  BankAccount,
  Driver,
  FareRateMap,
  Language,
  LocationNode,
  PaymentMode,
  Ride,
  User,
  VehicleType,
} from '../types';
import {
  calculateDistanceKm,
  calculateFare,
  calculatePaymentSplit,
  getDriverAvailability,
  getEffectiveFareRate,
  maskAccountNumber,
  VEHICLE_CONFIGS,
} from '../data/seed';
import { getTranslation } from '../data/translations';
import { LocalMap, RouteMetrics } from './LocalMap';
import { ManageLocationsModal } from './ManageLocationsModal';
import { LocationPickerModal } from './LocationPickerModal';
import { ManageFaresModal } from './ManageFaresModal';
import { DarbhangaVillage } from '../data/darbhangaLocations';

interface PassengerViewProps {
  language: Language;
  activeTab: 'book' | 'history';
  currentUser: User;
  locations: LocationNode[];
  drivers: Driver[];
  rides: Ride[];
  activeRide: Ride | null;
  ownerBankAccount?: BankAccount;
  fareRates?: FareRateMap;
  onSaveFareRates: (rates: FareRateMap) => void;
  onResetFareRates: () => void;
  onAddLocation: (payload: {
    name: string;
    landmark: string;
    lat?: number;
    lng?: number;
    placeId?: string;
  }) => string;
  onEnsureVillageLocation: (village: DarbhangaVillage) => string;
  onUpdateLocation: (id: string, name: string, landmark: string) => void;
  onDeleteLocation: (id: string) => void;
  onResetLocations: () => void;
  onBookRide: (payload: {
    pickupId: string;
    dropId: string;
    vehicleType: VehicleType;
    paymentMode: PaymentMode;
    distanceKm: number;
    fareAmount: number;
  }) => void;
  onSimulateDriverAccept: (rideId: string) => void;
  onCancelRide: (rideId: string) => void;
  onCompleteRide: (rideId: string, rating?: number) => void;
  onRateRide: (rideId: string, rating: number) => void;
  onSwitchToDriver: () => void;
  onGoToBookTab: () => void;
  onNotify: (msg: string) => void;
}

export function PassengerView({
  language,
  activeTab,
  currentUser,
  locations,
  drivers,
  rides,
  activeRide,
  ownerBankAccount,
  fareRates,
  onSaveFareRates,
  onResetFareRates,
  onAddLocation,
  onEnsureVillageLocation,
  onUpdateLocation,
  onDeleteLocation,
  onResetLocations,
  onBookRide,
  onSimulateDriverAccept,
  onCancelRide,
  onCompleteRide,
  onRateRide,
  onSwitchToDriver,
  onGoToBookTab,
  onNotify,
}: PassengerViewProps) {
  const t = getTranslation(language);

  const [pickupId, setPickupId] = useState(locations[0]?.id ?? 'darbhanga-junction');
  const [dropId, setDropId] = useState(locations[2]?.id ?? locations[1]?.id ?? 'dmch-laheriasarai');
  const [selectedVehicle, setSelectedVehicle] = useState<VehicleType>('auto');
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('upi');
  const [pickMode, setPickMode] = useState<'pickup' | 'drop' | null>(null);
  const [locationPickerMode, setLocationPickerMode] = useState<'pickup' | 'drop' | null>(null);
  const [showManageLocations, setShowManageLocations] = useState(false);
  const [addPinMode, setAddPinMode] = useState(false);
  const [draftPin, setDraftPin] = useState<{ lat: number; lng: number } | null>(null);
  const [routeMetrics, setRouteMetrics] = useState<RouteMetrics | null>(null);
  const [lastCompletedRideId, setLastCompletedRideId] = useState<string | null>(null);
  const [selectedRating, setSelectedRating] = useState<number>(5);
  const [showManageFares, setShowManageFares] = useState(false);
  const [customFareEnabled, setCustomFareEnabled] = useState(false);
  const [customFareInput, setCustomFareInput] = useState('');
  const [customFareError, setCustomFareError] = useState('');

  const pickupNode = locations.find((n) => n.id === pickupId) ?? locations[0];
  const dropNode =
    locations.find((n) => n.id === dropId) ?? locations[1] ?? locations[0];
  const isSameStop = !pickupNode || !dropNode || pickupNode.id === dropNode.id;
  const fallbackDistanceKm = isSameStop ? 0 : calculateDistanceKm(pickupNode, dropNode);
  const distanceKm = isSameStop ? 0 : routeMetrics?.distanceKm ?? fallbackDistanceKm;

  const selectedVehicleConfig =
    VEHICLE_CONFIGS.find((v) => v.type === selectedVehicle) ?? VEHICLE_CONFIGS[2];
  const calculatedFare = isSameStop ? 0 : calculateFare(selectedVehicle, distanceKm, fareRates);
  const parsedCustomFare = Math.round(Number(customFareInput));
  const isValidCustomFare =
    customFareEnabled &&
    customFareInput.trim() !== '' &&
    Number.isFinite(parsedCustomFare) &&
    parsedCustomFare >= 5;
  const estimatedFare = isSameStop
    ? 0
    : isValidCustomFare
    ? parsedCustomFare
    : calculatedFare;

  const passengerCompletedRides = rides.filter(
    (r) =>
      r.status === 'completed' &&
      (r.passengerId === currentUser.id || r.passengerId === 'usr-demo')
  );

  const justCompletedRide = lastCompletedRideId
    ? rides.find((r) => r.id === lastCompletedRideId) ?? null
    : null;

  const handleMapSelect = (nodeId: string) => {
    if (pickMode === 'pickup') {
      setPickupId(nodeId);
      setPickMode(null);
      return;
    }
    if (pickMode === 'drop') {
      setDropId(nodeId);
      setPickMode(null);
      return;
    }
    // Smart fallback when clicking map without explicit mode
    if (nodeId === pickupId) return;
    setDropId(nodeId);
  };

  const handleSwapStops = () => {
    setPickupId(dropId);
    setDropId(pickupId);
  };

  const handleConfirmBook = () => {
    if (isSameStop) {
      onNotify(t.sameLocationError);
      return;
    }
    if (customFareEnabled && !isValidCustomFare) {
      setCustomFareError(t.customFareError);
      return;
    }
    setCustomFareError('');
    setLastCompletedRideId(null);
    onBookRide({
      pickupId,
      dropId,
      vehicleType: selectedVehicle,
      paymentMode,
      distanceKm,
      fareAmount: estimatedFare,
    });
    setCustomFareEnabled(false);
    setCustomFareInput('');
  };

  const handleFinishRide = (rideId: string) => {
    onCompleteRide(rideId, selectedRating);
    setLastCompletedRideId(rideId);
  };

  const formatDateTime = (iso: string) => {
    const d = new Date(iso);
    return d.toLocaleString(language === 'hi' ? 'hi-IN' : 'en-IN', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const getVehicleLabel = (type: VehicleType) => {
    const cfg = VEHICLE_CONFIGS.find((v) => v.type === type);
    return cfg ? (language === 'hi' ? cfg.labelHi : cfg.labelEn) : type;
  };

  // --- RIDE HISTORY TAB ---
  if (activeTab === 'history') {
    return (
      <section className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0B1F3A]">{t.historyTitle}</h1>
            <p className="mt-1 text-sm text-slate-600">{t.historySubtitle}</p>
          </div>
          <p className="text-sm font-semibold text-slate-700 tabular-nums">
            {passengerCompletedRides.length} {t.tripsDone}
          </p>
        </div>

        {passengerCompletedRides.length === 0 ? (
          <div className="rounded-2xl bg-white border border-slate-200 p-10 text-center">
            <Clock className="w-10 h-10 text-slate-400 mx-auto" />
            <h2 className="mt-3 text-lg font-bold text-[#0B1F3A]">{t.historyEmptyTitle}</h2>
            <p className="mt-1 text-sm text-slate-600 max-w-sm mx-auto">{t.historyEmptyDesc}</p>
            <button
              type="button"
              onClick={onGoToBookTab}
              className="mt-5 min-h-[46px] rounded-xl bg-[#FACC15] hover:bg-[#EAB308] px-6 text-sm font-extrabold text-[#0B1F3A] transition-colors"
            >
              {t.goBookRide}
            </button>
          </div>
        ) : (
          <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden divide-y divide-slate-100">
            {passengerCompletedRides.map((ride) => (
              <div
                key={ride.id}
                className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="text-base font-bold text-[#0B1F3A] truncate">
                    {language === 'hi' ? ride.pickupNameHi : ride.pickupNameEn}
                    <span className="mx-2 text-slate-400">→</span>
                    {language === 'hi' ? ride.dropNameHi : ride.dropNameEn}
                  </p>
                  <p className="text-xs sm:text-sm text-slate-600 tabular-nums">
                    {formatDateTime(ride.completedAt ?? ride.createdAt)} ·{' '}
                    {getVehicleLabel(ride.vehicleType)} · {ride.distanceKm.toFixed(1)} km ·{' '}
                    {ride.paymentMode === 'upi' ? t.upi : t.cash}
                    {ride.driverName ? ` · ${ride.driverName}` : ''}
                  </p>
                </div>

                <div className="flex sm:flex-col items-center sm:items-end justify-between gap-1 shrink-0">
                  <p className="font-mono text-xl font-bold text-[#0B1F3A] tabular-nums">
                    ₹{ride.fareAmount}
                  </p>
                  <p className="text-xs font-semibold text-[#15803D]">{t.statusCompleted}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    );
  }

  // --- RECEIPT / COMPLETED RIDE SUMMARY ---
  if (!activeRide && justCompletedRide) {
    return (
      <section className="max-w-xl mx-auto">
        <div className="rounded-2xl bg-white border border-slate-200 p-6 sm:p-8 text-center space-y-6">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#DCFCE7] text-[#15803D]">
            <CheckCircle2 className="w-8 h-8" />
          </div>

          <div>
            <h1 className="text-2xl font-extrabold text-[#0B1F3A]">{t.rideCompletedTitle}</h1>
            <p className="mt-1 text-sm text-slate-600">
              {language === 'hi' ? justCompletedRide.pickupNameHi : justCompletedRide.pickupNameEn}{' '}
              → {language === 'hi' ? justCompletedRide.dropNameHi : justCompletedRide.dropNameEn}
            </p>
          </div>

          <div className="rounded-xl bg-[#F4F6FA] border border-slate-200 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="text-left">
                <p className="text-xs font-semibold text-slate-600">{t.farePaid}</p>
                <p className="text-sm font-bold text-[#0B1F3A]">
                  {justCompletedRide.paymentMode === 'upi' ? t.upi : t.cash} ·{' '}
                  {justCompletedRide.distanceKm.toFixed(1)} km
                </p>
              </div>
              <p className="font-mono text-3xl font-bold text-[#0B1F3A] tabular-nums">
                ₹{justCompletedRide.fareAmount}
              </p>
            </div>
            {(() => {
              const split = calculatePaymentSplit(justCompletedRide.fareAmount);
              return (
                <div className="pt-2.5 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-amber-800 font-semibold tabular-nums">
                    {t.colCommission}: ₹{split.commission}
                    {ownerBankAccount
                      ? ` (${t.ownerCommissionSent} · ${maskAccountNumber(ownerBankAccount.accountNumber)})`
                      : ` (${t.ownerCommissionPending})`}
                  </span>
                  <span className="text-[#15803D] font-bold tabular-nums">
                    {t.colBankPayout}: ₹{split.driverPayout}
                  </span>
                </div>
              );
            })()}
          </div>

          <div className="space-y-2">
            <p className="text-sm font-bold text-[#0B1F3A]">{t.rateDriverTitle}</p>
            <div className="flex items-center justify-center gap-2">
              {[1, 2, 3, 4, 5].map((star) => {
                const active = (justCompletedRide.rating ?? selectedRating) >= star;
                return (
                  <button
                    key={star}
                    type="button"
                    onClick={() => {
                      setSelectedRating(star);
                      onRateRide(justCompletedRide.id, star);
                    }}
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg hover:bg-slate-100 transition-colors"
                    aria-label={`${star} star`}
                  >
                    <Star
                      className={`w-7 h-7 ${
                        active ? 'fill-[#FACC15] text-[#EAB308]' : 'text-slate-300'
                      }`}
                    />
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setLastCompletedRideId(null)}
            className="w-full min-h-[52px] rounded-xl bg-[#FACC15] hover:bg-[#EAB308] text-base font-extrabold text-[#0B1F3A] transition-colors"
          >
            {t.bookAnotherRide}
          </button>
        </div>
      </section>
    );
  }

  // --- ACTIVE RIDE SCREEN ---
  if (activeRide) {
    const matchedDriver = drivers.find((d) => d.id === activeRide.driverId) ?? null;
    const statusSteps = [
      { key: 'searching', label: t.statusSearching },
      { key: 'accepted', label: t.statusAccepted },
      { key: 'ongoing', label: t.statusOngoing },
    ] as const;
    const currentStepIdx = statusSteps.findIndex((s) => s.key === activeRide.status);

    return (
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 flex flex-col">
          <LocalMap
            language={language}
            locations={locations}
            pickupId={activeRide.pickupId}
            dropId={activeRide.dropId}
            drivers={matchedDriver ? [matchedDriver] : drivers}
            selectedVehicle={activeRide.vehicleType}
            onNotify={onNotify}
            showRoute
          />
        </div>

        <div className="lg:col-span-5 flex flex-col justify-between gap-5 rounded-2xl bg-white border border-slate-200 p-5 sm:p-6">
          <div className="space-y-5">
            {/* Step Progress */}
            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-500">
                {getVehicleLabel(activeRide.vehicleType)} · {activeRide.distanceKm.toFixed(1)} km ·{' '}
                {activeRide.paymentMode === 'upi' ? t.upi : t.cash}
              </p>
              <h1 className="text-2xl font-extrabold text-[#0B1F3A]">
                {activeRide.status === 'searching'
                  ? t.findingDriverTitle
                  : activeRide.status === 'accepted'
                  ? t.driverAssignedTitle
                  : t.rideOngoingTitle}
              </h1>

              <div className="grid grid-cols-3 gap-2 pt-2">
                {statusSteps.map((step, idx) => (
                  <div key={step.key} className="space-y-1.5">
                    <div
                      className={`h-2 rounded-full transition-colors ${
                        idx <= currentStepIdx
                          ? activeRide.status === 'ongoing'
                            ? 'bg-[#16A34A]'
                            : 'bg-[#0B1F3A]'
                          : 'bg-slate-200'
                      }`}
                    />
                    <p
                      className={`text-[11px] font-semibold truncate ${
                        idx <= currentStepIdx ? 'text-[#0B1F3A]' : 'text-slate-400'
                      }`}
                    >
                      {step.label}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* Route summary */}
            <div className="rounded-xl bg-[#F4F6FA] border border-slate-200 p-4 space-y-2.5">
              <div className="flex items-start gap-2.5">
                <span className="mt-1.5 h-2.5 w-2.5 rounded-full bg-[#0B1F3A] ring-2 ring-[#FACC15] shrink-0" />
                <div className="min-w-0">
                  <p className="text-[11px] font-medium text-slate-500">{t.pickupLabel}</p>
                  <p className="text-sm font-bold text-[#0B1F3A] truncate">
                    {language === 'hi' ? activeRide.pickupNameHi : activeRide.pickupNameEn}
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <span className="mt-1.5 h-2.5 w-2.5 rounded-full bg-[#16A34A] shrink-0" />
                <div className="min-w-0">
                  <p className="text-[11px] font-medium text-slate-500">{t.dropLabel}</p>
                  <p className="text-sm font-bold text-[#0B1F3A] truncate">
                    {language === 'hi' ? activeRide.dropNameHi : activeRide.dropNameEn}
                  </p>
                </div>
              </div>
              <div className="pt-2 border-t border-slate-200 flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-600">{t.estimatedFare}</span>
                <span className="font-mono text-2xl font-bold text-[#0B1F3A] tabular-nums">
                  ₹{activeRide.fareAmount}
                </span>
              </div>
            </div>

            {/* Searching actions OR Assigned driver info */}
            {activeRide.status === 'searching' ? (
              <div className="space-y-3.5">
                {(() => {
                  const freeCount = drivers.filter(
                    (d) =>
                      getDriverAvailability(d, rides) === 'available' &&
                      !(activeRide.declinedDriverIds ?? []).includes(d.id)
                  ).length;
                  return (
                    <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] overflow-hidden">
                      <div className="px-3.5 py-2.5 bg-[#0B1F3A] text-white flex items-center justify-between gap-2 text-xs">
                        <span className="font-bold inline-flex items-center gap-1.5">
                          <BellRing className="w-3.5 h-3.5 text-[#FACC15]" />
                          {t.broadcastPanelTitle}
                        </span>
                        <span className="font-mono font-bold text-[#FACC15] tabular-nums shrink-0">
                          {freeCount}/{drivers.length}
                        </span>
                      </div>
                      <div className="divide-y divide-slate-100 max-h-40 overflow-y-auto">
                        {drivers.map((drv) => {
                          const avail = getDriverAvailability(drv, rides);
                          const declined = (activeRide.declinedDriverIds ?? []).includes(drv.id);
                          const isAlerted = avail === 'available' && !declined;
                          return (
                            <div
                              key={drv.id}
                              className="px-3.5 py-2 flex items-center justify-between gap-2 text-xs"
                            >
                              <div className="min-w-0">
                                <p className="font-bold text-[#0B1F3A] truncate">
                                  {drv.name}{' '}
                                  <span className="font-normal text-slate-500">
                                    ({getVehicleLabel(drv.vehicleType)})
                                  </span>
                                </p>
                              </div>
                              <span
                                className={`shrink-0 rounded px-2 py-0.5 text-[10px] font-bold ${
                                  isAlerted
                                    ? 'bg-[#DCFCE7] text-[#15803D]'
                                    : avail === 'busy'
                                    ? 'bg-amber-100 text-amber-900'
                                    : 'bg-slate-200 text-slate-600'
                                }`}
                              >
                                {isAlerted
                                  ? t.availabilityAvailable
                                  : declined
                                  ? t.availabilityDeclined
                                  : avail === 'busy'
                                  ? t.availabilityBusy
                                  : t.availabilityOffline}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()}
                <p className="text-xs text-slate-600 leading-relaxed">{t.findingDriverDesc}</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => onSimulateDriverAccept(activeRide.id)}
                    className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#16A34A] hover:bg-[#15803D] px-4 text-sm font-bold text-white transition-colors"
                  >
                    <UserCheck className="w-4 h-4" />
                    {t.simulateAccept}
                  </button>
                  <button
                    type="button"
                    onClick={onSwitchToDriver}
                    className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#0B1F3A] hover:bg-[#122D52] px-4 text-sm font-bold text-white transition-colors"
                  >
                    {t.switchToDriver}
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                {/* Driver card */}
                <div className="flex items-center gap-3.5 rounded-xl border border-slate-200 p-3.5">
                  <img
                    src={matchedDriver?.avatarUrl ?? '/src/assets/images/driver_avatar_1797934402289.jpg'}
                    alt={activeRide.driverName ?? 'Driver'}
                    referrerPolicy="no-referrer"
                    className="h-14 w-14 rounded-xl object-cover shrink-0 bg-slate-200"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-base font-extrabold text-[#0B1F3A] truncate">
                      {activeRide.driverName ?? 'Ramesh Yadav'}
                    </p>
                    <p className="font-mono text-sm font-bold text-slate-700 tabular-nums">
                      {activeRide.vehicleNumber ?? 'BR 01 PB 2841'}
                    </p>
                    <p className="text-xs text-slate-500">
                      {getVehicleLabel(activeRide.vehicleType)} ·{' '}
                      {matchedDriver?.rating.toFixed(1) ?? '4.8'} ★
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onNotify(
                        `${t.callingToast} ${activeRide.driverName ?? ''} (+91 ${
                          activeRide.driverPhone ?? ''
                        })`
                      )
                    }
                    className="min-h-[46px] min-w-[46px] inline-flex items-center justify-center rounded-xl bg-[#0B1F3A] hover:bg-[#122D52] text-white transition-colors shrink-0"
                    aria-label={t.callDriver}
                    title={t.callDriver}
                  >
                    <Phone className="w-5 h-5" />
                  </button>
                </div>

                {/* High-contrast Start Ride OTP */}
                <div className="rounded-xl bg-[#0B1F3A] text-white px-4 py-3.5 flex items-center justify-between gap-3">
                  <p className="text-xs sm:text-sm font-semibold text-slate-200">
                    {t.startOtpLabel}
                  </p>
                  <span className="font-mono text-3xl font-bold tracking-[0.18em] text-[#FACC15] tabular-nums">
                    {activeRide.otp}
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Bottom actions */}
          <div className="pt-2 space-y-2.5">
            {activeRide.status === 'ongoing' && (
              <button
                type="button"
                onClick={() => handleFinishRide(activeRide.id)}
                className="w-full min-h-[52px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-base font-extrabold text-white transition-colors"
              >
                <CheckCircle2 className="w-5 h-5" />
                {t.completeRideBtn} · ₹{activeRide.fareAmount}
              </button>
            )}

            {(activeRide.status === 'searching' || activeRide.status === 'accepted') && (
              <button
                type="button"
                onClick={() => onCancelRide(activeRide.id)}
                className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white hover:bg-red-50 hover:border-red-300 hover:text-red-700 text-sm font-bold text-slate-700 transition-colors"
              >
                <X className="w-4 h-4" />
                {t.cancelRide}
              </button>
            )}
          </div>
        </div>
      </section>
    );
  }

  // --- QUICK BOOKING SCREEN ---
  return (
    <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
      {/* Left: Interactive City Map */}
      <div className="lg:col-span-7 flex flex-col gap-3">
        <LocalMap
          language={language}
          locations={locations}
          pickupId={pickupNode?.id ?? null}
          dropId={dropNode?.id ?? null}
          drivers={drivers}
          selectedVehicle={selectedVehicle}
          pickMode={pickMode}
          addPinMode={addPinMode}
          draftPin={draftPin}
          onSelectNode={handleMapSelect}
          onMapCanvasClick={(lat, lng) => {
            setDraftPin({ lat, lng });
            setAddPinMode(false);
            setShowManageLocations(true);
          }}
          onRouteMetrics={setRouteMetrics}
          onNotify={onNotify}
          showRoute={!isSameStop}
        />

        {/* Quick Stop chips + Add Stop button below map */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-slate-500 mr-1">{t.popularStops}:</span>
          {locations.slice(0, 8).map((node) => {
            const active = node.id === dropNode?.id;
            return (
              <button
                key={node.id}
                type="button"
                onClick={() => setDropId(node.id)}
                className={`min-h-[36px] rounded-lg px-3 text-xs font-semibold border transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#0B1F3A] text-white border-[#0B1F3A]'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-[#0B1F3A]'
                }`}
              >
                {language === 'hi' ? node.nameHi : node.nameEn}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setLocationPickerMode('drop')}
            className="min-h-[36px] inline-flex items-center gap-1 rounded-lg px-3 text-xs font-bold border border-[#0B1F3A]/30 bg-white text-[#0B1F3A] hover:bg-slate-50 transition-colors whitespace-nowrap"
          >
            <Search className="w-3.5 h-3.5" />
            {language === 'hi' ? 'सभी गाँव खोजें' : 'Search All Villages'}
          </button>
          <button
            type="button"
            onClick={() => {
              setAddPinMode(false);
              setShowManageLocations(true);
            }}
            className="min-h-[36px] inline-flex items-center gap-1 rounded-lg px-3 text-xs font-bold border border-dashed border-[#0B1F3A] bg-[#FEFCE8] text-[#0B1F3A] hover:bg-[#FEF08A] transition-colors whitespace-nowrap"
          >
            <MapPinPlus className="w-3.5 h-3.5" />
            {t.quickAddStop}
          </button>
        </div>
      </div>

      {/* Right: Booking Panel */}
      <div className="lg:col-span-5 rounded-2xl bg-white border border-slate-200 p-5 sm:p-6 flex flex-col justify-between gap-5">
        <div className="space-y-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h1 className="text-2xl font-extrabold text-[#0B1F3A]">{t.whereToGo}</h1>
              <p className="mt-1 text-xs sm:text-sm text-slate-600">{t.selectOnMapHint}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                setAddPinMode(false);
                setShowManageLocations(true);
              }}
              className="min-h-[40px] inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 px-3 text-xs font-bold text-[#0B1F3A] transition-colors whitespace-nowrap shrink-0"
            >
              <MapPinPlus className="w-4 h-4" />
              <span className="hidden sm:inline">{t.manageStopsBtn}</span>
              <span className="sm:hidden">{t.quickAddStop}</span>
            </button>
          </div>

          {/* Searchable Pickup & Drop buttons (Darbhanga Villages + Saved Addas) */}
          <div className="space-y-3 relative">
            <div>
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-bold text-slate-700">{t.pickupLabel}</span>
                <button
                  type="button"
                  onClick={() => {
                    setAddPinMode(false);
                    setPickMode(pickMode === 'pickup' ? null : 'pickup');
                  }}
                  className={`inline-flex items-center gap-1 text-xs font-semibold transition-colors ${
                    pickMode === 'pickup' ? 'text-[#16A34A]' : 'text-[#0B1F3A] hover:underline'
                  }`}
                >
                  <Crosshair className="w-3.5 h-3.5" />
                  {t.pickOnMap}
                </button>
              </div>
              <button
                id="pickup-select"
                type="button"
                onClick={() => setLocationPickerMode('pickup')}
                className="w-full min-h-[52px] rounded-xl border border-slate-300 bg-[#F8FAFC] hover:border-[#0B1F3A] px-3.5 py-2 flex items-center justify-between gap-2 text-left transition-colors focus:border-[#0B1F3A] focus:outline-none focus:ring-2 focus:ring-[#FACC15]"
              >
                <div className="min-w-0">
                  <p className="text-sm font-extrabold text-[#0B1F3A] truncate">
                    {pickupNode
                      ? language === 'hi'
                        ? pickupNode.nameHi
                        : pickupNode.nameEn
                      : t.tapToChangeStop}
                  </p>
                  <p className="text-[11px] text-slate-500 truncate">
                    {pickupNode
                      ? language === 'hi'
                        ? pickupNode.landmarkHi
                        : pickupNode.landmarkEn
                      : t.tapToChangeStop}
                  </p>
                </div>
                <Search className="w-4 h-4 text-slate-500 shrink-0" />
              </button>
            </div>

            <div className="flex items-center justify-between">
              <div className="h-px flex-1 bg-slate-200" />
              <button
                type="button"
                onClick={handleSwapStops}
                className="mx-3 min-h-[36px] inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
                title={t.swapLocations}
              >
                <ArrowLeftRight className="w-3.5 h-3.5" />
                {t.swapLocations}
              </button>
              <div className="h-px flex-1 bg-slate-200" />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-bold text-slate-700">{t.dropLabel}</span>
                <button
                  type="button"
                  onClick={() => {
                    setAddPinMode(false);
                    setPickMode(pickMode === 'drop' ? null : 'drop');
                  }}
                  className={`inline-flex items-center gap-1 text-xs font-semibold transition-colors ${
                    pickMode === 'drop' ? 'text-[#16A34A]' : 'text-[#0B1F3A] hover:underline'
                  }`}
                >
                  <Crosshair className="w-3.5 h-3.5" />
                  {t.pickOnMap}
                </button>
              </div>
              <button
                id="drop-select"
                type="button"
                onClick={() => setLocationPickerMode('drop')}
                className="w-full min-h-[52px] rounded-xl border border-slate-300 bg-[#F8FAFC] hover:border-[#0B1F3A] px-3.5 py-2 flex items-center justify-between gap-2 text-left transition-colors focus:border-[#0B1F3A] focus:outline-none focus:ring-2 focus:ring-[#FACC15]"
              >
                <div className="min-w-0">
                  <p className="text-sm font-extrabold text-[#0B1F3A] truncate">
                    {dropNode
                      ? language === 'hi'
                        ? dropNode.nameHi
                        : dropNode.nameEn
                      : t.tapToChangeStop}
                  </p>
                  <p className="text-[11px] text-slate-500 truncate">
                    {dropNode
                      ? language === 'hi'
                        ? dropNode.landmarkHi
                        : dropNode.landmarkEn
                      : t.tapToChangeStop}
                  </p>
                </div>
                <Search className="w-4 h-4 text-slate-500 shrink-0" />
              </button>
            </div>

            {isSameStop && (
              <p className="text-xs font-semibold text-red-600">{t.sameLocationError}</p>
            )}
          </div>

          {/* Vehicle Selection */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-extrabold text-[#0B1F3A]">{t.chooseVehicle}</h2>
                <button
                  type="button"
                  onClick={() => setShowManageFares(true)}
                  className="min-h-[28px] inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white hover:bg-[#FEFCE8] hover:border-[#0B1F3A] px-2 text-[11px] font-bold text-[#0B1F3A] transition-colors whitespace-nowrap"
                >
                  <IndianRupee className="w-3 h-3" />
                  {t.manageFaresBtn}
                </button>
              </div>
              {!isSameStop && (
                <span className="font-mono text-xs font-bold text-slate-600 tabular-nums">
                  {t.distanceLabel}: {distanceKm.toFixed(1)} km
                  {routeMetrics?.isLive && routeMetrics.durationMin
                    ? ` · ${routeMetrics.durationMin} min`
                    : ''}
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 gap-2">
              {VEHICLE_CONFIGS.map((v) => {
                const isSelected = selectedVehicle === v.type;
                const rate = getEffectiveFareRate(v.type, fareRates);
                const fare = isSameStop
                  ? rate.baseFare
                  : calculateFare(v.type, distanceKm, fareRates);
                const label = language === 'hi' ? v.labelHi : v.labelEn;
                const tagline = language === 'hi' ? v.taglineHi : v.taglineEn;

                return (
                  <button
                    key={v.type}
                    type="button"
                    onClick={() => setSelectedVehicle(v.type)}
                    className={`w-full min-h-[68px] flex items-center gap-3.5 rounded-xl border-2 px-3.5 py-2 text-left transition-colors ${
                      isSelected
                        ? 'border-[#0B1F3A] bg-[#FEFCE8]'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <img
                      src={v.imageUrl}
                      alt={label}
                      referrerPolicy="no-referrer"
                      className="h-12 w-14 object-contain shrink-0 rounded-md"
                    />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-extrabold text-[#0B1F3A] truncate">{label}</p>
                      <p className="text-xs text-slate-600 truncate tabular-nums">
                        {v.etaBaseMin} {t.minAway} · {v.seats}{' '}
                        {v.seats === 1 ? t.seatLabel : t.seatsLabel} · {tagline}
                      </p>
                    </div>
                    <p className="font-mono text-lg font-bold text-[#0B1F3A] tabular-nums shrink-0">
                      ₹{fare}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Payment Preference */}
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-bold text-slate-700">{t.paymentMode}</span>
            <div className="grid grid-cols-2 gap-1.5 rounded-lg bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setPaymentMode('upi')}
                className={`min-h-[36px] inline-flex items-center justify-center gap-1.5 rounded-md px-3 text-xs font-bold transition-colors ${
                  paymentMode === 'upi'
                    ? 'bg-[#0B1F3A] text-white'
                    : 'text-slate-700 hover:text-[#0B1F3A]'
                }`}
              >
                <Smartphone className="w-3.5 h-3.5" />
                {t.upi}
              </button>
              <button
                type="button"
                onClick={() => setPaymentMode('cash')}
                className={`min-h-[36px] inline-flex items-center justify-center gap-1.5 rounded-md px-3 text-xs font-bold transition-colors ${
                  paymentMode === 'cash'
                    ? 'bg-[#0B1F3A] text-white'
                    : 'text-slate-700 hover:text-[#0B1F3A]'
                }`}
              >
                <Banknote className="w-3.5 h-3.5" />
                {t.cash}
              </button>
            </div>
          </div>
          {/* Custom Per-Ride Fixed Fare Option */}
          {!isSameStop && (
            <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-xs font-bold text-[#0B1F3A] truncate">
                    {t.customFareToggle}
                  </span>
                  {isValidCustomFare && (
                    <span className="rounded bg-[#0B1F3A] px-1.5 py-0.5 text-[10px] font-bold text-[#FACC15]">
                      {t.customFareAppliedTag}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (customFareEnabled) {
                      setCustomFareEnabled(false);
                      setCustomFareInput('');
                      setCustomFareError('');
                    } else {
                      setCustomFareEnabled(true);
                      setCustomFareInput(String(calculatedFare));
                      setCustomFareError('');
                    }
                  }}
                  className="text-xs font-extrabold text-[#0B1F3A] underline hover:opacity-80 shrink-0"
                >
                  {customFareEnabled ? t.resetToRateBtn : `₹${calculatedFare} ✎`}
                </button>
              </div>

              {customFareEnabled && (
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <div className="relative flex-1">
                      <IndianRupee className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="custom-ride-fare-input"
                        type="text"
                        inputMode="numeric"
                        value={customFareInput}
                        onChange={(e) => {
                          setCustomFareInput(e.target.value.replace(/\D/g, ''));
                          if (customFareError) setCustomFareError('');
                        }}
                        placeholder={String(calculatedFare)}
                        aria-label={t.customFareLabel}
                        className="w-full min-h-[44px] rounded-xl border-2 border-[#0B1F3A] bg-white pl-8 pr-3 font-mono text-lg font-bold text-[#0B1F3A] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#FACC15]"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setCustomFareEnabled(false);
                        setCustomFareInput('');
                        setCustomFareError('');
                      }}
                      className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-700"
                      title={t.resetToRateBtn}
                      aria-label={t.resetToRateBtn}
                    >
                      <RotateCcw className="w-4 h-4" />
                    </button>
                  </div>
                  {customFareError && (
                    <p className="text-[11px] font-bold text-red-600">{customFareError}</p>
                  )}
                  {isValidCustomFare && (() => {
                    const split = calculatePaymentSplit(parsedCustomFare);
                    return (
                      <p className="text-[11px] font-semibold text-slate-600 tabular-nums">
                        {t.fareSplitHint}:{' '}
                        <span className="text-amber-800 font-bold">₹{split.commission}</span>
                        {' · '}
                        <span className="text-[#15803D] font-bold">₹{split.driverPayout}</span>
                      </p>
                    );
                  })()}
                </div>
              )}
            </div>
          )}
        </div>

        {/* One-Tap Primary Book CTA */}
        <button
          type="button"
          onClick={handleConfirmBook}
          disabled={isSameStop}
          className="w-full min-h-[54px] rounded-xl bg-[#FACC15] hover:bg-[#EAB308] disabled:bg-slate-200 disabled:text-slate-500 px-6 text-base font-extrabold text-[#0B1F3A] transition-colors flex items-center justify-center gap-2 shadow-sm"
        >
          <span>
            {t.bookRideBtn} ({language === 'hi' ? selectedVehicleConfig.labelHi : selectedVehicleConfig.labelEn})
          </span>
          {!isSameStop && (
            <span className="font-mono tabular-nums">· ₹{estimatedFare}</span>
          )}
        </button>
      </div>

      <div className={showManageLocations ? '' : 'hidden'}>
        <ManageLocationsModal
          language={language}
          locations={locations}
          draftPin={draftPin}
          onStartMapPinPick={() => {
            setPickMode(null);
            setShowManageLocations(false);
            setAddPinMode(true);
            onNotify(t.tapMapToPlaceHint);
          }}
          onClearDraftPin={() => setDraftPin(null)}
          onSetDraftPin={setDraftPin}
          onAddLocation={(payload) => {
            const createdId = onAddLocation(payload);
            setDropId(createdId);
          }}
          onUpdateLocation={onUpdateLocation}
          onDeleteLocation={(id) => {
            onDeleteLocation(id);
            const remaining = locations.filter((l) => l.id !== id);
            if (pickupId === id && remaining[0]) setPickupId(remaining[0].id);
            if (dropId === id && remaining[1]) setDropId(remaining[1].id);
            else if (dropId === id && remaining[0]) setDropId(remaining[0].id);
          }}
          onResetLocations={() => {
            onResetLocations();
            setDraftPin(null);
          }}
          onClose={() => {
            setShowManageLocations(false);
            setDraftPin(null);
          }}
          onNotify={onNotify}
        />
      </div>
      {locationPickerMode && (
        <LocationPickerModal
          language={language}
          mode={locationPickerMode}
          locations={locations}
          selectedId={locationPickerMode === 'pickup' ? pickupNode?.id ?? null : dropNode?.id ?? null}
          onSelectSaved={(nodeId) => {
            if (locationPickerMode === 'pickup') setPickupId(nodeId);
            else setDropId(nodeId);
          }}
          onSelectVillage={(village) => {
            const nodeId = onEnsureVillageLocation(village);
            if (locationPickerMode === 'pickup') setPickupId(nodeId);
            else setDropId(nodeId);
          }}
          onOpenAddCustom={() => {
            setAddPinMode(false);
            setShowManageLocations(true);
          }}
          onClose={() => setLocationPickerMode(null)}
        />
      )}
      {showManageFares && (
        <ManageFaresModal
          language={language}
          fareRates={fareRates}
          onSave={onSaveFareRates}
          onReset={onResetFareRates}
          onClose={() => setShowManageFares(false)}
        />
      )}
    </section>
  );
}
