import {
  AppDatabase,
  Driver,
  FareRateMap,
  LocationNode,
  Ride,
  Transaction,
  VehicleConfig,
  VehicleType,
} from '../types';

export const VEHICLE_ASSETS: Record<VehicleType, string> = {
  bike: '/src/assets/images/vehicle_bike_1797934399543.jpg',
  'e-rickshaw': '/src/assets/images/vehicle_erickshaw_1797934398344.jpg',
  auto: '/src/assets/images/vehicle_auto_1797934400454.jpg',
  cab: '/src/assets/images/vehicle_cab_1797934400347.jpg',
};

export const DRIVER_AVATAR_URL = '/src/assets/images/driver_avatar_1797934402289.jpg';

export const VEHICLE_CONFIGS: VehicleConfig[] = [
  {
    type: 'bike',
    labelEn: 'Bike',
    labelHi: 'बाइक',
    taglineEn: 'Fastest for solo trips',
    taglineHi: 'अकेले तेज़ सफर',
    seats: 1,
    baseFare: 15,
    perKmRate: 7,
    etaBaseMin: 2,
    imageUrl: VEHICLE_ASSETS.bike,
  },
  {
    type: 'e-rickshaw',
    labelEn: 'E-Rickshaw',
    labelHi: 'ई-रिक्शा',
    taglineEn: 'Budget local rides',
    taglineHi: 'सस्ता लोकल सफर',
    seats: 4,
    baseFare: 10,
    perKmRate: 9,
    etaBaseMin: 3,
    imageUrl: VEHICLE_ASSETS['e-rickshaw'],
  },
  {
    type: 'auto',
    labelEn: 'Auto',
    labelHi: 'ऑटो',
    taglineEn: 'Comfortable daily ride',
    taglineHi: 'आरामदायक रोज़ का सफर',
    seats: 3,
    baseFare: 20,
    perKmRate: 12,
    etaBaseMin: 4,
    imageUrl: VEHICLE_ASSETS.auto,
  },
  {
    type: 'cab',
    labelEn: 'Cab (4-Seater)',
    labelHi: 'कैब (4-सीटर)',
    taglineEn: 'AC family comfort',
    taglineHi: 'AC और परिवार के लिए',
    seats: 4,
    baseFare: 45,
    perKmRate: 18,
    etaBaseMin: 5,
    imageUrl: VEHICLE_ASSETS.cab,
  },
];

export const DEFAULT_MAP_CENTER: { lat: number; lng: number } = {
  lat: 26.1542,
  lng: 85.8918,
};

