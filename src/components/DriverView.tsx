import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Banknote,
  Bell,
  BellRing,
  CheckCircle2,
  Download,
  Edit3,
  IndianRupee,
  KeyRound,
  Landmark,
  Phone,
  PlusCircle,
  Power,
  RotateCcw,
  Smartphone,
  UserPlus,
  Users,
  Volume2,
  X,
} from 'lucide-react';
import {
  BankAccount,
  Driver,
  FareRateMap,
  Language,
  LedgerPeriod,
  PaymentMode,
  Ride,
  Transaction,
  VehicleType,
} from '../types';
import {
  calculatePaymentSplit,
  getDriverAvailability,
  getEffectiveFareRate,
  maskAccountNumber,
  VEHICLE_CONFIGS,
} from '../data/seed';
import { getTranslation } from '../data/translations';
import { DriverFormPayload, ManageDriversModal } from './ManageDriversModal';
import { BankAccountModal } from './BankAccountModal';
import { ManageFaresModal } from './ManageFaresModal';
import {
  getNotificationPermission,
  playRideAlertSound,
  requestRideNotificationPermission,
} from '../utils/broadcast';

interface DriverViewProps {
  language: Language;
  activeTab: 'drive' | 'ledger';
  driverProfile: Driver;
  drivers: Driver[];
  rides: Ride[];
  transactions: Transaction[];
  onToggleOnline: () => void;
  onAddDriver: (payload: DriverFormPayload) => void;
  onUpdateDriver: (id: string, updates: DriverFormPayload) => void;
  onToggleDriverOnlineById: (id: string) => void;
  onSelectActiveDriver: (id: string) => void;
  onDeleteDriver: (id: string) => void;
  onSaveBankAccount: (driverId: string, bankAccount: BankAccount) => void;
  onRemoveBankAccount: (driverId: string) => void;
  onSettlePendingPayouts: (driverId: string) => void;
  ownerBankAccount?: BankAccount;
  onSaveOwnerBankAccount: (bankAccount: BankAccount) => void;
  onRemoveOwnerBankAccount: () => void;
  onSettlePendingOwnerPayouts: () => void;
  fareRates?: FareRateMap;
  onSaveFareRates: (rates: FareRateMap) => void;
  onResetFareRates: () => void;
  onAcceptRide: (rideId: string, driverId?: string) => void;
  onRejectRide: (rideId: string, driverId?: string) => void;
  onStartRideWithOtp: (rideId: string, otp: string) => boolean;
  onEndRideCollectPayment: (rideId: string, paymentMode: PaymentMode) => void;
  onCreateSampleRequest: () => void;
  onResetDemoData: () => void;
  onNotify: (msg: string) => void;
}

