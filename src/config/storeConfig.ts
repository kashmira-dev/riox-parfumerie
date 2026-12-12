export type Region = 'UAE' | 'SL';

export type SizeKey = '30ml' | '50ml' | '100ml' | 'discovery';

export type ScentFamily =
  | 'Oud & Amber'
  | 'Floral Reserve'
  | 'Fresh & Citrus'
  | 'Velvet Gourmand'
  | 'Discovery Sets';

export type Concentration = 'Extrait de Parfum' | 'Eau de Parfum';

export type PaymentMethod = 'COD' | 'CARD' | 'TABBY' | 'ZIINA';

export const UAE_WHATSAPP = '971568352361'; // Pasindu — Dubai Owner
export const SL_WHATSAPP = '94714299427'; // Sri Lanka Agent

export const UAE_DELIVERY_FEE_AED = 25;
export const UAE_FREE_SHIPPING_THRESHOLD_AED = 350;
export const SL_DELIVERY_COLOMBO_GAMPAHA_LKR = 450;
export const SL_DELIVERY_OTHER_LKR = 450;
export const SL_FREE_SHIPPING_THRESHOLD_LKR = 15000;

const envApiBase = (import.meta.env.VITE_PAYMENT_API_BASE as string | undefined) ?? '';
const envAppUrl = (import.meta.env.VITE_APP_PUBLIC_URL as string | undefined) ?? '';

export const API_BASE_URL = envApiBase.trim().replace(/\/+$/, '');
export const APP_PUBLIC_URL =
  envAppUrl.trim().replace(/\/+$/, '') ||
  (typeof window !== 'undefined' ? window.location.origin : '');

export const API_ENDPOINTS = {
  createZiinaPayment: `${API_BASE_URL}/api/create-ziina-payment`,
  createTabbyPayment: `${API_BASE_URL}/api/create-tabby-payment`,
  captureTabbyPayment: `${API_BASE_URL}/api/capture-tabby-payment`,
  sendWelcomeEmail: `${API_BASE_URL}/api/send-welcome-email`,
} as const;

export const BUSINESS_INFO = {
  brandName: 'RIOX Parfumerie',
  legalBrandName: 'RIOX Parfumerie',
  supportEmail: 'hello@rioxparfumerie.com',
  appUrl: APP_PUBLIC_URL,
  apiBaseUrl: API_BASE_URL,
  regions: {
    UAE: {
      label: 'United Arab Emirates',
      currency: 'AED',
      whatsapp: UAE_WHATSAPP,
      deliveryFee: UAE_DELIVERY_FEE_AED,
      freeShippingThreshold: UAE_FREE_SHIPPING_THRESHOLD_AED,
      hubLabel: 'Dubai Atelier & Dispatch',
    },
    SL: {
      label: 'Sri Lanka',
      currency: 'LKR',
      whatsapp: SL_WHATSAPP,
      colomboGampahaFee: SL_DELIVERY_COLOMBO_GAMPAHA_LKR,
      otherDistrictsFee: SL_DELIVERY_OTHER_LKR,
      freeShippingThreshold: SL_FREE_SHIPPING_THRESHOLD_LKR,
      hubLabel: 'Colombo & Islandwide Courier Dispatch',
    },
  },
} as const;

/**
- Payment methods by region:
- - SL: Cash on Delivery (COD) ONLY (Online Bank Transfer & gateway options excluded)
- - UAE: Card / Tabby / Ziina / COD
 */
export const PAYMENT_METHODS_BY_REGION: Record<
  Region,
  { id: PaymentMethod; label: string; subtitle: string }[]
> = {
  SL: [
    {
      id: 'COD',
      label: 'Cash on Delivery (COD)',
      subtitle: 'Pay in LKR cash to the courier upon delivery across Sri Lanka',
    },
  ],
  UAE: [
    {
      id: 'CARD',
      label: 'Credit / Debit Card',
      subtitle: 'Instant online payment in AED',
    },
    {
      id: 'TABBY',
      label: 'Tabby (Split in 4)',
      subtitle: 'Interest-free installments in AED',
    },
    {
      id: 'ZIINA',
      label: 'Ziina',
      subtitle: 'Fast UAE digital & card checkout in AED',
    },
    {
      id: 'COD',
      label: 'Cash on Delivery (COD)',
      subtitle: 'Pay in AED upon delivery across the UAE',
    },
  ],
};