// Default primary Darbhanga district hub stops (340+ villages searchable in the Location Picker)
export const LOCATION_NODES: LocationNode[] = [
  {
    id: 'darbhanga-junction',
    nameEn: 'Darbhanga Junction',
    nameHi: 'दरभंगा जंक्शन',
    landmarkEn: 'Main Gate · Station Road',
    landmarkHi: 'मेन गेट · स्टेशन रोड',
    lat: 26.1549,
    lng: 85.9012,
  },
  {
    id: 'tower-chowk',
    nameEn: 'Tower Chowk',
    nameHi: 'टावर चौक',
    landmarkEn: 'Darbhanga Sadar Market',
    landmarkHi: 'दरभंगा सदर बाजार',
    lat: 26.1586,
    lng: 85.8965,
  },
  {
    id: 'dmch-laheriasarai',
    nameEn: 'DMCH Hospital',
    nameHi: 'डीएमसीएच अस्पताल',
    landmarkEn: 'Laheriasarai · Emergency Gate',
    landmarkHi: 'लहेरियासराय · इमरजेंसी गेट',
    lat: 26.1275,
    lng: 85.9014,
  },
  {
    id: 'darbhanga-airport',
    nameEn: 'Darbhanga Airport',
    nameHi: 'दरभंगा एयरपोर्ट',
    landmarkEn: 'NH-27 · Delhi More',
    landmarkHi: 'NH-27 · दिल्ली मोड़',
    lat: 26.1916,
    lng: 85.9182,
  },
  {
    id: 'laheriasarai',
    nameEn: 'Laheriasarai Chowk',
    nameHi: 'लहेरियासराय चौक',
    landmarkEn: 'Bahadurpur Block',
    landmarkHi: 'बहादुरपुर प्रखंड',
    lat: 26.1135,
    lng: 85.9102,
  },
  {
    id: 'donar-chowk',
    nameEn: 'Donar Chowk',
    nameHi: 'दोनार चौक',
    landmarkEn: 'Darbhanga Sadar',
    landmarkHi: 'दरभंगा सदर',
    lat: 26.1446,
    lng: 85.9024,
  },
  {
    id: 'delhi-more',
    nameEn: 'Delhi More',
    nameHi: 'दिल्ली मोड़',
    landmarkEn: 'Bus Stand · NH-27',
    landmarkHi: 'बस स्टैंड · NH-27',
    lat: 26.1835,
    lng: 85.9082,
  },
  {
    id: 'benipur-bazaar',
    nameEn: 'Benipur Bazaar',
    nameHi: 'बेनीपुर बाजार',
    landmarkEn: 'Benipur Block, Darbhanga',
    landmarkHi: 'बेनीपुर प्रखंड, दरभंगा',
    lat: 26.0634,
    lng: 86.1618,
  },
  {
    id: 'biraul-chowk',
    nameEn: 'Biraul Chowk',
    nameHi: 'बिरौल चौक',
    landmarkEn: 'Supaul Bazaar · Biraul',
    landmarkHi: 'सुपौल बाजार · बिरौल',
    lat: 25.9482,
    lng: 86.1976,
  },
  {
    id: 'baheri-bazaar',
    nameEn: 'Baheri Bazaar',
    nameHi: 'बहेड़ी बाजार',
    landmarkEn: 'Baheri Block, Darbhanga',
    landmarkHi: 'बहेड़ी प्रखंड, दरभंगा',
    lat: 25.9985,
    lng: 86.0085,
  },
  {
    id: 'singhwara-chowk',
    nameEn: 'Singhwara',
    nameHi: 'सिंहवाड़ा',
    landmarkEn: 'Singhwara Block, Darbhanga',
    landmarkHi: 'सिंहवाड़ा प्रखंड, दरभंगा',
    lat: 26.1835,
    lng: 85.7924,
  },
  {
    id: 'kusheshwar-asthan',
    nameEn: 'Kusheshwar Asthan',
    nameHi: 'कुशेश्वरस्थान',
    landmarkEn: 'Shiv Mandir Chowk',
    landmarkHi: 'शिव मंदिर चौक',
    lat: 25.8295,
    lng: 86.2994,
  },
];

export const PLATFORM_COMMISSION_RATE = 0.2;

export function calculatePaymentSplit(totalAmount: number) {
  const safeTotal = Math.max(0, Math.round(totalAmount));
  const commission = Math.round(safeTotal * PLATFORM_COMMISSION_RATE);
  const driverPayout = safeTotal - commission;
  return {
    total: safeTotal,
    commission,
    driverPayout,
  };
}

export function maskAccountNumber(accountNumber: string): string {
  const digits = accountNumber.replace(/\D/g, '');
  if (digits.length <= 4) return digits;
  return `•••• ${digits.slice(-4)}`;
}

export type DriverAvailability = 'offline' | 'busy' | 'available';

export function getDriverAvailability(driver: Driver, rides: Ride[]): DriverAvailability {
  if (!driver.isOnline) return 'offline';
  const hasActiveRide = rides.some(
    (r) =>
      (r.status === 'accepted' || r.status === 'ongoing') && r.driverId === driver.id
  );
  if (hasActiveRide) return 'busy';
  return 'available';
}

