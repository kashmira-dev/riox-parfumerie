import type { Concentration, OrderStatus, Region, ScentFamily, SizeKey } from '@/config/storeConfig';

export interface PerfumePriceEntry {
  AED: number;
  LKR: number;
}

export interface Perfume {
  id: string;
  name: string;
  subtitle: string;
  family: ScentFamily;
  concentration: Concentration;
  description: string;
  topNotes: string[];
  heartNotes: string[];
  baseNotes: string[];
  longevity: string; // e.g. "12+ Hours"
  sillage: number; // 1–5
  image: string;
  inStock: boolean;
  stockQty?: number;
  prices: Partial<Record<SizeKey, PerfumePriceEntry>>;
}

export interface CartItem {
  perfumeId: string;
  name: string;
  subtitle: string;
  image: string;
  size: SizeKey;
  qty: number;
  unitPrice: number;
}

export interface OrderItem {
  perfumeId: string;
  name: string;
  size: SizeKey;
  qty: number;
  unitPrice: number;
}

export interface UserProfile {
  uid: string;
  email: string;
  name?: string;
  phone?: string;
  defaultRegion?: Region;
  defaultEmirateOrDistrict?: string;
  defaultAddressLine?: string;
  lastOrderId?: string;
  lastPaidOrderId?: string;
  ordersCount?: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Order {
  id: string; // RIOX-XXXX
  userId?: string;
  region: Region;
  status: OrderStatus;
  customerName: string;
  phone: string;
  addressLine: string;
  emirateOrDistrict: string;
  items: OrderItem[];
  subtotal: number;
  deliveryFee: number;
  total: number;
  currency: 'AED' | 'LKR';
  paymentMethod: string;
  paymentStatus?: string;
  bankTransferRef?: string;
  giftBox: boolean;
  engravingNote?: string;
  courierTracking?: string;
  createdAt: number;
}

export type { Region, SizeKey, ScentFamily, Concentration, OrderStatus };