export function getAllowedPaymentMethods(region: Region) {
  return PAYMENT_METHODS_BY_REGION[region] ?? PAYMENT_METHODS_BY_REGION.SL;
}

export function getDefaultPaymentMethod(region: Region): PaymentMethod {
  return getAllowedPaymentMethods(region)[0]?.id ?? 'COD';
}

export function isPaymentMethodAllowed(region: Region, method: PaymentMethod): boolean {
  return getAllowedPaymentMethods(region).some((m) => m.id === method);
}

export function getWhatsAppNumberForRegion(region: Region): string {
  return region === 'UAE' ? UAE_WHATSAPP : SL_WHATSAPP;
}

export function buildWhatsAppUrl(region: Region, message?: string): string {
  const phone = getWhatsAppNumberForRegion(region);
  const base = `https://wa.me/${phone}`;
  return message ? `${base}?text=${encodeURIComponent(message)}` : base;
}

export function buildCheckoutReturnUrl(params: {
  provider: 'ziina' | 'tabby';
  state: 'success' | 'cancel' | 'failure';
  orderId: string;
}): string {
  return `${APP_PUBLIC_URL}/checkout?${params.provider}=${encodeURIComponent(params.state)}&order=${encodeURIComponent(params.orderId)}`;
}

export function calculateDeliveryFee(params: {
  region: Region;
  subtotal: number;
  districtOrEmirate?: string;
}): number {
  const { region, subtotal, districtOrEmirate = '' } = params;

  if (region === 'UAE') {
    if (subtotal >= UAE_FREE_SHIPPING_THRESHOLD_AED) return 0;
    return UAE_DELIVERY_FEE_AED;
  }

  if (subtotal >= SL_FREE_SHIPPING_THRESHOLD_LKR) return 0;
  const normalized = districtOrEmirate.trim().toLowerCase();
  if (normalized === 'colombo' || normalized === 'gampaha') {
    return SL_DELIVERY_COLOMBO_GAMPAHA_LKR;
  }
  return SL_DELIVERY_OTHER_LKR;
}

export const LEGAL_ROUTES = {
  privacyPolicy: '/privacy-policy',
  termsAndConditions: '/terms-and-conditions',
  refundAndReturnPolicy: '/refund-and-return-policy',
  shippingPolicy: '/shipping-policy',
} as const;

export const ORDER_NOTIFICATION_CONFIG = {
  ordersCollection: 'orders',
  playSoundAlert: true,
  adminEmails: [
    'himashikashmira2003@gmail.com',
    'pasindusandakalum2003@gmail.com',
  ],
} as const;

export const EMIRATES = [
  'Dubai',
  'Abu Dhabi',
  'Sharjah',
  'Ajman',
  'Ras Al Khaimah',
  'Fujairah',
  'Umm Al Quwain',
] as const;

export const SL_DISTRICTS = [
  'Colombo',
  'Gampaha',
  'Kalutara',
  'Kandy',
  'Matale',
  'Nuwara Eliya',
  'Galle',
  'Matara',
  'Hambantota',
  'Jaffna',
  'Kilinochchi',
  'Mannar',
  'Vavuniya',
  'Mullaitivu',
  'Batticaloa',
  'Ampara',
  'Trincomalee',
  'Kurunegala',
  'Puttalam',
  'Anuradhapura',
  'Polonnaruwa',
  'Badulla',
  'Monaragala',
  'Ratnapura',
  'Kegalle',
] as const;

export const SIZES: SizeKey[] = ['30ml', '50ml', '100ml', 'discovery'];

export const sizeLabel = (s: SizeKey) =>
  s === 'discovery' ? 'Discovery Set' : s;

export const ORDER_STATUSES = [
  'Pending',
  'Packed',
  'Dispatched',
  'Delivered',
  'Cancelled',
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];