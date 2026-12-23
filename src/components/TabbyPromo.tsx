
import { useEffect, useId, useRef } from 'react';
import { useStore } from '@/context/StoreContext';

interface TabbyPromoProps {
  amountAed: number;
  className?: string;
  compact?: boolean;
}

declare global {
  interface Window {
    TabbyPromo?: new (config: {
      selector: string;
      currency: 'AED';
      price: string;
      lang?: 'en' | 'ar';
      source?: 'product' | 'cart';
      shouldInheritBg?: boolean;
      publicKey: string;
      merchantCode: string;
    }) => void;
  }
}

const TABBY_PUBLIC_KEY =
  (import.meta.env.VITE_TABBY_PUBLIC_KEY as string | undefined)?.trim() || '';

const TABBY_MERCHANT_CODE =
  (import.meta.env.VITE_TABBY_MERCHANT_CODE as string | undefined)?.trim() || '';

let tabbyScriptPromise: Promise<boolean> | null = null;

function loadTabbyPromoScript(): Promise<boolean> {
  if (typeof window === 'undefined') {
    return Promise.resolve(false);
  }

  if (window.TabbyPromo) {
    return Promise.resolve(true);
  }

  if (tabbyScriptPromise) {
    return tabbyScriptPromise;
  }

  tabbyScriptPromise = new Promise<boolean>((resolve) => {
    let settled = false;
    let pollId: number | undefined;
    let timeoutId: number | undefined;

    const existing = document.querySelector<HTMLScriptElement>(
      'script[data-tabby-promo="true"]',
    );

    const finish = (success: boolean) => {
      if (settled) return;

      settled = true;

      if (pollId !== undefined) {
        window.clearInterval(pollId);
      }

      if (timeoutId !== undefined) {
        window.clearTimeout(timeoutId);
      }

      const ready = success && Boolean(window.TabbyPromo);

      if (!ready) {
        tabbyScriptPromise = null;
      }

      resolve(ready);
    };

    // Poll in case the existing script's load event has already fired.
    pollId = window.setInterval(() => {
      if (window.TabbyPromo) {
        finish(true);
      }
    }, 100);

    // Prevent the loading Promise from hanging indefinitely.
    timeoutId = window.setTimeout(() => {
      console.error('RIOX: Tabby Promo SDK loading timed out.');
      finish(false);
    }, 10000);

    if (existing) {
      existing.addEventListener(
        'load',
        () => {
          if (window.TabbyPromo) {
            finish(true);
          }
        },
        { once: true },
      );

      existing.addEventListener(
        'error',
        () => finish(false),
        { once: true },
      );

      return;
    }

    const script = document.createElement('script');

    script.src = 'https://checkout.tabby.ai/tabby-promo.js';
    script.async = true;
    script.dataset.tabbyPromo = 'true';

    script.onload = () => {
      if (window.TabbyPromo) {
        finish(true);
      }
    };

    script.onerror = () => {
      console.error('RIOX: Unable to download Tabby Promo SDK.');
      finish(false);
    };

    document.head.appendChild(script);
  });

  return tabbyScriptPromise;
}

export default function TabbyPromo({
  amountAed,
  className = '',
  compact = false,
}: TabbyPromoProps) {
  const { region } = useStore();

  const rawId = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const containerId = `riox-tabby-promo-${rawId}`;

  const hostRef = useRef<HTMLDivElement | null>(null);

  const validAmount =
    Number.isFinite(amountAed) && amountAed > 0 ? amountAed : 0;

  useEffect(() => {
    if (
      region !== 'UAE' ||
      validAmount <= 0 ||
      !TABBY_PUBLIC_KEY ||
      !TABBY_MERCHANT_CODE
    ) {
      return;
    }

    let cancelled = false;

    const initialize = async () => {
      const loaded = await loadTabbyPromoScript();

      if (
        cancelled ||
        !loaded ||
        !window.TabbyPromo ||
        !hostRef.current
      ) {
        if (!cancelled) {
          console.warn('RIOX: Tabby Promo SDK could not be initialized.');
        }
        return;
      }

      try {
        const host = hostRef.current;
        host.innerHTML = '';

        new window.TabbyPromo({
          selector: `#${containerId}`,
          currency: 'AED',
          price: validAmount.toFixed(2),
          lang: 'en',
          source: compact ? 'cart' : 'product',
          publicKey: TABBY_PUBLIC_KEY,
          merchantCode: TABBY_MERCHANT_CODE,
          shouldInheritBg: true,
        });
      } catch (error) {
        console.error('RIOX: Tabby Promo initialization failed:', error);
      }
    };

    initialize();

    return () => {
      cancelled = true;

      if (hostRef.current) {
        hostRef.current.innerHTML = '';
      }
    };
  }, [region, validAmount, containerId, compact]);

  if (region !== 'UAE' || validAmount <= 0) {
    return null;
  }

  return (
    <div className={className}>
      <div
        id={containerId}
        ref={hostRef}
        className="w-full min-w-0"
        style={{
          '--snippetTextColor': '#F5F0E8',
          '--snippetLinkTextColor': '#D4AF37',
        } as React.CSSProperties}
      />
    </div>
  );
}
