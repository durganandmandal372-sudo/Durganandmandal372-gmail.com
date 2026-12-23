import { useEffect, useMemo, useState } from 'react';
import { APIProvider } from '@vis.gl/react-google-maps';
import {
  ArrowLeftRight,
  BookOpenCheck,
  Car,
  Clock,
  Languages,
  LogOut,
  MapPin,
} from 'lucide-react';
import {
  AppDatabase,
  BankAccount,
  Driver,
  FareRateMap,
  Language,
  LocationNode,
  PaymentMode,
  Ride,
  Transaction,
  User,
  UserRole,
  VehicleType,
} from './types';
import {
  buildInitialSeedDatabase,
  calculateDistanceKm,
  calculateFare,
  calculatePaymentSplit,
  DEFAULT_FARE_RATES,
  DEFAULT_MAP_CENTER,
  DRIVER_AVATAR_URL,
  generateOtp,
  getDriverAvailability,
  INITIAL_DRIVERS,
  LOCATION_NODES,
  maskAccountNumber,
} from './data/seed';
import { getTranslation } from './data/translations';
import { DarbhangaVillage, villageToLocationNode } from './data/darbhangaLocations';
import { AuthScreen } from './components/AuthScreen';
import { PassengerView } from './components/PassengerView';
import { DriverView } from './components/DriverView';
import { DriverFormPayload } from './components/ManageDriversModal';
import { InstallGuideModal, PWAInstallButton } from './components/PWAInstallButton';
import { usePWAInstall } from './hooks/usePWAInstall';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import {
  playRideAlertSound,
  publishDispatchEvent,
  showBrowserRideNotification,
  subscribeDispatchEvents,
} from './utils/broadcast';

const STORAGE_KEY = 'apnasafar_state_v1';
const MAPS_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined) ?? '';

function isValidCoord(val: unknown): val is number {
  return typeof val === 'number' && Number.isFinite(val);
}

function loadDatabase(): AppDatabase {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AppDatabase;
      if (parsed && Array.isArray(parsed.drivers) && Array.isArray(parsed.rides)) {
        // Migrate old Patna seed stops to Darbhanga hubs while preserving user's custom stops
        const hasOldPatnaSeeds =
          Array.isArray(parsed.locations) &&
          parsed.locations.some(
            (loc) =>
              !loc.isCustom &&
              (loc.id === 'railway-station' || loc.id === 'town-hall' || loc.id === 'sabzi-mandi')
          );

        const customSaved = Array.isArray(parsed.locations)
          ? parsed.locations.filter((loc) => loc.isCustom && isValidCoord(loc.lat) && isValidCoord(loc.lng))
          : [];

        const migratedLocations: LocationNode[] = hasOldPatnaSeeds
          ? [...LOCATION_NODES, ...customSaved]
          : Array.isArray(parsed.locations) && parsed.locations.length >= 2
          ? parsed.locations.map((loc, idx) => {
              if (isValidCoord(loc.lat) && isValidCoord(loc.lng)) return loc;
              const seedMatch = LOCATION_NODES.find((s) => s.id === loc.id);
              if (seedMatch) {
                return { ...loc, lat: seedMatch.lat, lng: seedMatch.lng };
              }
              const offsetLat = ((idx % 4) - 1.5) * 0.008;
              const offsetLng = (Math.floor(idx / 4) - 0.5) * 0.012;
              return {
                ...loc,
                lat: DEFAULT_MAP_CENTER.lat + offsetLat,
                lng: DEFAULT_MAP_CENTER.lng + offsetLng,
              };
            })
          : LOCATION_NODES;

        const migratedDrivers: Driver[] = parsed.drivers.map((drv, idx) => {
          const seedMatch = INITIAL_DRIVERS[idx] ?? INITIAL_DRIVERS[0];
          const bankAccount =
            drv.bankAccount ?? (drv.id === seedMatch?.id ? seedMatch.bankAccount : undefined);
          if (hasOldPatnaSeeds || !isValidCoord(drv.lat) || !isValidCoord(drv.lng)) {
            return {
              ...drv,
              lat: seedMatch.lat,
              lng: seedMatch.lng,
              vehicleNumber: drv.vehicleNumber.replace(/^BR 01/, 'BR 07'),
              bankAccount,
            };
          }
          return {
            ...drv,
            bankAccount,
          };
        });

        const migratedTransactions: Transaction[] = Array.isArray(parsed.transactions)
          ? parsed.transactions.map((tx) => {
              const split = calculatePaymentSplit(tx.amount);
              const drv = migratedDrivers.find((d) => d.id === tx.driverId);
              const ownerAcc = parsed.ownerBankAccount;
              return {
                ...tx,
                commissionAmount: tx.commissionAmount ?? split.commission,
                driverPayoutAmount: tx.driverPayoutAmount ?? split.driverPayout,
                payoutStatus: tx.payoutStatus ?? (drv?.bankAccount ? 'settled' : 'pending_bank'),
                payoutAccountLast4:
                  tx.payoutAccountLast4 ?? drv?.bankAccount?.accountNumber.slice(-4),
                payoutBankName: tx.payoutBankName ?? drv?.bankAccount?.bankName,
                ownerPayoutStatus: tx.ownerPayoutStatus ?? (ownerAcc ? 'settled' : 'pending_bank'),
                ownerPayoutAccountLast4:
                  tx.ownerPayoutAccountLast4 ?? ownerAcc?.accountNumber.slice(-4),
                ownerPayoutBankName: tx.ownerPayoutBankName ?? ownerAcc?.bankName,
              };
            })
          : [];

        return {
          ...parsed,
          locations: migratedLocations,
          drivers: migratedDrivers,
          transactions: migratedTransactions,
          fareRates: parsed.fareRates ?? DEFAULT_FARE_RATES,
        };
      }
    }
  } catch {
    // Fallback to initial seed data if localStorage is unavailable or malformed
  }
  return buildInitialSeedDatabase();
}

