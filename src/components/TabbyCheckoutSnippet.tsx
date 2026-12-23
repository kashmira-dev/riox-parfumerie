
import { useEffect, useId, useRef } from 'react';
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
      price: string;
      lang?: 'en' | 'ar';
      publicKey: string;
      merchantCode: string;
    }) => void;
  }
}

const TABBY_PUBLIC_KEY =
  (import.meta.env.VITE_TABBY_PUBLIC_KEY as string | undefined)?.trim() || '';

const TABBY_MERCHANT_CODE =
  (import.meta.env.VITE_TABBY_MERCHANT_CODE as string | undefined)?.trim() || '';

let tabbyCheckoutScriptPromise: Promise<boolean> | null = null;

function loadTabbyCheckoutScript(): Promise<boolean> {
  if (typeof window === 'undefined') {
    return Promise.resolve(false);
  }

  if (window.TabbyCard) {
    return Promise.resolve(true);
  }

  if (tabbyCheckoutScriptPromise) {
    return tabbyCheckoutScriptPromise;
  }

  tabbyCheckoutScriptPromise = new Promise<boolean>((resolve) => {
    let settled = false;
    let pollId: number | undefined;
    let timeoutId: number | undefined;

    const existing = document.querySelector<HTMLScriptElement>(
      'script[data-tabby-card="true"]',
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

      const ready = success && Boolean(window.TabbyCard);

      if (!ready) {
        tabbyCheckoutScriptPromise = null;
      }

      resolve(ready);
    };

    // Check immediately and keep checking in case the load event
    // fired before this component attached its listeners.
    pollId = window.setInterval(() => {
      if (window.TabbyCard) {
        finish(true);
      }
    }, 100);

    // Never allow the SDK-loading Promise to hang indefinitely.
    timeoutId = window.setTimeout(() => {
      console.error('RIOX: Tabby checkout SDK loading timed out.');
      finish(false);
    }, 10000);

    if (existing) {
      existing.addEventListener(
        'load',
        () => {
          if (window.TabbyCard) finish(true);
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

    script.src = 'https://checkout.tabby.ai/tabby-card.js';
    script.async = true;
    script.dataset.tabbyCard = 'true';

    script.onload = () => {
      if (window.TabbyCard) {
        finish(true);
      }
    };

    script.onerror = () => {
      console.error('RIOX: Unable to download Tabby checkout SDK.');
      finish(false);
    };

    document.head.appendChild(script);
  });

  return tabbyCheckoutScriptPromise;
}

export default function TabbyCheckoutSnippet({
  amountAed,
  className = '',
}: TabbyCheckoutSnippetProps) {
  const { region } = useStore();

  const rawId = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const containerId = `riox-tabby-checkout-${rawId}`;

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
      const loaded = await loadTabbyCheckoutScript();

      if (
        cancelled ||
        !loaded ||
        !window.TabbyCard ||
        !hostRef.current
      ) {
        if (!cancelled) {
          console.error('RIOX: Tabby checkout SDK is unavailable.');
        }
        return;
      }

      try {
        const host = hostRef.current;
        host.innerHTML = '';

        new window.TabbyCard({
          selector: `#${containerId}`,
          currency: 'AED',
          price: validAmount.toFixed(2),
          lang: 'en',
          publicKey: TABBY_PUBLIC_KEY,
          merchantCode: TABBY_MERCHANT_CODE,
        });
      } catch (error) {
        console.error('RIOX: Tabby checkout snippet failed:', error);
      }
    };

    initialize();

    return () => {
      cancelled = true;

      if (hostRef.current) {
        hostRef.current.innerHTML = '';
      }
    };
  }, [region, validAmount, containerId]);

  if (region !== 'UAE' || validAmount <= 0) {
    return null;
  }

  return (
    <div className={className}>
      <div
        id={containerId}
        ref={hostRef}
        className="w-full min-w-0"
      />
    </div>
  );

  
}
export function TabbyLogoBadge() {
  return (
    <img
      src={`${import.meta.env.BASE_URL}assets/tabby-logo.svg`}
      alt="Tabby"
      className="h-6 w-auto object-contain"
    />
  );
}