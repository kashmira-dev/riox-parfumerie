import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { CartItem, Perfume } from '@/types';
import type { Region, SizeKey } from '@/config/storeConfig';
import { sizeLabel } from '@/config/storeConfig';

const FALLBACK_AED_TO_LKR = 81;

interface ExtendedCartItem extends CartItem {
  aedPrice?: number;
  lkrPrice?: number;
  prices?: Perfume['prices'];
}

interface StoreCtx {
  region: Region;
  setRegion: (r: Region) => void;
  currency: 'AED' | 'LKR';
  cart: CartItem[];
  addToCart: (p: Perfume, size: SizeKey, qty?: number) => void;
  removeFromCart: (perfumeId: string, size: SizeKey) => void;
  setQty: (perfumeId: string, size: SizeKey, qty: number) => void;
  clearCart: () => void;
  subtotal: number;
  cartCount: number;
  format: (aed: number, lkr: number) => string;
  priceFor: (p: Perfume, size: SizeKey) => number | undefined;
  giftBox: boolean;
  setGiftBox: (v: boolean) => void;
  engraving: string;
  setEngraving: (v: string) => void;
}

const Ctx = createContext<StoreCtx | null>(null);

export const formatAED = (n: number) => `AED ${n.toLocaleString(undefined, { minimumFractionDigits: 0 })}`;
export const formatLKR = (n: number) => `Rs. ${n.toLocaleString()}`;

function resolveItemPriceForRegion(item: ExtendedCartItem, targetRegion: Region): number {
  const fromMap = item.prices?.[item.size]?.[targetRegion === 'UAE' ? 'AED' : 'LKR'];
  if (typeof fromMap === 'number' && Number.isFinite(fromMap) && fromMap > 0) {
    return fromMap;
  }

  if (targetRegion === 'UAE') {
    if (typeof item.aedPrice === 'number' && Number.isFinite(item.aedPrice) && item.aedPrice > 0) {
      return item.aedPrice;
    }
    if (typeof item.lkrPrice === 'number' && Number.isFinite(item.lkrPrice) && item.lkrPrice > 0) {
      return Number((item.lkrPrice / FALLBACK_AED_TO_LKR).toFixed(2));
    }
    return item.unitPrice >= 1000
      ? Number((item.unitPrice / FALLBACK_AED_TO_LKR).toFixed(2))
      : item.unitPrice;
  }

  if (typeof item.lkrPrice === 'number' && Number.isFinite(item.lkrPrice) && item.lkrPrice > 0) {
    return item.lkrPrice;
  }
  if (typeof item.aedPrice === 'number' && Number.isFinite(item.aedPrice) && item.aedPrice > 0) {
    return Math.round(item.aedPrice * FALLBACK_AED_TO_LKR);
  }
  return item.unitPrice < 1000
    ? Math.round(item.unitPrice * FALLBACK_AED_TO_LKR)
    : item.unitPrice;
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [region, setRegionState] = useState<Region>(() => {
    const saved = localStorage.getItem('riox_region');
    return saved === 'SL' || saved === 'UAE' ? saved : 'UAE';
  });
  const [cart, setCart] = useState<ExtendedCartItem[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('riox_cart') ?? '[]') as ExtendedCartItem[];
    } catch {
      return [];
    }
  });
  const [giftBox, setGiftBox] = useState(false);
  const [engraving, setEngraving] = useState('');

  useEffect(() => {
    localStorage.setItem('riox_region', region);
  }, [region]);

  useEffect(() => {
    localStorage.setItem('riox_cart', JSON.stringify(cart));
  }, [cart]);

  const currency: 'AED' | 'LKR' = region === 'UAE' ? 'AED' : 'LKR';

  const setRegion = useCallback((r: Region) => {
    setRegionState(r);
    setCart((prev) =>
      prev.map((item) => {
        const nextUnitPrice = resolveItemPriceForRegion(item, r);
        return {
          ...item,
          unitPrice: nextUnitPrice,
        };
      }),
    );
  }, []);

  const priceFor = useCallback(
    (p: Perfume, size: SizeKey) => p.prices[size]?.[region === 'UAE' ? 'AED' : 'LKR'],
    [region],
  );

  const format = useCallback(
    (aed: number, lkr: number) => (region === 'UAE' ? formatAED(aed) : formatLKR(lkr)),
    [region],
  );

  const addToCart = useCallback(
    (p: Perfume, size: SizeKey, qty = 1) => {
      const aedPrice = p.prices[size]?.AED;
      const lkrPrice = p.prices[size]?.LKR;
      const activePrice = (region === 'UAE' ? aedPrice : lkrPrice) ?? 0;

      setCart((prev) => {
        const idx = prev.findIndex((i) => i.perfumeId === p.id && i.size === size);
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = {
            ...next[idx],
            qty: next[idx].qty + qty,
            unitPrice: activePrice,
            aedPrice: aedPrice ?? next[idx].aedPrice,
            lkrPrice: lkrPrice ?? next[idx].lkrPrice,
            prices: p.prices ?? next[idx].prices,
          };
          return next;
        }
        return [
          ...prev,
          {
            perfumeId: p.id,
            name: p.name,
            subtitle: p.subtitle,
            image: p.image,
            size,
            qty,
            unitPrice: activePrice,
            aedPrice,
            lkrPrice,
            prices: p.prices,
          },
        ];
      });
    },
    [region],
  );

  const removeFromCart = useCallback((perfumeId: string, size: SizeKey) => {
    setCart((prev) => prev.filter((i) => !(i.perfumeId === perfumeId && i.size === size)));
  }, []);

  const setQty = useCallback(
    (perfumeId: string, size: SizeKey, qty: number) => {
      setCart((prev) =>
        qty <= 0
          ? prev.filter((i) => !(i.perfumeId === perfumeId && i.size === size))
          : prev.map((i) =>
              i.perfumeId === perfumeId && i.size === size ? { ...i, qty } : i,
            ),
      );
    },
    [],
  );

  const clearCart = useCallback(() => setCart([]), []);

  const subtotal = useMemo(
    () => cart.reduce((s, i) => s + i.unitPrice * i.qty, 0),
    [cart],
  );
  const cartCount = useMemo(() => cart.reduce((s, i) => s + i.qty, 0), [cart]);

  const value = useMemo(
    () => ({
      region,
      setRegion,
      currency,
      cart,
      addToCart,
      removeFromCart,
      setQty,
      clearCart,
      subtotal,
      cartCount,
      format,
      priceFor,
      giftBox,
      setGiftBox,
      engraving,
      setEngraving,
    }),
    [
      region,
      setRegion,
      currency,
      cart,
      addToCart,
      removeFromCart,
      setQty,
      clearCart,
      subtotal,
      cartCount,
      format,
      priceFor,
      giftBox,
      engraving,
    ],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}

export { sizeLabel };