export const INITIAL_DRIVERS: Driver[] = [
  {
    id: 'drv-1',
    name: 'Ramesh Yadav',
    phone: '98112 34011',
    vehicleType: 'auto',
    vehicleNumber: 'BR 07 PB 2841',
    rating: 4.8,
    isOnline: true,
    lat: 26.1538,
    lng: 85.8975,
    avatarUrl: DRIVER_AVATAR_URL,
    totalCompletedTrips: 428,
    bankAccount: {
      accountHolderName: 'Ramesh Yadav',
      bankName: 'State Bank of India',
      accountNumber: '384920114821',
      ifscCode: 'SBIN0001234',
      upiId: 'ramesh.auto@sbi',
    },
  },
  {
    id: 'drv-2',
    name: 'Sunil Verma',
    phone: '99341 55209',
    vehicleType: 'bike',
    vehicleNumber: 'BR 07 KL 7742',
    rating: 4.7,
    isOnline: true,
    lat: 26.1422,
    lng: 85.9016,
    avatarUrl: DRIVER_AVATAR_URL,
    totalCompletedTrips: 312,
    bankAccount: {
      accountHolderName: 'Sunil Verma',
      bankName: 'Punjab National Bank',
      accountNumber: '04190015009123',
      ifscCode: 'PUNB0041900',
    },
  },
  {
    id: 'drv-3',
    name: 'Mahesh Mahto',
    phone: '94310 88214',
    vehicleType: 'e-rickshaw',
    vehicleNumber: 'BR 07 ER 1109',
    rating: 4.9,
    isOnline: true,
    lat: 26.1618,
    lng: 85.8952,
    avatarUrl: DRIVER_AVATAR_URL,
    totalCompletedTrips: 540,
    bankAccount: {
      accountHolderName: 'Mahesh Mahto',
      bankName: 'Bank of Baroda',
      accountNumber: '29180100027745',
      ifscCode: 'BARB0DARBHA',
    },
  },
  {
    id: 'drv-4',
    name: 'Arvind Singh',
    phone: '98350 61904',
    vehicleType: 'cab',
    vehicleNumber: 'BR 07 TX 9055',
    rating: 4.8,
    isOnline: true,
    lat: 26.1288,
    lng: 85.9068,
    avatarUrl: DRIVER_AVATAR_URL,
    totalCompletedTrips: 264,
  },
];

// Fallback Haversine estimate (with local road winding factor) before live Routes API responds
export function calculateDistanceKm(pickup: LocationNode, drop: LocationNode): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371; // Earth radius in km
  const dLat = toRad(drop.lat - pickup.lat);
  const dLng = toRad(drop.lng - pickup.lng);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(pickup.lat)) *
      Math.cos(toRad(drop.lat)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const straightKm = R * c;
  const roadEstimateKm = Math.max(1.0, straightKm * 1.28);
  return Math.round(roadEstimateKm * 10) / 10;
}

export const DEFAULT_FARE_RATES: FareRateMap = {
  bike: { baseFare: 15, perKmRate: 7 },
  'e-rickshaw': { baseFare: 10, perKmRate: 9 },
  auto: { baseFare: 20, perKmRate: 12 },
  cab: { baseFare: 45, perKmRate: 18 },
};

export function getEffectiveFareRate(
  vehicleType: VehicleType,
  customRates?: FareRateMap
): { baseFare: number; perKmRate: number } {
  const custom = customRates?.[vehicleType];
  if (
    custom &&
    typeof custom.baseFare === 'number' &&
    Number.isFinite(custom.baseFare) &&
    typeof custom.perKmRate === 'number' &&
    Number.isFinite(custom.perKmRate)
  ) {
    return {
      baseFare: Math.max(0, custom.baseFare),
      perKmRate: Math.max(0, custom.perKmRate),
    };
  }
  return DEFAULT_FARE_RATES[vehicleType];
}

export function calculateFare(
  vehicleType: VehicleType,
  distanceKm: number,
  customRates?: FareRateMap
): number {
  const rate = getEffectiveFareRate(vehicleType, customRates);
  return Math.max(0, Math.round((rate.baseFare + distanceKm * rate.perKmRate) / 5) * 5);
}

export function generateOtp(): string {
  return String(Math.floor(1000 + Math.random() * 9000));
}

function isoHoursAgo(hoursAgo: number): string {
  return new Date(Date.now() - hoursAgo * 60 * 60 * 1000).toISOString();
}

function isoDaysAgo(daysAgo: number, hourOffset = 10): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  d.setHours(hourOffset, 20, 0, 0);
  return d.toISOString();
}