export default function App() {
  const [db, setDb] = useState<AppDatabase>(loadDatabase);
  const [passengerTab, setPassengerTab] = useState<'book' | 'history'>('book');
  const [driverTab, setDriverTab] = useState<'drive' | 'ledger'>('drive');
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [showInstallModal, setShowInstallModal] = useState(false);
  const [quotaExceeded, setQuotaExceeded] = useState(false);

  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const isOnline = useOnlineStatus();

  const handleTriggerInstall = async () => {
    if (isInstalled) return;
    if (isInstallable) {
      const accepted = await install();
      if (accepted) {
        notify(language === 'hi' ? 'ऐप इंस्टॉल हो गया!' : 'App installed successfully!');
      }
      return;
    }
    setShowInstallModal(true);
  };

  const language: Language = db.language;
  const t = getTranslation(language);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
    } catch {
      // Ignore storage quota errors
    }
  }, [db]);

  // Subtle toast auto-clear
  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  // Listen for global Google Maps quota exhaustion events
  useEffect(() => {
    const handleQuota = () => setQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handleQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', handleQuota);
  }, []);

  // Cross-tab real-time sync via storage + BroadcastChannel for multi-driver alerts
  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY && event.newValue) {
        setDb(loadDatabase());
      }
    };
    window.addEventListener('storage', handleStorage);
    const unsubscribe = subscribeDispatchEvents((payload) => {
      if (payload.type === 'RIDE_BROADCAST') {
        playRideAlertSound();
        showBrowserRideNotification(payload.title, payload.body);
        setToastMessage(payload.body);
      } else if (payload.type === 'RIDE_ACCEPTED' && payload.driverName) {
        setToastMessage(payload.body);
      }
    });
    return () => {
      window.removeEventListener('storage', handleStorage);
      unsubscribe();
    };
  }, []);

  const notify = (msg: string) => setToastMessage(msg);

  const currentUser: User | null = useMemo(
    () => db.users.find((u) => u.id === db.currentUserId) ?? null,
    [db.users, db.currentUserId]
  );

  const activeDriverProfile: Driver = useMemo(
    () => db.drivers.find((d) => d.id === db.activeDriverProfileId) ?? db.drivers[0],
    [db.drivers, db.activeDriverProfileId]
  );

  const activePassengerRide: Ride | null = useMemo(
    () =>
      db.rides.find(
        (r) => r.status === 'searching' || r.status === 'accepted' || r.status === 'ongoing'
      ) ?? null,
    [db.rides]
  );

  // Language switch
  const handleToggleLanguage = (lang: Language) => {
    setDb((prev) => ({ ...prev, language: lang }));
  };

  // Auth completion (supports Mobile Number, Gmail, or both)
  const handleCompleteLogin = ({
    name,
    phone,
    email,
    role,
  }: {
    name: string;
    phone: string;
    email?: string;
    role: UserRole;
  }) => {
    const newId = `usr-${Date.now()}`;
    const newUser: User = {
      id: newId,
      name,
      phone,
      email,
      role,
      createdAt: new Date().toISOString(),
    };
    setDb((prev) => ({
      ...prev,
      users: [...prev.users, newUser],
      currentUserId: newId,
    }));
    setPassengerTab('book');
    setDriverTab('drive');
    notify(
      language === 'hi'
        ? `स्वागत है, ${name}!`
        : `Welcome, ${name}!`
    );
  };

  const handleLogout = () => {
    setDb((prev) => ({ ...prev, currentUserId: null }));
  };

  // Seamless Role Switching (Passenger <-> Driver) for effortless testing
  const handleSwitchRole = () => {
    if (!currentUser) return;
    const nextRole: UserRole = currentUser.role === 'passenger' ? 'driver' : 'passenger';
    setDb((prev) => ({
      ...prev,
      users: prev.users.map((u) =>
        u.id === currentUser.id ? { ...u, role: nextRole } : u
      ),
    }));
    notify(
      nextRole === 'driver'
        ? language === 'hi'
          ? 'ड्राइवर मोड चालू हुआ'
          : 'Switched to Driver Mode'
        : language === 'hi'
        ? 'यात्री मोड चालू हुआ'
        : 'Switched to Passenger Mode'
    );
  };

  // Custom Location / Adda CRUD handlers
  const handleAddLocation = (payload: {
    name: string;
    landmark: string;
    lat?: number;
    lng?: number;
    placeId?: string;
  }): string => {
    const newId = `loc-${Date.now()}`;
    const existingCount = db.locations.length;
    // If user didn't pick a map spot or Google Place, place cleanly near city center
    const angle = existingCount * 1.1;
    const autoLat = DEFAULT_MAP_CENTER.lat + Math.sin(angle) * 0.012;
    const autoLng = DEFAULT_MAP_CENTER.lng + Math.cos(angle) * 0.015;
    const newNode: LocationNode = {
      id: newId,
      nameEn: payload.name,
      nameHi: payload.name,
      landmarkEn: payload.landmark,
      landmarkHi: payload.landmark,
      lat: payload.lat ?? autoLat,
      lng: payload.lng ?? autoLng,
      isCustom: true,
      placeId: payload.placeId,
    };

    setDb((prev) => ({
      ...prev,
      locations: [...prev.locations, newNode],
    }));
    notify(t.stopAddedToast);
    return newId;
  };

  const handleEnsureVillageLocation = (village: DarbhangaVillage): string => {
    const existing = db.locations.find((loc) => loc.id === village.id);
    if (existing) return existing.id;

    const newNode = villageToLocationNode(village);
    setDb((prev) => {
      if (prev.locations.some((loc) => loc.id === village.id)) return prev;
      return {
        ...prev,
        locations: [...prev.locations, newNode],
      };
    });
    return newNode.id;
  };

  const handleUpdateLocation = (id: string, name: string, landmark: string) => {
    setDb((prev) => ({
      ...prev,
      locations: prev.locations.map((loc) =>
        loc.id === id
          ? { ...loc, nameEn: name, nameHi: name, landmarkEn: landmark, landmarkHi: landmark }
          : loc
      ),
    }));
    notify(t.stopUpdatedToast);
  };

  const handleDeleteLocation = (id: string) => {
    setDb((prev) => {
      if (prev.locations.length <= 2) return prev;
      return {
        ...prev,
        locations: prev.locations.filter((loc) => loc.id !== id),
      };
    });
    notify(t.stopDeletedToast);
  };

  const handleResetLocations = () => {
    setDb((prev) => ({
      ...prev,
      locations: LOCATION_NODES,
    }));
    notify(t.stopsResetToast);
  };

  // Passenger books a ride -> Broadcast alert to ALL free online drivers
  const handleBookRide = (payload: {
    pickupId: string;
    dropId: string;
    vehicleType: VehicleType;
    paymentMode: PaymentMode;
    distanceKm: number;
    fareAmount: number;
  }) => {
    if (!currentUser) return;
    const pickup = db.locations.find((n) => n.id === payload.pickupId) ?? db.locations[0];
    const drop = db.locations.find((n) => n.id === payload.dropId) ?? db.locations[1] ?? db.locations[0];

    const freeDrivers = db.drivers.filter(
      (d) => getDriverAvailability(d, db.rides) === 'available'
    );
    const nowIso = new Date().toISOString();

    const newRide: Ride = {
      id: `ride-${Date.now()}`,
      passengerId: currentUser.id,
      passengerName: currentUser.name,
      passengerPhone: currentUser.phone,
      driverId: null,
      driverName: null,
      driverPhone: null,
      vehicleType: payload.vehicleType,
      vehicleNumber: null,
      pickupId: pickup.id,
      pickupNameEn: pickup.nameEn,
      pickupNameHi: pickup.nameHi,
      dropId: drop.id,
      dropNameEn: drop.nameEn,
      dropNameHi: drop.nameHi,
      distanceKm: payload.distanceKm,
      fareAmount: payload.fareAmount,
      otp: generateOtp(),
      status: 'searching',
      paymentMode: payload.paymentMode,
      createdAt: nowIso,
      broadcastedDriverIds: freeDrivers.map((d) => d.id),
      declinedDriverIds: [],
      broadcastedAt: nowIso,
    };

    setDb((prev) => ({
      ...prev,
      rides: [newRide, ...prev.rides],
    }));

    const split = calculatePaymentSplit(payload.fareAmount);
    const routeText =
      language === 'hi'
        ? `${pickup.nameHi} → ${drop.nameHi}`
        : `${pickup.nameEn} → ${drop.nameEn}`;
    const alertTitle = language === 'hi' ? 'नई राइड अलर्ट — अपना सफर' : 'New Ride Alert — ApnaSafar';
    const alertBody =
      language === 'hi'
        ? `${routeText} · ₹${payload.fareAmount} (बैंक ₹${split.driverPayout})`
        : `${routeText} · ₹${payload.fareAmount} (Bank ₹${split.driverPayout})`;

    if (freeDrivers.length > 0) {
      playRideAlertSound();
      showBrowserRideNotification(alertTitle, alertBody);
      publishDispatchEvent({
        type: 'RIDE_BROADCAST',
        rideId: newRide.id,
        title: alertTitle,
        body: alertBody,
        notifiedCount: freeDrivers.length,
        timestamp: Date.now(),
      });
      notify(t.broadcastSentToast.replace('{count}', String(freeDrivers.length)));
    } else {
      notify(t.broadcastNoFreeDrivers);
    }
  };

  // Helper to atomically assign the first accepting free driver to a searching ride
  const assignDriverToRide = (rideId: string, preferredDriverId?: string): Driver | null => {
    const targetRideNow = db.rides.find((r) => r.id === rideId);
    if (!targetRideNow || targetRideNow.status !== 'searching') return null;

    const chosenNow =
      db.drivers.find(
        (d) => d.id === preferredDriverId && getDriverAvailability(d, db.rides) === 'available'
      ) ??
      db.drivers.find(
        (d) =>
          d.vehicleType === targetRideNow.vehicleType &&
          getDriverAvailability(d, db.rides) === 'available'
      ) ??
      db.drivers.find((d) => getDriverAvailability(d, db.rides) === 'available') ??
      db.drivers.find((d) => d.id === preferredDriverId) ??
      db.drivers[0];

    if (!chosenNow) return null;

    setDb((prev) => {
      const targetRide = prev.rides.find((r) => r.id === rideId);
      if (!targetRide || targetRide.status !== 'searching') return prev;
      const chosenDriver = prev.drivers.find((d) => d.id === chosenNow.id) ?? chosenNow;

      return {
        ...prev,
        activeDriverProfileId: preferredDriverId ? chosenDriver.id : prev.activeDriverProfileId,
        rides: prev.rides.map((r) =>
          r.id === rideId
            ? {
                ...r,
                status: 'accepted',
                driverId: chosenDriver.id,
                driverName: chosenDriver.name,
                driverPhone: chosenDriver.phone,
                vehicleNumber: chosenDriver.vehicleNumber,
              }
            : r
        ),
      };
    });

    return chosenNow;
  };

  const handleSimulateDriverAccept = (rideId: string) => {
    const accepted = assignDriverToRide(rideId);
    if (!accepted) {
      notify(t.alreadyTakenToast);
      return;
    }
    notify(t.acceptedLockedToast.replace('{name}', accepted.name));
  };

  const handleDriverAcceptRide = (rideId: string, driverId?: string) => {
    const targetId = driverId ?? activeDriverProfile.id;
    const accepted = assignDriverToRide(rideId, targetId);
    if (!accepted) {
      notify(t.alreadyTakenToast);
      return;
    }
    const lockedMsg = t.acceptedLockedToast.replace('{name}', accepted.name);
    publishDispatchEvent({
      type: 'RIDE_ACCEPTED',
      rideId,
      title: t.brand,
      body: lockedMsg,
      driverName: accepted.name,
      timestamp: Date.now(),
    });
    notify(lockedMsg);
  };

  const handleDriverDeclineRide = (rideId: string, driverId?: string) => {
    const decliningId = driverId ?? activeDriverProfile.id;
    setDb((prev) => ({
      ...prev,
      rides: prev.rides.map((r) => {
        if (r.id !== rideId || r.status !== 'searching') return r;
        const declined = r.declinedDriverIds ?? [];
        if (declined.includes(decliningId)) return r;
        return {
          ...r,
          declinedDriverIds: [...declined, decliningId],
        };
      }),
    }));
    publishDispatchEvent({
      type: 'RIDE_DECLINED',
      rideId,
      title: t.brand,
      body: t.driverPassedToast,
      timestamp: Date.now(),
    });
    notify(t.driverPassedToast);
  };

  const handleCancelRide = (rideId: string) => {
    setDb((prev) => ({
      ...prev,
      rides: prev.rides.map((r) => (r.id === rideId ? { ...r, status: 'cancelled' } : r)),
    }));
    notify(language === 'hi' ? 'राइड रद्द कर दी गई' : 'Ride cancelled');
  };

  const handleStartRideWithOtp = (rideId: string, enteredOtp: string): boolean => {
    const ride = db.rides.find((r) => r.id === rideId);
    if (!ride || ride.otp !== enteredOtp) return false;

    setDb((prev) => ({
      ...prev,
      rides: prev.rides.map((r) => (r.id === rideId ? { ...r, status: 'ongoing' } : r)),
    }));
    notify(language === 'hi' ? 'OTP सही है! सफर शुरू हुआ।' : 'OTP verified! Trip started.');
    return true;
  };

  // Complete ride and atomically record Transaction with 20% Owner / 80% Driver bank payout
  const completeRideAndRecordTransaction = (
    rideId: string,
    overrideMode?: PaymentMode,
    rating?: number
  ): {
    total: number;
    commission: number;
    driverPayout: number;
    bankLabel?: string;
    ownerBankLabel?: string;
  } | null => {
    const ride = db.rides.find((r) => r.id === rideId);
    if (!ride || ride.status === 'completed') return null;

    const assignedDriverId = ride.driverId ?? db.activeDriverProfileId;
    const assignedDriver = db.drivers.find((d) => d.id === assignedDriverId);
    const split = calculatePaymentSplit(ride.fareAmount);
    const hasBank = Boolean(assignedDriver?.bankAccount);
    const bankLabel = assignedDriver?.bankAccount
      ? `${assignedDriver.bankAccount.bankName} ${maskAccountNumber(
          assignedDriver.bankAccount.accountNumber
        )}`
      : undefined;
    const hasOwnerBank = Boolean(db.ownerBankAccount);
    const ownerBankLabel = db.ownerBankAccount
      ? `${db.ownerBankAccount.bankName} ${maskAccountNumber(db.ownerBankAccount.accountNumber)}`
      : undefined;

    const completedAt = new Date().toISOString();
    setDb((prev) => {
      const target = prev.rides.find((r) => r.id === rideId);
      if (!target || target.status === 'completed') return prev;
      const finalMode = overrideMode ?? target.paymentMode;
      const driverId = target.driverId ?? prev.activeDriverProfileId;
      const driver = prev.drivers.find((d) => d.id === driverId);
      const ownerAcc = prev.ownerBankAccount;
      const txSplit = calculatePaymentSplit(target.fareAmount);

      const updatedRides: Ride[] = prev.rides.map((r) =>
        r.id === rideId
          ? {
              ...r,
              status: 'completed',
              paymentMode: finalMode,
              completedAt,
              rating: rating ?? r.rating,
            }
          : r
      );

      const newTxn: Transaction = {
        id: `txn-${Date.now()}`,
        rideId: target.id,
        driverId,
        amount: target.fareAmount,
        commissionAmount: txSplit.commission,
        driverPayoutAmount: txSplit.driverPayout,
        payoutStatus: driver?.bankAccount ? 'settled' : 'pending_bank',
        payoutAccountLast4: driver?.bankAccount?.accountNumber.slice(-4),
        payoutBankName: driver?.bankAccount?.bankName,
        ownerPayoutStatus: ownerAcc ? 'settled' : 'pending_bank',
        ownerPayoutAccountLast4: ownerAcc?.accountNumber.slice(-4),
        ownerPayoutBankName: ownerAcc?.bankName,
        paymentMode: finalMode,
        routeEn: `${target.pickupNameEn} → ${target.dropNameEn}`,
        routeHi: `${target.pickupNameHi} → ${target.dropNameHi}`,
        distanceKm: target.distanceKm,
        vehicleType: target.vehicleType,
        timestamp: completedAt,
      };

      const updatedDrivers = prev.drivers.map((d) =>
        d.id === driverId
          ? { ...d, totalCompletedTrips: d.totalCompletedTrips + 1 }
          : d
      );

      return {
        ...prev,
        rides: updatedRides,
        transactions: [newTxn, ...prev.transactions],
        drivers: updatedDrivers,
      };
    });

    return {
      total: split.total,
      commission: split.commission,
      driverPayout: split.driverPayout,
      bankLabel: hasBank ? bankLabel : undefined,
      ownerBankLabel: hasOwnerBank ? ownerBankLabel : undefined,
    };
  };

  const handlePassengerCompleteRide = (rideId: string, rating?: number) => {
    const res = completeRideAndRecordTransaction(rideId, undefined, rating);
    if (!res) return;
    notify(
      language === 'hi'
        ? `₹${res.commission} (20%) ${res.ownerBankLabel ? 'ऑनर बैंक' : 'ऑनर बाकी'} · ₹${res.driverPayout} (80%) ${res.bankLabel ? 'ड्राइवर बैंक' : 'ड्राइवर बाकी'}`
        : `₹${res.commission} (20%) ${res.ownerBankLabel ? 'to Owner Bank' : 'Owner Pending'} · ₹${res.driverPayout} (80%) ${res.bankLabel ? 'to Driver Bank' : 'Driver Pending'}`
    );
  };

  const handleDriverEndRide = (rideId: string, paymentMode: PaymentMode) => {
    const res = completeRideAndRecordTransaction(rideId, paymentMode);
    if (!res) return;
    notify(
      language === 'hi'
        ? `₹${res.commission} (20%) ${res.ownerBankLabel ? 'ऑनर बैंक में जमा' : 'ऑनर बैंक बाकी'} · ₹${res.driverPayout} (80%) ${res.bankLabel ? 'ड्राइवर बैंक में जमा!' : 'बैंक जोड़ें'}`
        : `₹${res.commission} (20%) ${res.ownerBankLabel ? 'to Owner Bank' : 'Owner Pending'} · ₹${res.driverPayout} (80%) ${res.bankLabel ? 'to Driver Bank!' : 'Add Driver Bank'}`
    );
  };

  const handleRateRide = (rideId: string, rating: number) => {
    setDb((prev) => ({
      ...prev,
      rides: prev.rides.map((r) => (r.id === rideId ? { ...r, rating } : r)),
    }));
  };

  const handleToggleDriverOnline = () => {
    setDb((prev) => {
      const nextOnline = !prev.drivers.find((d) => d.id === prev.activeDriverProfileId)?.isOnline;
      return {
        ...prev,
        drivers: prev.drivers.map((d) =>
          d.id === prev.activeDriverProfileId ? { ...d, isOnline: nextOnline } : d
        ),
      };
    });
  };

  const handleAddDriver = (payload: DriverFormPayload) => {
    const newId = `drv-${Date.now()}`;
    setDb((prev) => {
      const angle = prev.drivers.length * 1.15;
      const radiusLat = 0.008 + (prev.drivers.length % 3) * 0.004;
      const radiusLng = 0.01 + (prev.drivers.length % 3) * 0.004;
      const newDriver: Driver = {
        id: newId,
        name: payload.name,
        phone: payload.phone,
        email: payload.email,
        address: payload.address,
        licenseNumber: payload.licenseNumber,
        vehicleType: payload.vehicleType,
        vehicleNumber: payload.vehicleNumber,
        rating: 5.0,
        isOnline: true,
        lat: DEFAULT_MAP_CENTER.lat + Math.sin(angle) * radiusLat,
        lng: DEFAULT_MAP_CENTER.lng + Math.cos(angle) * radiusLng,
        avatarUrl: DRIVER_AVATAR_URL,
        totalCompletedTrips: 0,
        isCustom: true,
      };
      return {
        ...prev,
        drivers: [...prev.drivers, newDriver],
      };
    });
    notify(t.driverAddedToast);
  };

  const handleUpdateDriver = (id: string, updates: DriverFormPayload) => {
    setDb((prev) => ({
      ...prev,
      drivers: prev.drivers.map((d) => (d.id === id ? { ...d, ...updates } : d)),
    }));
    notify(t.driverUpdatedToast);
  };

  const handleToggleDriverOnlineById = (id: string) => {
    setDb((prev) => ({
      ...prev,
      drivers: prev.drivers.map((d) => (d.id === id ? { ...d, isOnline: !d.isOnline } : d)),
    }));
  };

  const handleSelectActiveDriver = (id: string) => {
    setDb((prev) => {
      if (!prev.drivers.some((d) => d.id === id)) return prev;
      return {
        ...prev,
        activeDriverProfileId: id,
      };
    });
    notify(t.driverSwitchedToast);
  };

  const handleDeleteDriver = (id: string) => {
    setDb((prev) => {
      if (prev.drivers.length <= 1) return prev;
      const remaining = prev.drivers.filter((d) => d.id !== id);
      const nextActiveId =
        prev.activeDriverProfileId === id ? remaining[0].id : prev.activeDriverProfileId;
      return {
        ...prev,
        drivers: remaining,
        activeDriverProfileId: nextActiveId,
      };
    });
    notify(t.driverDeletedToast);
  };

  const handleSaveBankAccount = (driverId: string, bankAccount: BankAccount) => {
    const last4 = bankAccount.accountNumber.slice(-4);
    setDb((prev) => ({
      ...prev,
      drivers: prev.drivers.map((d) => (d.id === driverId ? { ...d, bankAccount } : d)),
      // Automatically settle pending 80% payouts for this driver once bank is linked
      transactions: prev.transactions.map((tx) =>
        tx.driverId === driverId && tx.payoutStatus === 'pending_bank'
          ? {
              ...tx,
              payoutStatus: 'settled',
              payoutAccountLast4: last4,
              payoutBankName: bankAccount.bankName,
            }
          : tx
      ),
    }));
    notify(t.bankSavedToast);
  };

  const handleRemoveBankAccount = (driverId: string) => {
    setDb((prev) => ({
      ...prev,
      drivers: prev.drivers.map((d) =>
        d.id === driverId ? { ...d, bankAccount: undefined } : d
      ),
    }));
    notify(t.bankRemovedToast);
  };

  const handleSettlePendingPayouts = (driverId: string) => {
    const drv = db.drivers.find((d) => d.id === driverId);
    if (!drv?.bankAccount) return;
    const last4 = drv.bankAccount.accountNumber.slice(-4);
    setDb((prev) => ({
      ...prev,
      transactions: prev.transactions.map((tx) =>
        tx.driverId === driverId && tx.payoutStatus === 'pending_bank'
          ? {
              ...tx,
              payoutStatus: 'settled',
              payoutAccountLast4: last4,
              payoutBankName: drv.bankAccount?.bankName,
            }
          : tx
      ),
    }));
    notify(t.settlePendingToast);
  };

  const handleSaveOwnerBankAccount = (bankAccount: BankAccount) => {
    const last4 = bankAccount.accountNumber.slice(-4);
    setDb((prev) => ({
      ...prev,
      ownerBankAccount: bankAccount,
      transactions: prev.transactions.map((tx) =>
        tx.ownerPayoutStatus !== 'settled'
          ? {
              ...tx,
              ownerPayoutStatus: 'settled',
              ownerPayoutAccountLast4: last4,
              ownerPayoutBankName: bankAccount.bankName,
            }
          : tx
      ),
    }));
    notify(t.ownerBankSavedToast);
  };

  const handleRemoveOwnerBankAccount = () => {
    setDb((prev) => ({
      ...prev,
      ownerBankAccount: undefined,
    }));
    notify(t.ownerBankRemovedToast);
  };

  const handleSettlePendingOwnerPayouts = () => {
    const ownerAcc = db.ownerBankAccount;
    if (!ownerAcc) return;
    const last4 = ownerAcc.accountNumber.slice(-4);
    setDb((prev) => ({
      ...prev,
      transactions: prev.transactions.map((tx) =>
        tx.ownerPayoutStatus !== 'settled'
          ? {
              ...tx,
              ownerPayoutStatus: 'settled',
              ownerPayoutAccountLast4: last4,
              ownerPayoutBankName: ownerAcc.bankName,
            }
          : tx
      ),
    }));
    notify(t.ownerSettlePendingToast);
  };

  const handleSaveFareRates = (rates: FareRateMap) => {
    setDb((prev) => ({
      ...prev,
      fareRates: rates,
    }));
    notify(t.faresSavedToast);
  };

  const handleResetFareRates = () => {
    setDb((prev) => ({
      ...prev,
      fareRates: DEFAULT_FARE_RATES,
    }));
    notify(t.faresResetToast);
  };

  const handleCreateSampleRequest = () => {
    const locs = db.locations.length >= 2 ? db.locations : LOCATION_NODES;
    const pickupIdx = Math.floor(Math.random() * locs.length);
    let dropIdx = Math.floor(Math.random() * locs.length);
    if (dropIdx === pickupIdx) dropIdx = (pickupIdx + 1) % locs.length;
    const pickup = locs[pickupIdx];
    const drop = locs[dropIdx];
    const dist = calculateDistanceKm(pickup, drop);
    const fare = calculateFare(activeDriverProfile.vehicleType, dist, db.fareRates);
    const sampleNames = ['Ravi Kumar', 'Pooja Devi', 'Sanjay Prasad', 'Anjali Kumari'];
    const name = sampleNames[Math.floor(Math.random() * sampleNames.length)];

    const freeDrivers = db.drivers.filter(
      (d) => getDriverAvailability(d, db.rides) === 'available'
    );
    const nowIso = new Date().toISOString();

    const newRide: Ride = {
      id: `ride-req-${Date.now()}`,
      passengerId: 'usr-sample',
      passengerName: name,
      passengerPhone: '98350 22419',
      driverId: null,
      driverName: null,
      driverPhone: null,
      vehicleType: activeDriverProfile.vehicleType,
      vehicleNumber: null,
      pickupId: pickup.id,
      pickupNameEn: pickup.nameEn,
      pickupNameHi: pickup.nameHi,
      dropId: drop.id,
      dropNameEn: drop.nameEn,
      dropNameHi: drop.nameHi,
      distanceKm: dist,
      fareAmount: fare,
      otp: generateOtp(),
      status: 'searching',
      paymentMode: Math.random() > 0.5 ? 'upi' : 'cash',
      createdAt: nowIso,
      broadcastedDriverIds: freeDrivers.map((d) => d.id),
      declinedDriverIds: [],
      broadcastedAt: nowIso,
    };

    setDb((prev) => ({
      ...prev,
      rides: [newRide, ...prev.rides],
    }));

    const split = calculatePaymentSplit(fare);
    const routeText =
      language === 'hi'
        ? `${pickup.nameHi} → ${drop.nameHi}`
        : `${pickup.nameEn} → ${drop.nameEn}`;
    const alertTitle = language === 'hi' ? 'नई राइड अलर्ट — अपना सफर' : 'New Ride Alert — ApnaSafar';
    const alertBody =
      language === 'hi'
        ? `${routeText} · ₹${fare} (बैंक ₹${split.driverPayout})`
        : `${routeText} · ₹${fare} (Bank ₹${split.driverPayout})`;

    if (freeDrivers.length > 0) {
      playRideAlertSound();
      showBrowserRideNotification(alertTitle, alertBody);
      publishDispatchEvent({
        type: 'RIDE_BROADCAST',
        rideId: newRide.id,
        title: alertTitle,
        body: alertBody,
        notifiedCount: freeDrivers.length,
        timestamp: Date.now(),
      });
      notify(t.broadcastSentToast.replace('{count}', String(freeDrivers.length)));
    } else {
      notify(t.broadcastNoFreeDrivers);
    }
  };

  const handleResetDemoData = () => {
    const fresh = buildInitialSeedDatabase();
    setDb({
      ...fresh,
      currentUserId: currentUser?.id ?? null,
      users: currentUser ? [...fresh.users, currentUser] : fresh.users,
      language,
    });
    notify(language === 'hi' ? 'डेमो डेटा रीसेट हो गया' : 'Demo data reset');
  };

  const quotaBanner = quotaExceeded ? (
    <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
      <span>
        Google Maps Platform quota reached. If you are the app owner, visit{' '}
        <a
          href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
          target="_blank"
          rel="noopener noreferrer"
          className="underline font-semibold text-amber-950 hover:text-amber-800"
        >
          maps developer site
        </a>{' '}
        for instructions to update your account.
      </span>
    </div>
  ) : null;

  if (!currentUser) {
    return (
      <>
        {quotaBanner}
        <AuthScreen
          language={language}
          onToggleLanguage={handleToggleLanguage}
          onCompleteLogin={handleCompleteLogin}
          isInstallable={isInstallable}
          isInstalled={isInstalled}
          onTriggerInstall={handleTriggerInstall}
        />
        {showInstallModal && (
          <InstallGuideModal
            language={language}
            isIOS={isIOS}
            isInstallable={isInstallable}
            onInstall={install}
            onClose={() => setShowInstallModal(false)}
          />
        )}
      </>
    );
  }

  const isPassenger = currentUser.role === 'passenger';

  const workspaceContent = (
    <div className="min-h-screen bg-[#F4F6FA] flex flex-col pb-20 lg:pb-10">
      {quotaBanner}
      {/* Clean 3-Zone Top Navigation Bar */}
      <header className="sticky top-0 z-30 w-full bg-[#0B1F3A] text-white border-b border-[#1D4173]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 h-16 flex items-center justify-between gap-4 lg:gap-8">
          {/* Zone 1: Single wordmark (tap to install when not yet installed) */}
          <button
            type="button"
            onClick={() => {
              if (!isInstalled) {
                handleTriggerInstall();
              } else if (isPassenger) {
                setPassengerTab('book');
              } else {
                setDriverTab('drive');
              }
            }}
            className="flex items-center gap-2 text-lg font-extrabold tracking-tight text-white whitespace-nowrap shrink-0 hover:opacity-90"
            title={
              !isInstalled
                ? language === 'hi'
                  ? 'ऐप इंस्टॉल करने के लिए टैप करें'
                  : 'Tap to install app'
                : undefined
            }
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FACC15] text-[#0B1F3A] text-base font-extrabold">
              A
            </span>
            <span>{t.brand}</span>
          </button>

          {/* Zone 2: Desktop single-line nav links */}
          <nav className="hidden lg:flex items-center gap-8 text-sm font-semibold">
            {isPassenger ? (
              <>
                <button
                  type="button"
                  onClick={() => setPassengerTab('book')}
                  className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                    passengerTab === 'book'
                      ? 'border-[#FACC15] text-[#FACC15]'
                      : 'border-transparent text-slate-200 hover:text-white'
                  }`}
                >
                  {t.navBookRide}
                </button>
                <button
                  type="button"
                  onClick={() => setPassengerTab('history')}
                  className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                    passengerTab === 'history'
                      ? 'border-[#FACC15] text-[#FACC15]'
                      : 'border-transparent text-slate-200 hover:text-white'
                  }`}
                >
                  {t.navHistory}
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setDriverTab('drive')}
                  className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                    driverTab === 'drive'
                      ? 'border-[#FACC15] text-[#FACC15]'
                      : 'border-transparent text-slate-200 hover:text-white'
                  }`}
                >
                  {t.navDrive}
                </button>
                <button
                  type="button"
                  onClick={() => setDriverTab('ledger')}
                  className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                    driverTab === 'ledger'
                      ? 'border-[#FACC15] text-[#FACC15]'
                      : 'border-transparent text-slate-200 hover:text-white'
                  }`}
                >
                  {t.navLedger}
                </button>
              </>
            )}
          </nav>

          {/* Zone 3: Single primary action (Switch Role) */}
          <button
            type="button"
            onClick={handleSwitchRole}
            className="min-h-[40px] inline-flex items-center gap-2 rounded-lg bg-[#FACC15] hover:bg-[#EAB308] px-3.5 sm:px-4 text-xs sm:text-sm font-extrabold text-[#0B1F3A] transition-colors whitespace-nowrap shrink-0"
          >
            <ArrowLeftRight className="w-4 h-4" />
            <span>{isPassenger ? t.switchToDriver : t.switchToPassenger}</span>
          </button>
        </div>
      </header>

      {/* Secondary quiet workspace utility bar (below header) */}
      <div className="bg-white border-b border-slate-200">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 h-11 flex items-center justify-between gap-4 text-xs">
          <p className="text-slate-600 truncate">
            <span className="font-bold text-[#0B1F3A]">{currentUser.name}</span>
            <span className="mx-1.5 text-slate-300">·</span>
            <span>{isPassenger ? t.rolePassengerTitle : t.roleDriverTitle}</span>
            {(currentUser.phone || currentUser.email) && (
              <span className="hidden md:inline text-slate-500">
                {' · '}
                {currentUser.phone ? `+91 ${currentUser.phone}` : ''}
                {currentUser.phone && currentUser.email ? ' / ' : ''}
                {currentUser.email ?? ''}
              </span>
            )}
          </p>

          <div className="flex items-center gap-3 shrink-0">
            {!isInstalled && (
              <>
                <PWAInstallButton
                  language={language}
                  isInstallable={isInstallable}
                  isInstalled={isInstalled}
                  onTriggerInstall={handleTriggerInstall}
                  variant="bar"
                />
                <span className="h-3.5 w-px bg-slate-200" aria-hidden="true" />
              </>
            )}
            <button
              type="button"
              onClick={() => handleToggleLanguage(language === 'en' ? 'hi' : 'en')}
              className="inline-flex items-center gap-1.5 font-bold text-[#0B1F3A] hover:underline whitespace-nowrap"
            >
              <Languages className="w-3.5 h-3.5" />
              {language === 'en' ? 'हिंदी में देखें' : 'English'}
            </button>
            <span className="h-3.5 w-px bg-slate-200" aria-hidden="true" />
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1 font-semibold text-slate-600 hover:text-red-600 whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t.logout}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <main className="flex-1 mx-auto w-full max-w-7xl px-4 sm:px-6 py-5 sm:py-6">
        {isPassenger ? (
          <PassengerView
            language={language}
            activeTab={passengerTab}
            currentUser={currentUser}
            locations={db.locations}
            drivers={db.drivers}
            rides={db.rides}
            activeRide={activePassengerRide}
            ownerBankAccount={db.ownerBankAccount}
            fareRates={db.fareRates}
            onSaveFareRates={handleSaveFareRates}
            onResetFareRates={handleResetFareRates}
            onAddLocation={handleAddLocation}
            onEnsureVillageLocation={handleEnsureVillageLocation}
            onUpdateLocation={handleUpdateLocation}
            onDeleteLocation={handleDeleteLocation}
            onResetLocations={handleResetLocations}
            onBookRide={handleBookRide}
            onSimulateDriverAccept={handleSimulateDriverAccept}
            onCancelRide={handleCancelRide}
            onCompleteRide={handlePassengerCompleteRide}
            onRateRide={handleRateRide}
            onSwitchToDriver={handleSwitchRole}
            onGoToBookTab={() => setPassengerTab('book')}
            onNotify={notify}
          />
        ) : (
          <DriverView
            language={language}
            activeTab={driverTab}
            driverProfile={activeDriverProfile}
            drivers={db.drivers}
            rides={db.rides}
            transactions={db.transactions}
            onToggleOnline={handleToggleDriverOnline}
            onAddDriver={handleAddDriver}
            onUpdateDriver={handleUpdateDriver}
            onToggleDriverOnlineById={handleToggleDriverOnlineById}
            onSelectActiveDriver={handleSelectActiveDriver}
            onDeleteDriver={handleDeleteDriver}
            onSaveBankAccount={handleSaveBankAccount}
            onRemoveBankAccount={handleRemoveBankAccount}
            onSettlePendingPayouts={handleSettlePendingPayouts}
            ownerBankAccount={db.ownerBankAccount}
            onSaveOwnerBankAccount={handleSaveOwnerBankAccount}
            onRemoveOwnerBankAccount={handleRemoveOwnerBankAccount}
            onSettlePendingOwnerPayouts={handleSettlePendingOwnerPayouts}
            fareRates={db.fareRates}
            onSaveFareRates={handleSaveFareRates}
            onResetFareRates={handleResetFareRates}
            onAcceptRide={handleDriverAcceptRide}
            onRejectRide={handleDriverDeclineRide}
            onStartRideWithOtp={handleStartRideWithOtp}
            onEndRideCollectPayment={handleDriverEndRide}
            onCreateSampleRequest={handleCreateSampleRequest}
            onResetDemoData={handleResetDemoData}
            onNotify={notify}
          />
        )}
      </main>

      {/* Mobile Thumb-Zone Bottom Tab Bar */}
      <nav
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200"
        aria-label="Mobile navigation"
      >
        <div className="grid grid-cols-3 h-16">
          {isPassenger ? (
            <>
              <button
                type="button"
                onClick={() => setPassengerTab('book')}
                className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold transition-colors ${
                  passengerTab === 'book' ? 'text-[#0B1F3A]' : 'text-slate-500'
                }`}
              >
                <MapPin
                  className={`w-5 h-5 ${passengerTab === 'book' ? 'text-[#0B1F3A]' : 'text-slate-400'}`}
                />
                <span>{t.navBookRide}</span>
              </button>
              <button
                type="button"
                onClick={() => setPassengerTab('history')}
                className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold transition-colors ${
                  passengerTab === 'history' ? 'text-[#0B1F3A]' : 'text-slate-500'
                }`}
              >
                <Clock
                  className={`w-5 h-5 ${
                    passengerTab === 'history' ? 'text-[#0B1F3A]' : 'text-slate-400'
                  }`}
                />
                <span>{t.navHistory}</span>
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => setDriverTab('drive')}
                className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold transition-colors ${
                  driverTab === 'drive' ? 'text-[#0B1F3A]' : 'text-slate-500'
                }`}
              >
                <Car
                  className={`w-5 h-5 ${driverTab === 'drive' ? 'text-[#0B1F3A]' : 'text-slate-400'}`}
                />
                <span>{t.navDrive}</span>
              </button>
              <button
                type="button"
                onClick={() => setDriverTab('ledger')}
                className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold transition-colors ${
                  driverTab === 'ledger' ? 'text-[#0B1F3A]' : 'text-slate-500'
                }`}
              >
                <BookOpenCheck
                  className={`w-5 h-5 ${
                    driverTab === 'ledger' ? 'text-[#0B1F3A]' : 'text-slate-400'
                  }`}
                />
                <span>{t.navLedger}</span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={handleSwitchRole}
            className="flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold text-[#15803D]"
          >
            <ArrowLeftRight className="w-5 h-5" />
            <span className="truncate max-w-[96px]">
              {isPassenger ? t.switchToDriver : t.switchToPassenger}
            </span>
          </button>
        </div>
      </nav>

      {/* Offline connectivity indicator */}
      {!isOnline && (
        <div
          role="status"
          className="fixed bottom-20 lg:bottom-4 left-4 z-50 rounded-lg bg-amber-600 px-3.5 py-2 text-xs font-bold text-white shadow-lg"
        >
          {language === 'hi'
            ? 'ऑफ़लाइन मोड — सेव किया हुआ डेटा दिख रहा है।'
            : 'Offline Mode — Showing saved local data.'}
        </div>
      )}

      {/* Install Guide Modal */}
      {showInstallModal && (
        <InstallGuideModal
          language={language}
          isIOS={isIOS}
          isInstallable={isInstallable}
          onInstall={install}
          onClose={() => setShowInstallModal(false)}
        />
      )}

      {/* Subtle Non-Blocking Toast Banner */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-50 rounded-xl bg-[#0B1F3A] text-white border border-[#FACC15] px-5 py-3 text-sm font-bold shadow-lg whitespace-nowrap max-w-[92vw] truncate"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );

  if (!MAPS_API_KEY) {
    return workspaceContent;
  }

  return (
    <APIProvider apiKey={MAPS_API_KEY} language={language} region="IN">
      {workspaceContent}
    </APIProvider>
  );
}
