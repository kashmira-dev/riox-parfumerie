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

export function StoreProvider({ children }: { children: ReactNode }) {
  const [region, setRegionState] = useState<Region>(() => {
    const saved = localStorage.getItem('riox_region');
    return saved === 'SL' || saved === 'UAE' ? saved : 'UAE';
  });
  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('riox_cart') ?? '[]') as CartItem[];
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
      setCart((prev) => {
        const idx = prev.findIndex((i) => i.perfumeId === p.id && i.size === size);
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = { ...next[idx], qty: next[idx].qty + qty };
          return next;
        }
        const price = p.prices[size]?.[region === 'UAE' ? 'AED' : 'LKR'] ?? 0;
        return [
          ...prev,
          {
            perfumeId: p.id,
            name: p.name,
            subtitle: p.subtitle,
            image: p.image,
            size,
            qty,
            unitPrice: price,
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