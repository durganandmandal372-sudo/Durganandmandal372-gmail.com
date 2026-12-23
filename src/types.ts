export type Language = 'en' | 'hi';

export type UserRole = 'passenger' | 'driver';

export type VehicleType = 'bike' | 'e-rickshaw' | 'auto' | 'cab';

export type PaymentMode = 'cash' | 'upi';

export type RideStatus =
  | 'searching'
  | 'accepted'
  | 'ongoing'
  | 'completed'
  | 'cancelled';

export type LedgerPeriod = 'daily' | 'weekly' | 'monthly';

export type PayoutStatus = 'settled' | 'pending_bank';

export interface BankAccount {
  accountHolderName: string;
  bankName: string;
  accountNumber: string;
  ifscCode: string;
  upiId?: string;
}

export interface User {
  id: string;
  name: string;
  phone: string;
  email?: string;
  role: UserRole;
  createdAt: string;
}

export interface Driver {
  id: string;
  name: string;
  phone: string;
  email?: string;
  address?: string;
  licenseNumber?: string;
  vehicleType: VehicleType;
  vehicleNumber: string;
  rating: number;
  isOnline: boolean;
  lat: number;
  lng: number;
  avatarUrl: string;
  totalCompletedTrips: number;
  isCustom?: boolean;
  bankAccount?: BankAccount;
}

export interface LocationNode {
  id: string;
  nameEn: string;
  nameHi: string;
  landmarkEn: string;
  landmarkHi: string;
  lat: number;
  lng: number;
  isCustom?: boolean;
  placeId?: string;
}

export interface VehicleConfig {
  type: VehicleType;
  labelEn: string;
  labelHi: string;
  taglineEn: string;
  taglineHi: string;
  seats: number;
  baseFare: number;
  perKmRate: number;
  etaBaseMin: number;
  imageUrl: string;
}

export interface Ride {
  id: string;
  passengerId: string;
  passengerName: string;
  passengerPhone: string;
  driverId: string | null;
  driverName: string | null;
  driverPhone: string | null;
  vehicleType: VehicleType;
  vehicleNumber: string | null;
  pickupId: string;
  pickupNameEn: string;
  pickupNameHi: string;
  dropId: string;
  dropNameEn: string;
  dropNameHi: string;
  distanceKm: number;
  fareAmount: number;
  otp: string;
  status: RideStatus;
  paymentMode: PaymentMode;
  createdAt: string;
  completedAt?: string;
  rating?: number;
  broadcastedDriverIds?: string[];
  declinedDriverIds?: string[];
  broadcastedAt?: string;
}

export interface Transaction {
  id: string;
  rideId: string;
  driverId: string;
  amount: number;
  commissionAmount?: number;
  driverPayoutAmount?: number;
  payoutStatus?: PayoutStatus;
  payoutAccountLast4?: string;
  payoutBankName?: string;
  ownerPayoutStatus?: PayoutStatus;
  ownerPayoutAccountLast4?: string;
  ownerPayoutBankName?: string;
  paymentMode: PaymentMode;
  routeEn: string;
  routeHi: string;
  distanceKm: number;
  vehicleType: VehicleType;
  timestamp: string;
}

export interface VehicleFareRate {
  baseFare: number;
  perKmRate: number;
}

export type FareRateMap = Record<VehicleType, VehicleFareRate>;

export interface AppDatabase {
  users: User[];
  drivers: Driver[];
  rides: Ride[];
  transactions: Transaction[];
  locations: LocationNode[];
  currentUserId: string | null;
  activeDriverProfileId: string;
  language: Language;
  ownerBankAccount?: BankAccount;
  fareRates?: FareRateMap;
}
