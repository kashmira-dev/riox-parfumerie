import { useEffect, useId, useRef, useState } from 'react';
import { useStore } from '@/context/StoreContext';

interface TabbyCheckoutSnippetProps {
  amountAed: number;
  className?: string;
}

declare global {
  interface Window {
    TabbyCard?: new (config: {
      selector: string;
      currency: 'AED';
      price: string | number;
      installmentsCount?: number;
      lang?: 'en' | 'ar';
      publicKey?: string;
      merchantCode?: string;
    }) => void;
  }
}

const TABBY_PUBLIC_KEY =
  (import.meta.env.VITE_TABBY_PUBLIC_KEY as string | undefined)?.trim() || '';
const TABBY_MERCHANT_CODE =
  (import.meta.env.VITE_TABBY_MERCHANT_CODE as string | undefined)?.trim() || '';

let tabbyCheckoutScriptPromise: Promise<boolean> | null = null;

function loadTabbyCheckoutScript(): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (window.TabbyCard) return Promise.resolve(true);
  if (tabbyCheckoutScriptPromise) return tabbyCheckoutScriptPromise;

  tabbyCheckoutScriptPromise = new Promise<boolean>((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[data-tabby-card="true"]',
    );
    if (existing) {
      existing.addEventListener('load', () => resolve(Boolean(window.TabbyCard)), { once: true });
      existing.addEventListener('error', () => resolve(false), { once: true });
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://checkout.tabby.ai/tabby-card.js';
    script.async = true;
    script.dataset.tabbyCard = 'true';
    script.onload = () => resolve(Boolean(window.TabbyCard));
    script.onerror = () => resolve(false);
    document.head.appendChild(script);
  });

  return tabbyCheckoutScriptPromise;
}

export function TabbyLogoBadge() {
  return (
    <span
      aria-label="Tabby"
      className="inline-flex items-center rounded bg-[#3BFFC1] px-2 py-0.5 text-[10px] font-extrabold lowercase tracking-tight text-[#0E0F12]"
    >
      tabby
    </span>
  );
}

export default function TabbyCheckoutSnippet({
  amountAed,
  className = '',
}: TabbyCheckoutSnippetProps) {
  const { region } = useStore();
  const rawId = useId().replace(/:/g, '');
  const containerId = `tabby-card-${rawId}`;
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [sdkReady, setSdkReady] = useState(false);

  const validAmount = Number.isFinite(amountAed) && amountAed > 0 ? amountAed : 0;

  useEffect(() => {
    if (region !== 'UAE' || validAmount <= 0) return;
    let cancelled = false;

    loadTabbyCheckoutScript().then((loaded) => {
      if (cancelled) return;
      if (!loaded || !window.TabbyCard || !hostRef.current) {
        setSdkReady(false);
        return;
      }

      try {
        hostRef.current.innerHTML = '';
        new window.TabbyCard({
          selector: `#${containerId}`,
          currency: 'AED',
          price: validAmount.toFixed(2),
          installmentsCount: 4,
          lang: 'en',
          ...(TABBY_PUBLIC_KEY ? { publicKey: TABBY_PUBLIC_KEY } : {}),
          ...(TABBY_MERCHANT_CODE ? { merchantCode: TABBY_MERCHANT_CODE } : {}),
        });
        setSdkReady(true);
      } catch {
        setSdkReady(false);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [region, validAmount, containerId]);

  if (region !== 'UAE' || validAmount <= 0) return null;

  const perInstallment = (validAmount / 4).toFixed(2);

  return (
    <div className={className}>
      <div id={containerId} ref={hostRef} className={sdkReady ? 'min-h-[48px]' : 'hidden'} />
      {!sdkReady && (
        <div className="rounded-lg border border-[#D4AF37]/25 bg-obsidian/60 px-3.5 py-2.5 text-xs text-ivory/80 flex items-center justify-between gap-3">
          <span>
            4 interest-free payments of{' '}
            <strong className="text-champagne">AED {perInstallment}</strong> with Tabby
          </span>
          <TabbyLogoBadge />
        </div>
      )}
    </div>
  );
}