export function buildInitialSeedDatabase(): AppDatabase {
  const seedRides: Ride[] = [
    {
      id: 'ride-seed-1',
      passengerId: 'usr-demo',
      passengerName: 'Amit Sharma',
      passengerPhone: '98765 43210',
      driverId: 'drv-1',
      driverName: 'Ramesh Yadav',
      driverPhone: '98112 34011',
      vehicleType: 'auto',
      vehicleNumber: 'BR 07 PB 2841',
      pickupId: 'darbhanga-junction',
      pickupNameEn: 'Darbhanga Junction',
      pickupNameHi: 'दरभंगा जंक्शन',
      dropId: 'dmch-laheriasarai',
      dropNameEn: 'DMCH Hospital',
      dropNameHi: 'डीएमसीएच अस्पताल',
      distanceKm: 4.1,
      fareAmount: 70,
      otp: '4821',
      status: 'completed',
      paymentMode: 'upi',
      createdAt: isoHoursAgo(1.2),
      completedAt: isoHoursAgo(0.9),
      rating: 5,
    },
    {
      id: 'ride-seed-2',
      passengerId: 'usr-demo',
      passengerName: 'Priya Devi',
      passengerPhone: '98220 11223',
      driverId: 'drv-1',
      driverName: 'Ramesh Yadav',
      driverPhone: '98112 34011',
      vehicleType: 'auto',
      vehicleNumber: 'BR 07 PB 2841',
      pickupId: 'tower-chowk',
      pickupNameEn: 'Tower Chowk',
      pickupNameHi: 'टावर चौक',
      dropId: 'darbhanga-airport',
      dropNameEn: 'Darbhanga Airport',
      dropNameHi: 'दरभंगा एयरपोर्ट',
      distanceKm: 5.4,
      fareAmount: 85,
      otp: '7310',
      status: 'completed',
      paymentMode: 'cash',
      createdAt: isoHoursAgo(2.8),
      completedAt: isoHoursAgo(2.4),
      rating: 5,
    },
    {
      id: 'ride-seed-3',
      passengerId: 'usr-demo',
      passengerName: 'Vikash Gupta',
      passengerPhone: '97080 55411',
      driverId: 'drv-1',
      driverName: 'Ramesh Yadav',
      driverPhone: '98112 34011',
      vehicleType: 'auto',
      vehicleNumber: 'BR 07 PB 2841',
      pickupId: 'delhi-more',
      pickupNameEn: 'Delhi More',
      pickupNameHi: 'दिल्ली मोड़',
      dropId: 'laheriasarai',
      dropNameEn: 'Laheriasarai Chowk',
      dropNameHi: 'लहेरियासराय चौक',
      distanceKm: 8.6,
      fareAmount: 125,
      otp: '2954',
      status: 'completed',
      paymentMode: 'cash',
      createdAt: isoHoursAgo(4.2),
      completedAt: isoHoursAgo(3.9),
      rating: 4,
    },
    {
      id: 'ride-seed-4',
      passengerId: 'usr-demo',
      passengerName: 'Neha Kumari',
      passengerPhone: '95461 30019',
      driverId: 'drv-1',
      driverName: 'Ramesh Yadav',
      driverPhone: '98112 34011',
      vehicleType: 'auto',
      vehicleNumber: 'BR 07 PB 2841',
      pickupId: 'donar-chowk',
      pickupNameEn: 'Donar Chowk',
      pickupNameHi: 'दोनार चौक',
      dropId: 'darbhanga-junction',
      dropNameEn: 'Darbhanga Junction',
      dropNameHi: 'दरभंगा जंक्शन',
      distanceKm: 2.2,
      fareAmount: 45,
      otp: '6180',
      status: 'completed',
      paymentMode: 'upi',
      createdAt: isoDaysAgo(2, 9),
      completedAt: isoDaysAgo(2, 9),
      rating: 5,
    },
    {
      id: 'ride-seed-5',
      passengerId: 'usr-demo',
      passengerName: 'Sandeep Rai',
      passengerPhone: '94312 71022',
      driverId: 'drv-1',
      driverName: 'Ramesh Yadav',
      driverPhone: '98112 34011',
      vehicleType: 'auto',
      vehicleNumber: 'BR 07 PB 2841',
      pickupId: 'laheriasarai',
      pickupNameEn: 'Laheriasarai Chowk',
      pickupNameHi: 'लहेरियासराय चौक',
      dropId: 'singhwara-chowk',
      dropNameEn: 'Singhwara',
      dropNameHi: 'सिंहवाड़ा',
      distanceKm: 15.8,
      fareAmount: 210,
      otp: '5519',
      status: 'completed',
      paymentMode: 'cash',
      createdAt: isoDaysAgo(4, 15),
      completedAt: isoDaysAgo(4, 15),
      rating: 5,
    },
    {
      id: 'ride-seed-6',
      passengerId: 'usr-demo',
      passengerName: 'Kavita Singh',
      passengerPhone: '91224 90812',
      driverId: 'drv-1',
      driverName: 'Ramesh Yadav',
      driverPhone: '98112 34011',
      vehicleType: 'auto',
      vehicleNumber: 'BR 07 PB 2841',
      pickupId: 'darbhanga-junction',
      pickupNameEn: 'Darbhanga Junction',
      pickupNameHi: 'दरभंगा जंक्शन',
      dropId: 'baheri-bazaar',
      dropNameEn: 'Baheri Bazaar',
      dropNameHi: 'बहेड़ी बाजार',
      distanceKm: 23.4,
      fareAmount: 300,
      otp: '8422',
      status: 'completed',
      paymentMode: 'upi',
      createdAt: isoDaysAgo(11, 11),
      completedAt: isoDaysAgo(11, 11),
      rating: 5,
    },
    {
      id: 'ride-seed-7',
      passengerId: 'usr-demo',
      passengerName: 'Manoj Tiwari',
      passengerPhone: '98352 44019',
      driverId: 'drv-1',
      driverName: 'Ramesh Yadav',
      driverPhone: '98112 34011',
      vehicleType: 'auto',
      vehicleNumber: 'BR 07 PB 2841',
      pickupId: 'benipur-bazaar',
      pickupNameEn: 'Benipur Bazaar',
      pickupNameHi: 'बेनीपुर बाजार',
      dropId: 'darbhanga-junction',
      dropNameEn: 'Darbhanga Junction',
      dropNameHi: 'दरभंगा जंक्शन',
      distanceKm: 31.2,
      fareAmount: 395,
      otp: '3017',
      status: 'completed',
      paymentMode: 'cash',
      createdAt: isoDaysAgo(16, 17),
      completedAt: isoDaysAgo(16, 17),
      rating: 4,
    },
    {
      id: 'ride-seed-8',
      passengerId: 'usr-demo',
      passengerName: 'Sunita Devi',
      passengerPhone: '99345 12904',
      driverId: 'drv-1',
      driverName: 'Ramesh Yadav',
      driverPhone: '98112 34011',
      vehicleType: 'auto',
      vehicleNumber: 'BR 07 PB 2841',
      pickupId: 'dmch-laheriasarai',
      pickupNameEn: 'DMCH Hospital',
      pickupNameHi: 'डीएमसीएच अस्पताल',
      dropId: 'tower-chowk',
      dropNameEn: 'Tower Chowk',
      dropNameHi: 'टावर चौक',
      distanceKm: 4.3,
      fareAmount: 70,
      otp: '9104',
      status: 'completed',
      paymentMode: 'upi',
      createdAt: isoDaysAgo(21, 13),
      completedAt: isoDaysAgo(21, 13),
      rating: 5,
    },
  ];

  const seedTransactions: Transaction[] = seedRides.map((r) => {
    const driver = INITIAL_DRIVERS.find((d) => d.id === (r.driverId ?? 'drv-1'));
    const split = calculatePaymentSplit(r.fareAmount);
    return {
      id: `txn-${r.id}`,
      rideId: r.id,
      driverId: r.driverId ?? 'drv-1',
      amount: r.fareAmount,
      commissionAmount: split.commission,
      driverPayoutAmount: split.driverPayout,
      payoutStatus: driver?.bankAccount ? 'settled' : 'pending_bank',
      payoutAccountLast4: driver?.bankAccount
        ? driver.bankAccount.accountNumber.slice(-4)
        : undefined,
      payoutBankName: driver?.bankAccount?.bankName,
      ownerPayoutStatus: 'pending_bank',
      paymentMode: r.paymentMode,
      routeEn: `${r.pickupNameEn} → ${r.dropNameEn}`,
      routeHi: `${r.pickupNameHi} → ${r.dropNameHi}`,
      distanceKm: r.distanceKm,
      vehicleType: r.vehicleType,
      timestamp: r.completedAt ?? r.createdAt,
    };
  });

  return {
    users: [
      {
        id: 'usr-demo',
        name: 'Amit Sharma',
        phone: '98765 43210',
        email: 'amit.sharma@gmail.com',
        role: 'passenger',
        createdAt: isoDaysAgo(30, 8),
      },
    ],
    drivers: INITIAL_DRIVERS,
    rides: seedRides,
    transactions: seedTransactions,
    locations: LOCATION_NODES,
    currentUserId: null,
    activeDriverProfileId: 'drv-1',
    language: 'en',
    fareRates: DEFAULT_FARE_RATES,
  };
}