export function DriverView({
  language,
  activeTab,
  driverProfile,
  drivers,
  rides,
  transactions,
  onToggleOnline,
  onAddDriver,
  onUpdateDriver,
  onToggleDriverOnlineById,
  onSelectActiveDriver,
  onDeleteDriver,
  onSaveBankAccount,
  onRemoveBankAccount,
  onSettlePendingPayouts,
  ownerBankAccount,
  onSaveOwnerBankAccount,
  onRemoveOwnerBankAccount,
  onSettlePendingOwnerPayouts,
  fareRates,
  onSaveFareRates,
  onResetFareRates,
  onAcceptRide,
  onRejectRide,
  onStartRideWithOtp,
  onEndRideCollectPayment,
  onCreateSampleRequest,
  onResetDemoData,
  onNotify,
}: DriverViewProps) {
  const t = getTranslation(language);

  const [otpInput, setOtpInput] = useState('');
  const [otpError, setOtpError] = useState('');
  const [collectMode, setCollectMode] = useState<PaymentMode>('upi');
  const [editingProfile, setEditingProfile] = useState(false);
  const [showManageDrivers, setShowManageDrivers] = useState(false);
  const [bankModalDriverId, setBankModalDriverId] = useState<string | null>(null);
  const [showOwnerBankModal, setShowOwnerBankModal] = useState(false);
  const [showManageFares, setShowManageFares] = useState(false);
  const [notifPerm, setNotifPerm] = useState<NotificationPermission | 'unsupported'>(() =>
    getNotificationPermission()
  );
  const [editName, setEditName] = useState(driverProfile.name);
  const [editPhone, setEditPhone] = useState(driverProfile.phone);
  const [editEmail, setEditEmail] = useState(driverProfile.email ?? '');
  const [editAddress, setEditAddress] = useState(driverProfile.address ?? '');
  const [editLicense, setEditLicense] = useState(driverProfile.licenseNumber ?? '');
  const [editVehicleType, setEditVehicleType] = useState<VehicleType>(driverProfile.vehicleType);
  const [editVehicleNumber, setEditVehicleNumber] = useState(driverProfile.vehicleNumber);

  // Ledger filters
  const [period, setPeriod] = useState<LedgerPeriod>('daily');
  const [paymentFilter, setPaymentFilter] = useState<'all' | PaymentMode>('all');

  const broadcastRide = rides.find((r) => r.status === 'searching') ?? null;
  const activeDriverAvailability = getDriverAvailability(driverProfile, rides);
  const activeDriverDeclined = Boolean(
    broadcastRide?.declinedDriverIds?.includes(driverProfile.id)
  );
  const incomingRide =
    broadcastRide && activeDriverAvailability === 'available' && !activeDriverDeclined
      ? broadcastRide
      : null;
  const activeDriverRide =
    rides.find(
      (r) =>
        (r.status === 'accepted' || r.status === 'ongoing') &&
        (r.driverId === driverProfile.id || r.driverId === null)
    ) ?? null;

  const handleEnableAlerts = async () => {
    const result = await requestRideNotificationPermission();
    setNotifPerm(result);
    playRideAlertSound();
    if (result === 'granted') {
      onNotify(t.alertsEnabledLabel);
    } else if (result === 'denied') {
      onNotify(t.alertDeniedNote);
    } else {
      onNotify(t.alertsUnsupportedLabel);
    }
  };

  const getVehicleLabel = (type: VehicleType) => {
    const cfg = VEHICLE_CONFIGS.find((v) => v.type === type);
    return cfg ? (language === 'hi' ? cfg.labelHi : cfg.labelEn) : type;
  };

  // Filtered ledger transactions
  const periodFilteredTxns = useMemo(() => {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const weekAgo = startOfToday - 6 * 24 * 60 * 60 * 1000;
    const monthAgo = startOfToday - 29 * 24 * 60 * 60 * 1000;

    return transactions
      .filter((tx) => {
        const ts = new Date(tx.timestamp).getTime();
        if (period === 'daily') return ts >= startOfToday;
        if (period === 'weekly') return ts >= weekAgo;
        return ts >= monthAgo;
      })
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  }, [transactions, period]);

  const visibleTxns = useMemo(() => {
    if (paymentFilter === 'all') return periodFilteredTxns;
    return periodFilteredTxns.filter((tx) => tx.paymentMode === paymentFilter);
  }, [periodFilteredTxns, paymentFilter]);

  const getTxSplit = (tx: Transaction) => {
    const fallback = calculatePaymentSplit(tx.amount);
    const commission =
      typeof tx.commissionAmount === 'number' ? tx.commissionAmount : fallback.commission;
    const driverPayout =
      typeof tx.driverPayoutAmount === 'number' ? tx.driverPayoutAmount : fallback.driverPayout;
    return { commission, driverPayout };
  };

  const getDriverPendingPayout = (driverId: string) =>
    transactions
      .filter((tx) => tx.driverId === driverId && tx.payoutStatus === 'pending_bank')
      .reduce((acc, tx) => acc + getTxSplit(tx).driverPayout, 0);

  const bankModalDriver = bankModalDriverId
    ? drivers.find((d) => d.id === bankModalDriverId) ?? null
    : null;

  const summary = useMemo(() => {
    let totalEarnings = 0;
    let totalCommission = 0;
    let totalDriverPayout = 0;
    let pendingPayoutAmount = 0;
    let pendingPayoutCount = 0;
    let ownerSettledAmount = 0;
    let ownerPendingAmount = 0;
    let cashTotal = 0;
    let upiTotal = 0;
    let cashTrips = 0;
    let upiTrips = 0;

    for (const tx of periodFilteredTxns) {
      const split = getTxSplit(tx);
      totalEarnings += tx.amount;
      totalCommission += split.commission;
      totalDriverPayout += split.driverPayout;
      if (tx.payoutStatus === 'pending_bank') {
        pendingPayoutAmount += split.driverPayout;
        pendingPayoutCount += 1;
      }
      if (tx.ownerPayoutStatus === 'settled') {
        ownerSettledAmount += split.commission;
      } else {
        ownerPendingAmount += split.commission;
      }
      if (tx.paymentMode === 'cash') {
        cashTotal += tx.amount;
        cashTrips += 1;
      } else {
        upiTotal += tx.amount;
        upiTrips += 1;
      }
    }
    return {
      trips: periodFilteredTxns.length,
      totalEarnings,
      totalCommission,
      totalDriverPayout,
      pendingPayoutAmount,
      pendingPayoutCount,
      ownerSettledAmount,
      ownerPendingAmount,
      cashTotal,
      upiTotal,
      cashTrips,
      upiTrips,
      upiPct: totalEarnings > 0 ? Math.round((upiTotal / totalEarnings) * 100) : 0,
      cashPct: totalEarnings > 0 ? Math.round((cashTotal / totalEarnings) * 100) : 0,
      payoutPct: totalEarnings > 0 ? Math.round((totalDriverPayout / totalEarnings) * 100) : 0,
      commissionPct: totalEarnings > 0 ? Math.round((totalCommission / totalEarnings) * 100) : 0,
    };
  }, [periodFilteredTxns]);

  const totalOwnerPendingAllTime = useMemo(
    () =>
      transactions
        .filter((tx) => tx.ownerPayoutStatus !== 'settled')
        .reduce((acc, tx) => acc + getTxSplit(tx).commission, 0),
    [transactions]
  );

  // Quick today stats for the Drive tab header
  const todayStats = useMemo(() => {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const todays = transactions.filter((tx) => new Date(tx.timestamp).getTime() >= startOfToday);
    return {
      trips: todays.length,
      earnings: todays.reduce((acc, tx) => acc + tx.amount, 0),
      driverPayout: todays.reduce((acc, tx) => acc + getTxSplit(tx).driverPayout, 0),
      commission: todays.reduce((acc, tx) => acc + getTxSplit(tx).commission, 0),
    };
  }, [transactions]);

  const activeDriverPendingAmount = getDriverPendingPayout(driverProfile.id);

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateDriver(driverProfile.id, {
      name: editName.trim() || driverProfile.name,
      phone: editPhone.trim() || driverProfile.phone,
      email: editEmail.trim().toLowerCase() || undefined,
      address: editAddress.trim() || undefined,
      licenseNumber: editLicense.trim().toUpperCase() || undefined,
      vehicleType: editVehicleType,
      vehicleNumber: editVehicleNumber.trim().toUpperCase() || driverProfile.vehicleNumber,
    });
    setEditingProfile(false);
  };

  const handleStartTrip = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeDriverRide) return;
    const ok = onStartRideWithOtp(activeDriverRide.id, otpInput.trim());
    if (!ok) {
      setOtpError(t.otpError);
      return;
    }
    setOtpError('');
    setOtpInput('');
    setCollectMode(activeDriverRide.paymentMode);
  };

  const handleExportCsv = () => {
    const headers = [
      'Date',
      'Driver',
      'Route',
      'Vehicle',
      'Distance (km)',
      'Payment Mode',
      'Total Fare (INR)',
      'Commission 20% (INR)',
      'Driver Bank Payout 80% (INR)',
      'Driver Bank Status',
      'Driver Bank Account',
      'Owner Bank Status',
      'Owner Bank Account',
    ];
    const rows = visibleTxns.map((tx) => {
      const split = getTxSplit(tx);
      const drv = drivers.find((d) => d.id === tx.driverId);
      const bankLabel = tx.payoutBankName
        ? `${tx.payoutBankName} ****${tx.payoutAccountLast4 ?? ''}`
        : '-';
      const ownerBankLabel = tx.ownerPayoutBankName
        ? `${tx.ownerPayoutBankName} ****${tx.ownerPayoutAccountLast4 ?? ''}`
        : '-';
      return [
        new Date(tx.timestamp).toLocaleString('en-IN'),
        `"${drv?.name ?? tx.driverId}"`,
        `"${tx.routeEn}"`,
        tx.vehicleType,
        tx.distanceKm.toFixed(1),
        tx.paymentMode.toUpperCase(),
        String(tx.amount),
        String(split.commission),
        String(split.driverPayout),
        tx.payoutStatus === 'settled' ? 'SENT_TO_BANK' : 'BANK_PENDING',
        `"${bankLabel}"`,
        tx.ownerPayoutStatus === 'settled' ? 'SENT_TO_OWNER' : 'OWNER_PENDING',
        `"${ownerBankLabel}"`,
      ];
    });
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `apnasafar-hisab-${period}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    onNotify(language === 'hi' ? 'CSV डाउनलोड हो गया' : 'CSV exported');
  };

  const formatTime = (iso: string) => {
    const d = new Date(iso);
    if (period === 'daily') {
      return d.toLocaleTimeString(language === 'hi' ? 'hi-IN' : 'en-IN', {
        hour: '2-digit',
        minute: '2-digit',
      });
    }
    return d.toLocaleString(language === 'hi' ? 'hi-IN' : 'en-IN', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const bankModalElement = (
    <>
      {bankModalDriver && (
        <BankAccountModal
          language={language}
          mode="driver"
          driver={bankModalDriver}
          pendingAmount={getDriverPendingPayout(bankModalDriver.id)}
          onSave={onSaveBankAccount}
          onRemove={onRemoveBankAccount}
          onClose={() => setBankModalDriverId(null)}
        />
      )}
      {showOwnerBankModal && (
        <BankAccountModal
          language={language}
          mode="owner"
          existingAccount={ownerBankAccount}
          pendingAmount={totalOwnerPendingAllTime}
          onSave={(_id, acc) => onSaveOwnerBankAccount(acc)}
          onRemove={() => onRemoveOwnerBankAccount()}
          onClose={() => setShowOwnerBankModal(false)}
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
    </>
  );

  // --- DIGITAL HISAB-KITAB LEDGER TAB ---
  if (activeTab === 'ledger') {
    return (
      <section className="space-y-6">
        {/* Header + Period filter */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0B1F3A]">{t.ledgerTitle}</h1>
            <p className="mt-1 text-sm text-slate-600">{t.ledgerSubtitle}</p>
          </div>

          <div
            className="inline-flex rounded-xl bg-slate-200/80 p-1 self-start md:self-auto"
            role="tablist"
            aria-label="Ledger period"
          >
            {(
              [
                { id: 'daily', label: t.periodDaily },
                { id: 'weekly', label: t.periodWeekly },
                { id: 'monthly', label: t.periodMonthly },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={period === tab.id}
                onClick={() => setPeriod(tab.id)}
                className={`min-h-[40px] rounded-lg px-4 text-xs sm:text-sm font-bold transition-colors whitespace-nowrap ${
                  period === tab.id
                    ? 'bg-[#0B1F3A] text-white shadow-sm'
                    : 'text-slate-700 hover:text-[#0B1F3A]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Summary KPI Strip: Total 100% | 20% Commission | 80% Driver Bank | Trips/Pending */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-2xl bg-[#0B1F3A] text-white p-5">
            <p className="text-xs font-semibold text-slate-300">{t.grossFareLabel}</p>
            <p className="mt-2 font-mono text-2xl sm:text-3xl font-bold text-[#FACC15] tabular-nums">
              ₹{summary.totalEarnings.toLocaleString('en-IN')}
            </p>
            <p className="mt-1 text-xs text-slate-300 tabular-nums">
              {summary.trips} {t.tripsDone}
            </p>
          </div>

          <div className="rounded-2xl bg-amber-50 border border-amber-300 p-5 flex flex-col justify-between gap-2">
            <div>
              <p className="text-xs font-bold text-amber-900">{t.commissionLabel}</p>
              <p className="mt-2 font-mono text-2xl sm:text-3xl font-bold text-amber-800 tabular-nums">
                ₹{summary.totalCommission.toLocaleString('en-IN')}
              </p>
              <p className="mt-1 text-[11px] font-semibold text-amber-900/90 tabular-nums truncate">
                {ownerBankAccount
                  ? `${t.ownerCommissionSent} · ${maskAccountNumber(ownerBankAccount.accountNumber)}`
                  : t.ownerCommissionPending}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowOwnerBankModal(true)}
              className="self-start text-[11px] font-extrabold text-[#0B1F3A] underline hover:opacity-80"
            >
              {ownerBankAccount ? t.editOwnerBankBtn : t.addOwnerBankBtn}
            </button>
          </div>

          <div className="rounded-2xl bg-[#F0FDF4] border border-[#86EFAC] p-5">
            <p className="text-xs font-bold text-[#15803D]">{t.driverBankPayoutLabel}</p>
            <p className="mt-2 font-mono text-2xl sm:text-3xl font-bold text-[#15803D] tabular-nums">
              ₹{summary.totalDriverPayout.toLocaleString('en-IN')}
            </p>
            <p className="mt-1 text-xs text-[#15803D]/80 tabular-nums">80% net payout</p>
          </div>

          <div
            className={`rounded-2xl border p-5 ${
              summary.pendingPayoutAmount > 0
                ? 'bg-red-50 border-red-200'
                : 'bg-white border-slate-200'
            }`}
          >
            <p
              className={`text-xs font-bold ${
                summary.pendingPayoutAmount > 0 ? 'text-red-800' : 'text-slate-600'
              }`}
            >
              {t.pendingBankLabel}
            </p>
            <p
              className={`mt-2 font-mono text-2xl sm:text-3xl font-bold tabular-nums ${
                summary.pendingPayoutAmount > 0 ? 'text-red-700' : 'text-[#0B1F3A]'
              }`}
            >
              ₹{summary.pendingPayoutAmount.toLocaleString('en-IN')}
            </p>
            <p className="mt-1 text-xs text-slate-600 tabular-nums">
              {summary.pendingPayoutCount > 0
                ? `${summary.pendingPayoutCount} ${t.tripsDone}`
                : `${t.cash}: ₹${summary.cashTotal} · ${t.upi}: ₹${summary.upiTotal}`}
            </p>
          </div>
        </div>

        {/* Visual Split Bars: 80/20 Commission Split + Cash vs UPI */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-extrabold text-[#0B1F3A]">{t.payoutSplitTitle}</h2>
              <div className="flex items-center gap-4 text-xs font-semibold text-slate-700 tabular-nums">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-[#16A34A]" />
                  80%: ₹{summary.totalDriverPayout}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-amber-500" />
                  20%: ₹{summary.totalCommission}
                </span>
              </div>
            </div>
            <div className="h-3.5 w-full rounded-lg bg-slate-100 overflow-hidden flex">
              {summary.totalEarnings > 0 ? (
                <>
                  <div
                    className="h-full bg-[#16A34A] transition-all duration-300"
                    style={{ width: `${summary.payoutPct}%` }}
                  />
                  <div
                    className="h-full bg-amber-500 transition-all duration-300"
                    style={{ width: `${summary.commissionPct}%` }}
                  />
                </>
              ) : (
                <div className="h-full w-full bg-slate-200" />
              )}
            </div>
            <p className="text-[11px] text-slate-500">{t.bankDemoNote}</p>
          </div>

          <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-extrabold text-[#0B1F3A]">{t.paymentSplitTitle}</h2>
              <div className="flex items-center gap-4 text-xs font-semibold text-slate-700 tabular-nums">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-[#16A34A]" />
                  {t.upi}: ₹{summary.upiTotal} ({summary.upiPct}%)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-[#0B1F3A]" />
                  {t.cash}: ₹{summary.cashTotal} ({summary.cashPct}%)
                </span>
              </div>
            </div>
            <div className="h-3.5 w-full rounded-lg bg-slate-100 overflow-hidden flex">
              {summary.totalEarnings > 0 ? (
                <>
                  <div
                    className="h-full bg-[#16A34A] transition-all duration-300"
                    style={{ width: `${summary.upiPct}%` }}
                  />
                  <div
                    className="h-full bg-[#0B1F3A] transition-all duration-300"
                    style={{ width: `${summary.cashPct}%` }}
                  />
                </>
              ) : (
                <div className="h-full w-full bg-slate-200" />
              )}
            </div>
            <div className="flex items-center justify-between gap-2 pt-0.5">
              <span className="text-[11px] text-slate-500 inline-flex items-center gap-1.5">
                <Landmark className="w-3.5 h-3.5" />
                {driverProfile.bankAccount
                  ? `${driverProfile.bankAccount.bankName} · ${maskAccountNumber(
                      driverProfile.bankAccount.accountNumber
                    )}`
                  : t.noBankAddedNote}
              </span>
              <button
                type="button"
                onClick={() => setBankModalDriverId(driverProfile.id)}
                className="text-xs font-bold text-[#0B1F3A] hover:underline shrink-0"
              >
                {driverProfile.bankAccount ? t.manageBankBtn : t.addBankBtn}
              </button>
            </div>
          </div>
        </div>

        {/* App Owner 20% Commission Bank Account Card */}
        <div
          className={`rounded-2xl border p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 ${
            ownerBankAccount
              ? 'bg-[#FFFBEB] border-amber-300'
              : 'bg-amber-50 border-amber-400'
          }`}
        >
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm sm:text-base font-extrabold text-[#0B1F3A] inline-flex items-center gap-1.5">
                <Landmark className="w-4 h-4 text-amber-700" />
                {t.ownerBankTitle}
              </h2>
              <span
                className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                  ownerBankAccount ? 'bg-[#0B1F3A] text-[#FACC15]' : 'bg-amber-600 text-white'
                }`}
              >
                {ownerBankAccount ? t.ownerBankAddedTag : t.ownerCommissionPending}
              </span>
            </div>

            {ownerBankAccount ? (
              <p className="text-xs text-slate-700">
                <strong className="text-[#0B1F3A]">{ownerBankAccount.accountHolderName}</strong> ·{' '}
                {ownerBankAccount.bankName} ·{' '}
                <span className="font-mono font-bold text-[#0B1F3A] tabular-nums">
                  {maskAccountNumber(ownerBankAccount.accountNumber)}
                </span>{' '}
                · IFSC: <span className="font-mono">{ownerBankAccount.ifscCode}</span>
                {ownerBankAccount.upiId ? ` · UPI: ${ownerBankAccount.upiId}` : ''}
              </p>
            ) : (
              <p className="text-xs text-amber-900">{t.ownerBankMissingNote}</p>
            )}

            <p className="text-[11px] font-semibold text-slate-600 tabular-nums">
              {t.ownerSettledLabel}: <strong className="text-[#15803D]">₹{summary.ownerSettledAmount}</strong>
              {' · '}
              {t.ownerPendingLabel}: <strong className="text-amber-800">₹{summary.ownerPendingAmount}</strong>
              {' · '}
              {t.ownerPreviewNote}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {ownerBankAccount && totalOwnerPendingAllTime > 0 && (
              <button
                type="button"
                onClick={onSettlePendingOwnerPayouts}
                className="min-h-[42px] rounded-xl bg-[#16A34A] hover:bg-[#15803D] px-4 text-xs font-extrabold text-white transition-colors whitespace-nowrap"
              >
                {t.ownerSettlePendingBtn} · ₹{totalOwnerPendingAllTime}
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowOwnerBankModal(true)}
              className="min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0B1F3A] hover:bg-[#122D52] px-4 text-xs font-extrabold text-[#FACC15] transition-colors whitespace-nowrap"
            >
              <Landmark className="w-3.5 h-3.5" />
              {ownerBankAccount ? t.editOwnerBankBtn : t.addOwnerBankBtn}
            </button>
          </div>
        </div>

        {/* Custom Fare Rate Card */}
        <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-sm sm:text-base font-extrabold text-[#0B1F3A] inline-flex items-center gap-1.5">
                <IndianRupee className="w-4 h-4 text-[#0B1F3A]" />
                {t.fareCardTitle}
              </h2>
              <p className="text-xs text-slate-600">{t.fareCardSubtitle}</p>
            </div>
            <button
              type="button"
              onClick={() => setShowManageFares(true)}
              className="min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#FACC15] hover:bg-[#EAB308] px-4 text-xs font-extrabold text-[#0B1F3A] transition-colors self-start sm:self-auto whitespace-nowrap"
            >
              <IndianRupee className="w-3.5 h-3.5" />
              {t.manageFaresBtn}
            </button>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {VEHICLE_CONFIGS.map((v) => {
              const rate = getEffectiveFareRate(v.type, fareRates);
              return (
                <div
                  key={v.type}
                  className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-3 flex flex-col gap-0.5"
                >
                  <p className="text-xs font-extrabold text-[#0B1F3A] truncate">
                    {language === 'hi' ? v.labelHi : v.labelEn}
                  </p>
                  <p className="font-mono text-sm font-bold text-[#15803D] tabular-nums">
                    ₹{rate.baseFare} + ₹{rate.perKmRate}/km
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        {/* Detailed Trip & Payout Log */}
        <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="text-base font-extrabold text-[#0B1F3A]">{t.tripLogTitle}</h2>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-lg bg-slate-100 p-1">
                {(
                  [
                    { id: 'all', label: t.filterAll },
                    { id: 'cash', label: t.cash },
                    { id: 'upi', label: t.upi },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setPaymentFilter(f.id)}
                    className={`min-h-[34px] rounded-md px-3 text-xs font-bold transition-colors ${
                      paymentFilter === f.id
                        ? 'bg-white text-[#0B1F3A] shadow-sm'
                        : 'text-slate-600 hover:text-[#0B1F3A]'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={handleExportCsv}
                className="min-h-[40px] inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 px-3 text-xs font-bold text-[#0B1F3A] transition-colors whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                {t.exportCsv}
              </button>
            </div>
          </div>

          {visibleTxns.length === 0 ? (
            <div className="p-10 text-center">
              <p className="text-base font-bold text-[#0B1F3A]">{t.ledgerEmptyTitle}</p>
              <p className="mt-1 text-sm text-slate-600">{t.ledgerEmptyDesc}</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-600">
                    <th className="py-3 px-4 sm:px-5 whitespace-nowrap">{t.colTime}</th>
                    <th className="py-3 px-4 whitespace-nowrap">{t.colRoute}</th>
                    <th className="py-3 px-4 hidden md:table-cell whitespace-nowrap">{t.colMode}</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">{t.colAmount}</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap text-amber-800">
                      {t.colCommission}
                    </th>
                    <th className="py-3 px-4 text-right whitespace-nowrap text-[#15803D]">
                      {t.colBankPayout}
                    </th>
                    <th className="py-3 px-4 sm:px-5 whitespace-nowrap">{t.colPayoutStatus}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {visibleTxns.map((tx) => {
                    const split = getTxSplit(tx);
                    const drv = drivers.find((d) => d.id === tx.driverId);
                    const isSettled = tx.payoutStatus === 'settled';
                    return (
                      <tr key={tx.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3.5 px-4 sm:px-5 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                          {formatTime(tx.timestamp)}
                        </td>
                        <td className="py-3.5 px-4 min-w-[200px]">
                          <p className="font-semibold text-[#0B1F3A]">
                            {language === 'hi' ? tx.routeHi : tx.routeEn}
                          </p>
                          <p className="text-[11px] text-slate-500 tabular-nums">
                            {drv?.name ?? 'Driver'} · {getVehicleLabel(tx.vehicleType)} ·{' '}
                            {tx.distanceKm.toFixed(1)} km
                          </p>
                        </td>
                        <td className="py-3.5 px-4 hidden md:table-cell whitespace-nowrap">
                          <span
                            className={`text-xs font-bold ${
                              tx.paymentMode === 'upi' ? 'text-[#15803D]' : 'text-[#0B1F3A]'
                            }`}
                          >
                            {tx.paymentMode === 'upi' ? t.upi : t.cash}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono font-bold text-[#0B1F3A] tabular-nums whitespace-nowrap">
                          ₹{tx.amount}
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <p className="font-mono font-bold text-amber-800 tabular-nums">
                            ₹{split.commission}
                          </p>
                          <p className="text-[10px] font-semibold text-amber-900/80">
                            {tx.ownerPayoutStatus === 'settled'
                              ? `${t.ownerCommissionSent} · ••••${tx.ownerPayoutAccountLast4 ?? ''}`
                              : t.ownerCommissionPending}
                          </p>
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono font-extrabold text-[#15803D] tabular-nums whitespace-nowrap">
                          ₹{split.driverPayout}
                        </td>
                        <td className="py-3.5 px-4 sm:px-5 whitespace-nowrap">
                          {isSettled ? (
                            <div className="text-[11px]">
                              <p className="font-bold text-[#15803D]">{t.payoutStatusSettled}</p>
                              <p className="font-mono text-slate-500 tabular-nums">
                                {tx.payoutBankName ?? 'Bank'} · •••• {tx.payoutAccountLast4 ?? '----'}
                              </p>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                if (drv?.bankAccount) {
                                  onSettlePendingPayouts(drv.id);
                                } else {
                                  setBankModalDriverId(tx.driverId);
                                }
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 px-2.5 py-1 text-[11px] font-bold text-amber-900 transition-colors"
                            >
                              <AlertCircle className="w-3 h-3" />
                              {drv?.bankAccount ? t.settlePendingBtn : t.payoutStatusPending}
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          <div className="p-4 border-t border-slate-100 bg-slate-50/50 flex justify-end">
            <button
              type="button"
              onClick={onResetDemoData}
              className="min-h-[38px] inline-flex items-center gap-1.5 rounded-lg px-3 text-xs font-semibold text-slate-600 hover:text-[#0B1F3A] hover:bg-slate-200/60 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {t.resetDemoData}
            </button>
          </div>
        </div>
        {bankModalElement}
      </section>
    );
  }

  // --- DRIVER DASHBOARD TAB ---
  return (
    <section className="space-y-6">
      {/* Big High-Contrast Online / Offline Toggle Banner */}
      <div
        className={`rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors ${
          driverProfile.isOnline
            ? 'bg-[#16A34A] text-white'
            : 'bg-[#0B1F3A] text-white'
        }`}
      >
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-extrabold">
            {driverProfile.isOnline ? t.onlineTitle : t.offlineTitle}
          </h1>
          <p className="text-sm text-white/90">
            {driverProfile.isOnline ? t.onlineDesc : t.offlineDesc}
          </p>
          <div className="flex flex-wrap items-center gap-2 pt-1.5">
            <button
              type="button"
              onClick={handleEnableAlerts}
              className="min-h-[34px] inline-flex items-center gap-1.5 rounded-lg bg-white/15 hover:bg-white/25 px-3 text-xs font-bold text-white transition-colors"
            >
              {notifPerm === 'granted' ? (
                <BellRing className="w-3.5 h-3.5 text-[#FACC15]" />
              ) : (
                <Bell className="w-3.5 h-3.5" />
              )}
              {notifPerm === 'granted'
                ? t.alertsEnabledLabel
                : notifPerm === 'unsupported'
                ? t.alertsUnsupportedLabel
                : t.enableAlertsBtn}
            </button>
            <button
              type="button"
              onClick={() => {
                playRideAlertSound();
                onNotify(t.testAlertSoundBtn);
              }}
              className="min-h-[34px] inline-flex items-center gap-1.5 rounded-lg bg-white/10 hover:bg-white/20 px-3 text-xs font-semibold text-white/95 transition-colors"
            >
              <Volume2 className="w-3.5 h-3.5" />
              {t.testAlertSoundBtn}
            </button>
            <button
              type="button"
              onClick={() => setShowManageFares(true)}
              className="min-h-[34px] inline-flex items-center gap-1.5 rounded-lg bg-[#FACC15] hover:bg-[#EAB308] px-3 text-xs font-extrabold text-[#0B1F3A] transition-colors"
            >
              <IndianRupee className="w-3.5 h-3.5" />
              {t.manageFaresBtn}
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={onToggleOnline}
          className={`min-h-[54px] inline-flex items-center justify-center gap-2.5 rounded-xl px-6 text-base font-extrabold transition-colors whitespace-nowrap shrink-0 shadow-sm ${
            driverProfile.isOnline
              ? 'bg-white text-[#0B1F3A] hover:bg-slate-100'
              : 'bg-[#FACC15] text-[#0B1F3A] hover:bg-[#EAB308]'
          }`}
        >
          <Power className="w-5 h-5" />
          {driverProfile.isOnline ? t.goOffline : t.goOnline}
        </button>
      </div>

      {/* Main 2-column workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Active Trip / Incoming Request */}
        <div className="lg:col-span-7 space-y-5">
          {activeDriverRide ? (
            <div className="rounded-2xl bg-white border-2 border-[#0B1F3A] p-5 sm:p-6 space-y-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-bold text-[#15803D]">
                    {activeDriverRide.status === 'accepted' ? t.statusAccepted : t.statusOngoing}
                  </p>
                  <h2 className="mt-1 text-xl font-extrabold text-[#0B1F3A]">
                    {t.activeTripTitle}
                  </h2>
                </div>
                <p className="font-mono text-2xl font-bold text-[#0B1F3A] tabular-nums">
                  ₹{activeDriverRide.fareAmount}
                </p>
              </div>

              {/* Passenger info */}
              <div className="flex items-center justify-between gap-3 rounded-xl bg-[#F4F6FA] border border-slate-200 p-4">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-slate-500">{t.passengerLabel}</p>
                  <p className="text-base font-extrabold text-[#0B1F3A] truncate">
                    {activeDriverRide.passengerName}
                  </p>
                  <p className="font-mono text-xs text-slate-600 tabular-nums">
                    +91 {activeDriverRide.passengerPhone}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onNotify(
                      `${t.callingToast} ${activeDriverRide.passengerName} (+91 ${activeDriverRide.passengerPhone})`
                    )
                  }
                  className="min-h-[46px] min-w-[46px] inline-flex items-center justify-center rounded-xl bg-[#0B1F3A] hover:bg-[#122D52] text-white shrink-0"
                  aria-label={t.callPassenger}
                >
                  <Phone className="w-5 h-5" />
                </button>
              </div>

              {/* Route details */}
              <div className="space-y-2.5 text-sm">
                <div className="flex items-center gap-2.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#0B1F3A] ring-2 ring-[#FACC15] shrink-0" />
                  <span className="font-bold text-[#0B1F3A]">
                    {language === 'hi'
                      ? activeDriverRide.pickupNameHi
                      : activeDriverRide.pickupNameEn}
                  </span>
                </div>
                <div className="flex items-center gap-2.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#16A34A] shrink-0" />
                  <span className="font-bold text-[#0B1F3A]">
                    {language === 'hi'
                      ? activeDriverRide.dropNameHi
                      : activeDriverRide.dropNameEn}
                  </span>
                  <span className="ml-auto font-mono text-xs font-bold text-slate-600 tabular-nums">
                    {activeDriverRide.distanceKm.toFixed(1)} km
                  </span>
                </div>
              </div>

              {/* OTP Entry OR End Ride & Collect */}
              {activeDriverRide.status === 'accepted' ? (
                <form onSubmit={handleStartTrip} className="space-y-3 pt-2 border-t border-slate-200">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="driver-otp-input"
                      className="text-sm font-extrabold text-[#0B1F3A] inline-flex items-center gap-1.5"
                    >
                      <KeyRound className="w-4 h-4" />
                      {t.enterOtpLabel}
                    </label>
                    <span className="text-xs text-slate-600">
                      {t.otpHint}:{' '}
                      <strong className="font-mono text-[#0B1F3A] tabular-nums">
                        {activeDriverRide.otp}
                      </strong>
                    </span>
                  </div>
                  <input
                    id="driver-otp-input"
                    type="text"
                    inputMode="numeric"
                    maxLength={4}
                    value={otpInput}
                    onChange={(e) => {
                      setOtpInput(e.target.value.replace(/\D/g, ''));
                      if (otpError) setOtpError('');
                    }}
                    placeholder="••••"
                    className="w-full min-h-[56px] rounded-xl border-2 border-[#0B1F3A] bg-white px-4 text-center font-mono text-2xl font-bold tracking-[0.45em] text-[#0B1F3A] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#FACC15]"
                  />
                  {otpError && <p className="text-xs font-semibold text-red-600">{otpError}</p>}
                  <button
                    type="submit"
                    className="w-full min-h-[52px] rounded-xl bg-[#FACC15] hover:bg-[#EAB308] text-base font-extrabold text-[#0B1F3A] transition-colors"
                  >
                    {t.startRideBtn}
                  </button>
                </form>
              ) : (
                <div className="space-y-4 pt-3 border-t border-slate-200">
                  <div className="space-y-2">
                    <p className="text-xs font-bold text-slate-700">{t.collectPaymentAs}</p>
                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => setCollectMode('cash')}
                        className={`min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl border-2 text-sm font-extrabold transition-colors ${
                          collectMode === 'cash'
                            ? 'border-[#0B1F3A] bg-[#0B1F3A] text-white'
                            : 'border-slate-200 bg-white text-[#0B1F3A]'
                        }`}
                      >
                        <Banknote className="w-4 h-4" />
                        {t.cash}
                      </button>
                      <button
                        type="button"
                        onClick={() => setCollectMode('upi')}
                        className={`min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl border-2 text-sm font-extrabold transition-colors ${
                          collectMode === 'upi'
                            ? 'border-[#16A34A] bg-[#16A34A] text-white'
                            : 'border-slate-200 bg-white text-[#0B1F3A]'
                        }`}
                      >
                        <Smartphone className="w-4 h-4" />
                        {t.upi}
                      </button>
                    </div>
                  </div>

                  {(() => {
                    const split = calculatePaymentSplit(activeDriverRide.fareAmount);
                    return (
                      <div className="rounded-xl bg-[#F4F6FA] border border-slate-200 p-3.5 space-y-1.5 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-bold text-amber-900 tabular-nums">
                            {t.ownerBankTitle.split('(')[0].trim()} (20%): ₹{split.commission}
                          </span>
                          <span className="font-semibold text-amber-800 tabular-nums">
                            {ownerBankAccount
                              ? `→ ${maskAccountNumber(ownerBankAccount.accountNumber)}`
                              : `(${t.ownerCommissionPending})`}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-extrabold text-[#15803D] tabular-nums">
                            {t.colBankPayout}: ₹{split.driverPayout}
                          </span>
                          <span className="font-semibold text-[#15803D] tabular-nums">
                            {driverProfile.bankAccount
                              ? `→ ${maskAccountNumber(driverProfile.bankAccount.accountNumber)}`
                              : `(${t.bankMissingTag})`}
                          </span>
                        </div>
                      </div>
                    );
                  })()}

                  <button
                    type="button"
                    onClick={() => onEndRideCollectPayment(activeDriverRide.id, collectMode)}
                    className="w-full min-h-[54px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-base font-extrabold text-white transition-colors"
                  >
                    <CheckCircle2 className="w-5 h-5" />
                    {t.endRideCollect} · ₹{activeDriverRide.fareAmount}
                  </button>
                </div>
              )}
            </div>
          ) : driverProfile.isOnline && incomingRide ? (
            /* Incoming Ride Request Card */
            <div className="rounded-2xl bg-white border-2 border-[#FACC15] p-5 sm:p-6 space-y-5 shadow-sm">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-bold text-[#B45309]">{t.incomingRequest}</p>
                  <h2 className="mt-1 text-xl font-extrabold text-[#0B1F3A]">
                    {incomingRide.passengerName}
                  </h2>
                  <p className="text-xs text-slate-600 tabular-nums">
                    {getVehicleLabel(incomingRide.vehicleType)} · {incomingRide.distanceKm.toFixed(1)} km ·{' '}
                    {incomingRide.paymentMode === 'upi' ? t.upi : t.cash}
                  </p>
                </div>
                <p className="font-mono text-3xl font-bold text-[#0B1F3A] tabular-nums">
                  ₹{incomingRide.fareAmount}
                </p>
              </div>

              <div className="rounded-xl bg-[#F4F6FA] border border-slate-200 p-4 space-y-2.5 text-sm">
                <div className="flex items-center gap-2.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#0B1F3A] ring-2 ring-[#FACC15] shrink-0" />
                  <span className="font-bold text-[#0B1F3A]">
                    {language === 'hi' ? incomingRide.pickupNameHi : incomingRide.pickupNameEn}
                  </span>
                </div>
                <div className="flex items-center gap-2.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#16A34A] shrink-0" />
                  <span className="font-bold text-[#0B1F3A]">
                    {language === 'hi' ? incomingRide.dropNameHi : incomingRide.dropNameEn}
                  </span>
                </div>
              </div>

              {(() => {
                const split = calculatePaymentSplit(incomingRide.fareAmount);
                return (
                  <div className="rounded-xl bg-[#F0FDF4] border border-[#86EFAC] px-3.5 py-2.5 space-y-1 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-amber-900 tabular-nums">
                        {t.colCommission}: ₹{split.commission}{' '}
                        {ownerBankAccount
                          ? `→ ${maskAccountNumber(ownerBankAccount.accountNumber)}`
                          : `(${t.ownerCommissionPending})`}
                      </span>
                      <span className="font-extrabold text-[#15803D] tabular-nums">
                        {t.driverBankPayoutLabel}: ₹{split.driverPayout}
                      </span>
                    </div>
                  </div>
                );
              })()}

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => onRejectRide(incomingRide.id, driverProfile.id)}
                  className="min-h-[52px] inline-flex items-center justify-center gap-2 rounded-xl border-2 border-slate-300 bg-white hover:bg-red-50 hover:border-red-300 hover:text-red-700 text-sm font-extrabold text-slate-700 transition-colors"
                >
                  <X className="w-4 h-4" />
                  {t.passRideBtn}
                </button>
                <button
                  type="button"
                  onClick={() => onAcceptRide(incomingRide.id, driverProfile.id)}
                  className="min-h-[52px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-sm font-extrabold text-white transition-colors"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {t.acceptRide}
                </button>
              </div>
            </div>
          ) : (
            /* Empty Waiting State */
            <div className="rounded-2xl bg-white border border-slate-200 p-8 text-center space-y-3">
              <h2 className="text-xl font-extrabold text-[#0B1F3A]">
                {driverProfile.isOnline ? t.noRequestsOnline : t.noRequestsOffline}
              </h2>
              <p className="text-sm text-slate-600 max-w-md mx-auto">
                {driverProfile.isOnline ? t.noRequestsOnlineDesc : t.noRequestsOfflineDesc}
              </p>
              {!broadcastRide && drivers.some((d) => getDriverAvailability(d, rides) === 'available') && (
                <button
                  type="button"
                  onClick={onCreateSampleRequest}
                  className="mt-2 min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#FACC15] hover:bg-[#EAB308] px-5 text-sm font-extrabold text-[#0B1F3A] transition-colors"
                >
                  <PlusCircle className="w-4 h-4" />
                  {t.createSampleRequest}
                </button>
              )}
            </div>
          )}

          {/* Live Multi-Driver Phone Broadcast Inbox (All Drivers Receive Alert; First Free Driver Accepts) */}
          {broadcastRide && (
            <div className="rounded-2xl bg-white border-2 border-[#0B1F3A] overflow-hidden">
              <div className="bg-[#0B1F3A] text-white px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-start gap-2.5">
                  <BellRing className="w-5 h-5 text-[#FACC15] shrink-0 mt-0.5" />
                  <div>
                    <h2 className="text-sm sm:text-base font-extrabold">{t.broadcastInboxTitle}</h2>
                    <p className="text-xs text-slate-300">{t.broadcastInboxSubtitle}</p>
                  </div>
                </div>
                <span className="rounded-lg bg-[#FACC15] px-2.5 py-1 text-xs font-extrabold text-[#0B1F3A] self-start sm:self-center whitespace-nowrap tabular-nums">
                  {
                    drivers.filter(
                      (d) =>
                        getDriverAvailability(d, rides) === 'available' &&
                        !(broadcastRide.declinedDriverIds ?? []).includes(d.id)
                    ).length
                  }{' '}
                  {t.onlineLabel}
                </span>
              </div>

              {/* SMS / Push Message Preview */}
              <div className="px-5 py-3 bg-[#FEFCE8] border-b border-amber-200 text-xs">
                <p className="font-bold text-amber-900">{t.broadcastSmsLabel}:</p>
                <p className="mt-0.5 font-semibold text-[#0B1F3A]">
                  {language === 'hi'
                    ? `${broadcastRide.pickupNameHi} → ${broadcastRide.dropNameHi}`
                    : `${broadcastRide.pickupNameEn} → ${broadcastRide.dropNameEn}`}{' '}
                  · {getVehicleLabel(broadcastRide.vehicleType)} · ₹{broadcastRide.fareAmount} (
                  {t.colBankPayout}: ₹{calculatePaymentSplit(broadcastRide.fareAmount).driverPayout})
                </p>
              </div>

              {/* Per-Driver Mobile Status & First-to-Accept Controls */}
              <div className="divide-y divide-slate-100">
                {drivers.map((drv) => {
                  const avail = getDriverAvailability(drv, rides);
                  const declined = (broadcastRide.declinedDriverIds ?? []).includes(drv.id);
                  const canAccept = avail === 'available' && !declined;

                  return (
                    <div
                      key={drv.id}
                      className={`px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                        canAccept ? 'bg-white' : 'bg-slate-50/70'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-extrabold text-[#0B1F3A] flex flex-wrap items-center gap-2">
                          <span className="truncate">{drv.name}</span>
                          <span
                            className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                              canAccept
                                ? 'bg-[#DCFCE7] text-[#15803D]'
                                : declined
                                ? 'bg-slate-200 text-slate-600'
                                : avail === 'busy'
                                ? 'bg-amber-100 text-amber-900'
                                : 'bg-slate-200 text-slate-600'
                            }`}
                          >
                            {canAccept
                              ? t.availabilityAvailable
                              : declined
                              ? t.availabilityDeclined
                              : avail === 'busy'
                              ? t.availabilityBusy
                              : t.availabilityOffline}
                          </span>
                        </p>
                        <p className="font-mono text-[11px] text-slate-600 tabular-nums">
                          +91 {drv.phone} · {drv.vehicleNumber} · {getVehicleLabel(drv.vehicleType)}
                        </p>
                      </div>

                      {canAccept && (
                        <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                          <button
                            type="button"
                            onClick={() => onRejectRide(broadcastRide.id, drv.id)}
                            className="min-h-[36px] rounded-lg border border-slate-300 bg-white hover:bg-slate-100 px-3 text-xs font-bold text-slate-700 transition-colors"
                          >
                            {t.passRideBtn}
                          </button>
                          <button
                            type="button"
                            onClick={() => onAcceptRide(broadcastRide.id, drv.id)}
                            className="min-h-[36px] rounded-lg bg-[#16A34A] hover:bg-[#15803D] px-3.5 text-xs font-extrabold text-white transition-colors"
                          >
                            {t.acceptAsBtn}
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="px-5 py-2.5 bg-slate-50 border-t border-slate-200 text-[11px] text-slate-500">
                {t.broadcastDemoNote}
              </div>
            </div>
          )}
        </div>

        {/* Right: Quick Today Earnings + Driver Profile & Vehicle */}
        <div className="lg:col-span-5 space-y-5">
          {/* Today quick snapshot (Total vs 80% Driver Bank Payout) */}
          <div className="grid grid-cols-2 gap-4">
            <div className="rounded-2xl bg-white border border-slate-200 p-5">
              <p className="text-xs font-semibold text-slate-600">
                {t.periodDaily} · {t.grossFareLabel}
              </p>
              <p className="mt-2 font-mono text-2xl sm:text-3xl font-bold text-[#0B1F3A] tabular-nums">
                ₹{todayStats.earnings.toLocaleString('en-IN')}
              </p>
              <p className="mt-1 text-[11px] font-semibold text-amber-800 tabular-nums">
                {t.colCommission}: -₹{todayStats.commission}
              </p>
            </div>
            <div className="rounded-2xl bg-[#0B1F3A] text-white p-5">
              <p className="text-xs font-semibold text-slate-300">
                {t.periodDaily} · {t.driverBankPayoutLabel}
              </p>
              <p className="mt-2 font-mono text-2xl sm:text-3xl font-bold text-[#FACC15] tabular-nums">
                ₹{todayStats.driverPayout.toLocaleString('en-IN')}
              </p>
              <p className="mt-1 text-[11px] text-slate-300 tabular-nums">
                {todayStats.trips} {t.tripsDone}
              </p>
            </div>
          </div>

          {/* Driver Bank Account Card (80% Auto Payout) */}
          <div
            className={`rounded-2xl border p-5 space-y-3.5 ${
              driverProfile.bankAccount
                ? 'bg-[#F0FDF4] border-[#86EFAC]'
                : 'bg-amber-50 border-amber-300'
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <h2 className="text-sm font-extrabold text-[#0B1F3A] inline-flex items-center gap-1.5">
                <Landmark className="w-4 h-4" />
                {t.bankAccountTitle}
              </h2>
              <span
                className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                  driverProfile.bankAccount
                    ? 'bg-[#16A34A] text-white'
                    : 'bg-amber-500 text-white'
                }`}
              >
                {driverProfile.bankAccount ? t.bankAddedTag : t.bankMissingTag}
              </span>
            </div>

            {driverProfile.bankAccount ? (
              <div className="space-y-2">
                <div className="rounded-xl bg-white/90 border border-[#BBF7D0] p-3 space-y-0.5">
                  <p className="text-sm font-extrabold text-[#0B1F3A]">
                    {driverProfile.bankAccount.bankName}
                  </p>
                  <p className="font-mono text-base font-bold text-[#15803D] tabular-nums tracking-wider">
                    {maskAccountNumber(driverProfile.bankAccount.accountNumber)}
                  </p>
                  <p className="text-[11px] text-slate-600">
                    {driverProfile.bankAccount.accountHolderName} · IFSC:{' '}
                    <span className="font-mono font-semibold">
                      {driverProfile.bankAccount.ifscCode}
                    </span>
                  </p>
                  {driverProfile.bankAccount.upiId && (
                    <p className="text-[11px] text-slate-500 font-mono">
                      UPI: {driverProfile.bankAccount.upiId}
                    </p>
                  )}
                </div>

                {activeDriverPendingAmount > 0 && (
                  <button
                    type="button"
                    onClick={() => onSettlePendingPayouts(driverProfile.id)}
                    className="w-full min-h-[42px] rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-xs font-extrabold text-white transition-colors"
                  >
                    {t.settlePendingBtn} · ₹{activeDriverPendingAmount}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setBankModalDriverId(driverProfile.id)}
                  className="w-full min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#16A34A]/40 bg-white hover:bg-[#DCFCE7] text-xs font-bold text-[#0B1F3A] transition-colors"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  {t.manageBankBtn}
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-xs text-amber-900 leading-relaxed">{t.noBankAddedNote}</p>
                {activeDriverPendingAmount > 0 && (
                  <p className="text-xs font-extrabold text-red-700 tabular-nums">
                    {t.pendingBankLabel}: ₹{activeDriverPendingAmount}
                  </p>
                )}
                <button
                  type="button"
                  onClick={() => setBankModalDriverId(driverProfile.id)}
                  className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#0B1F3A] hover:bg-[#122D52] text-sm font-extrabold text-[#FACC15] transition-colors"
                >
                  <Landmark className="w-4 h-4" />
                  {t.addBankBtn}
                </button>
              </div>
            )}
          </div>

          {/* App Owner Bank Account Card (20% Commission Payout) */}
          <div
            className={`rounded-2xl border p-5 space-y-3.5 ${
              ownerBankAccount
                ? 'bg-[#FFFBEB] border-amber-300'
                : 'bg-amber-50 border-amber-400'
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <h2 className="text-sm font-extrabold text-[#0B1F3A] inline-flex items-center gap-1.5">
                <Landmark className="w-4 h-4 text-amber-700" />
                {t.ownerBankTitle}
              </h2>
              <span
                className={`rounded px-2 py-0.5 text-[10px] font-bold shrink-0 ${
                  ownerBankAccount ? 'bg-[#0B1F3A] text-[#FACC15]' : 'bg-amber-600 text-white'
                }`}
              >
                {ownerBankAccount ? t.ownerBankAddedTag : t.ownerCommissionPending}
              </span>
            </div>

            {ownerBankAccount ? (
              <div className="space-y-2">
                <div className="rounded-xl bg-white/95 border border-amber-200 p-3 space-y-0.5">
                  <p className="text-sm font-extrabold text-[#0B1F3A]">
                    {ownerBankAccount.bankName}
                  </p>
                  <p className="font-mono text-base font-bold text-amber-900 tabular-nums tracking-wider">
                    {maskAccountNumber(ownerBankAccount.accountNumber)}
                  </p>
                  <p className="text-[11px] text-slate-600">
                    {ownerBankAccount.accountHolderName} · IFSC:{' '}
                    <span className="font-mono font-semibold">{ownerBankAccount.ifscCode}</span>
                  </p>
                  {ownerBankAccount.upiId && (
                    <p className="text-[11px] text-slate-500 font-mono">
                      UPI: {ownerBankAccount.upiId}
                    </p>
                  )}
                </div>

                {totalOwnerPendingAllTime > 0 && (
                  <button
                    type="button"
                    onClick={onSettlePendingOwnerPayouts}
                    className="w-full min-h-[42px] rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-xs font-extrabold text-white transition-colors"
                  >
                    {t.ownerSettlePendingBtn} · ₹{totalOwnerPendingAllTime}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setShowOwnerBankModal(true)}
                  className="w-full min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-amber-400 bg-white hover:bg-amber-100 text-xs font-bold text-[#0B1F3A] transition-colors"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  {t.editOwnerBankBtn}
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-xs text-amber-900 leading-relaxed">{t.ownerBankMissingNote}</p>
                {totalOwnerPendingAllTime > 0 && (
                  <p className="text-xs font-extrabold text-amber-950 tabular-nums">
                    {t.ownerPendingLabel}: ₹{totalOwnerPendingAllTime}
                  </p>
                )}
                <button
                  type="button"
                  onClick={() => setShowOwnerBankModal(true)}
                  className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#0B1F3A] hover:bg-[#122D52] text-sm font-extrabold text-[#FACC15] transition-colors"
                >
                  <Landmark className="w-4 h-4" />
                  {t.addOwnerBankBtn}
                </button>
              </div>
            )}
          </div>

          {/* Driver Profile & Vehicle Info Card */}
          <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-extrabold text-[#0B1F3A]">{t.driverProfile}</h2>
              {!editingProfile && (
                <button
                  type="button"
                  onClick={() => {
                    setEditName(driverProfile.name);
                    setEditPhone(driverProfile.phone);
                    setEditEmail(driverProfile.email ?? '');
                    setEditAddress(driverProfile.address ?? '');
                    setEditLicense(driverProfile.licenseNumber ?? '');
                    setEditVehicleType(driverProfile.vehicleType);
                    setEditVehicleNumber(driverProfile.vehicleNumber);
                    setEditingProfile(true);
                  }}
                  className="inline-flex items-center gap-1 text-xs font-bold text-[#0B1F3A] hover:underline"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  {t.editProfile}
                </button>
              )}
            </div>

            {editingProfile ? (
              <form onSubmit={handleSaveProfile} className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {t.driverName}
                  </label>
                  <input
                    type="text"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm font-semibold text-[#0B1F3A]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {t.phoneLabel}
                  </label>
                  <input
                    type="text"
                    value={editPhone}
                    onChange={(e) => setEditPhone(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 font-mono text-sm font-semibold text-[#0B1F3A]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      {t.vehicleTypeLabel}
                    </label>
                    <select
                      value={editVehicleType}
                      onChange={(e) => setEditVehicleType(e.target.value as VehicleType)}
                      className="w-full min-h-[44px] rounded-xl border border-slate-300 px-2.5 text-sm font-semibold text-[#0B1F3A]"
                    >
                      {VEHICLE_CONFIGS.map((v) => (
                        <option key={v.type} value={v.type}>
                          {language === 'hi' ? v.labelHi : v.labelEn}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      {t.vehicleNumber}
                    </label>
                    <input
                      type="text"
                      value={editVehicleNumber}
                      onChange={(e) => setEditVehicleNumber(e.target.value)}
                      className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 font-mono text-sm font-semibold text-[#0B1F3A] uppercase"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      {t.driverAddressLabel}
                    </label>
                    <input
                      type="text"
                      value={editAddress}
                      onChange={(e) => setEditAddress(e.target.value)}
                      placeholder={t.driverAddressPlaceholder}
                      className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm text-[#0B1F3A]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      {t.driverLicenseLabel}
                    </label>
                    <input
                      type="text"
                      value={editLicense}
                      onChange={(e) => setEditLicense(e.target.value)}
                      placeholder={t.driverLicensePlaceholder}
                      className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 font-mono text-sm uppercase text-[#0B1F3A]"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {t.driverEmailLabel}
                  </label>
                  <input
                    type="email"
                    inputMode="email"
                    value={editEmail}
                    onChange={(e) => setEditEmail(e.target.value)}
                    placeholder={t.emailPlaceholder}
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm text-[#0B1F3A]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setEditingProfile(false)}
                    className="min-h-[44px] rounded-xl border border-slate-300 text-sm font-bold text-slate-700"
                  >
                    {t.cancel}
                  </button>
                  <button
                    type="submit"
                    className="min-h-[44px] rounded-xl bg-[#0B1F3A] text-sm font-bold text-white"
                  >
                    {t.saveProfile}
                  </button>
                </div>
              </form>
            ) : (
              <div className="flex items-start gap-4">
                <img
                  src={driverProfile.avatarUrl}
                  alt={driverProfile.name}
                  referrerPolicy="no-referrer"
                  className="h-16 w-16 rounded-xl object-cover shrink-0 bg-slate-200"
                />
                <div className="min-w-0 space-y-0.5">
                  <p className="text-lg font-extrabold text-[#0B1F3A] truncate">
                    {driverProfile.name}
                  </p>
                  <p className="font-mono text-sm font-bold text-slate-700 tabular-nums">
                    {driverProfile.vehicleNumber}
                  </p>
                  <p className="text-xs text-slate-600 tabular-nums">
                    {getVehicleLabel(driverProfile.vehicleType)} · +91 {driverProfile.phone} ·{' '}
                    {driverProfile.rating.toFixed(1)} ★
                  </p>
                  {(driverProfile.address || driverProfile.licenseNumber || driverProfile.email) && (
                    <p className="text-xs text-slate-500 pt-0.5 break-words">
                      {[
                        driverProfile.address,
                        driverProfile.licenseNumber ? `DL: ${driverProfile.licenseNumber}` : null,
                        driverProfile.email,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* All Registered Drivers & Add New Driver Card */}
          <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-extrabold text-[#0B1F3A] inline-flex items-center gap-1.5">
                <Users className="w-4 h-4" />
                {t.savedDriversTitle} ({drivers.length})
              </h2>
              <span className="text-xs font-bold text-[#15803D] tabular-nums">
                {drivers.filter((d) => d.isOnline).length} {t.onlineLabel}
              </span>
            </div>

            <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 overflow-hidden">
              {drivers.map((drv) => {
                const isActive = drv.id === driverProfile.id;
                return (
                  <div
                    key={drv.id}
                    className={`p-3 flex items-center justify-between gap-3 ${
                      isActive ? 'bg-[#FEFCE8]/70' : 'bg-white'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-extrabold text-[#0B1F3A] flex flex-wrap items-center gap-1.5">
                        <span className="truncate">{drv.name}</span>
                        {isActive && (
                          <span className="rounded bg-[#0B1F3A] px-1.5 py-0.5 text-[10px] font-bold text-[#FACC15]">
                            {t.activeDriverTag}
                          </span>
                        )}
                      </p>
                      <p className="font-mono text-[11px] font-bold text-slate-600 tabular-nums truncate">
                        {drv.vehicleNumber} · {getVehicleLabel(drv.vehicleType)} · +91 {drv.phone}
                      </p>
                      {(drv.address || drv.licenseNumber || drv.email) && (
                        <p className="text-[11px] text-slate-500 truncate">
                          {[
                            drv.address,
                            drv.licenseNumber ? `DL: ${drv.licenseNumber}` : null,
                            drv.email,
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </p>
                      )}
                      <p className="text-[11px] font-semibold flex items-center gap-1 pt-0.5">
                        <Landmark className="w-3 h-3 shrink-0" />
                        {drv.bankAccount ? (
                          <span className="text-[#15803D] font-mono tabular-nums truncate">
                            {drv.bankAccount.bankName} · {maskAccountNumber(drv.bankAccount.accountNumber)}
                          </span>
                        ) : (
                          <span className="text-amber-700">{t.bankMissingTag}</span>
                        )}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => setBankModalDriverId(drv.id)}
                        className={`min-h-[34px] min-w-[34px] inline-flex items-center justify-center rounded-lg border transition-colors ${
                          drv.bankAccount
                            ? 'border-[#16A34A]/40 text-[#15803D] bg-[#F0FDF4]'
                            : 'border-amber-400 text-amber-800 bg-amber-50'
                        }`}
                        title={drv.bankAccount ? t.manageBankBtn : t.addBankBtn}
                        aria-label={drv.bankAccount ? t.manageBankBtn : t.addBankBtn}
                      >
                        <Landmark className="w-3.5 h-3.5" />
                      </button>
                      {!isActive && (
                        <button
                          type="button"
                          onClick={() => onSelectActiveDriver(drv.id)}
                          className="min-h-[34px] rounded-lg border border-[#0B1F3A] bg-white hover:bg-[#0B1F3A] hover:text-white px-2.5 text-[11px] font-bold text-[#0B1F3A] transition-colors"
                        >
                          {t.useDriverBtn}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onToggleDriverOnlineById(drv.id)}
                        className={`min-h-[34px] min-w-[34px] inline-flex items-center justify-center rounded-lg border transition-colors ${
                          drv.isOnline
                            ? 'border-[#16A34A] text-[#15803D] bg-[#F0FDF4]'
                            : 'border-slate-300 text-slate-500 bg-white'
                        }`}
                        title={drv.isOnline ? t.goOffline : t.goOnline}
                        aria-label={drv.isOnline ? t.goOffline : t.goOnline}
                      >
                        <Power className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setShowManageDrivers(true)}
              className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#FACC15] hover:bg-[#EAB308] text-sm font-extrabold text-[#0B1F3A] transition-colors"
            >
              <UserPlus className="w-4 h-4" />
              {t.manageDriversBtn}
            </button>
          </div>
        </div>
      </div>

      {showManageDrivers && (
        <ManageDriversModal
          language={language}
          drivers={drivers}
          activeDriverId={driverProfile.id}
          onAddDriver={onAddDriver}
          onUpdateDriver={onUpdateDriver}
          onToggleDriverOnline={onToggleDriverOnlineById}
          onSelectActiveDriver={onSelectActiveDriver}
          onDeleteDriver={onDeleteDriver}
          onOpenBankModal={(drv) => setBankModalDriverId(drv.id)}
          onClose={() => setShowManageDrivers(false)}
          onNotify={onNotify}
        />
      )}
      {bankModalElement}
    </section>
  );
}
