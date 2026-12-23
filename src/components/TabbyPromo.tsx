import { useEffect, useId, useRef, useState } from 'react';
import Modal from '@/components/Modal';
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
      price: string | number;
      installmentsCount?: number;
      lang?: 'en' | 'ar';
      source?: 'product' | 'cart';
      publicKey?: string;
      merchantCode?: string;
      theme?: 'black' | 'default';
    }) => void;
  }
}

const TABBY_PUBLIC_KEY =
  (import.meta.env.VITE_TABBY_PUBLIC_KEY as string | undefined)?.trim() || '';
const TABBY_MERCHANT_CODE =
  (import.meta.env.VITE_TABBY_MERCHANT_CODE as string | undefined)?.trim() || '';

let tabbyScriptPromise: Promise<boolean> | null = null;

function loadTabbyPromoScript(): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (window.TabbyPromo) return Promise.resolve(true);
  if (tabbyScriptPromise) return tabbyScriptPromise;

  tabbyScriptPromise = new Promise<boolean>((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[data-tabby-promo="true"]',
    );

    const finish = (ok: boolean) => {
      if (!ok) tabbyScriptPromise = null;
      resolve(ok && Boolean(window.TabbyPromo));
    };

    if (existing) {
      if (window.TabbyPromo) {
        resolve(true);
        return;
      }
      existing.addEventListener('load', () => finish(true), { once: true });
      existing.addEventListener('error', () => finish(false), { once: true });
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://checkout.tabby.ai/tabby-promo.js';
    script.async = true;
    script.dataset.tabbyPromo = 'true';
    script.onload = () => finish(true);
    script.onerror = () => finish(false);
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
  const containerId = `tabby-promo-${rawId}`;
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [sdkReady, setSdkReady] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);

  const validAmount = Number.isFinite(amountAed) && amountAed > 0 ? amountAed : 0;

  useEffect(() => {
    if (region !== 'UAE' || validAmount <= 0) {
      setSdkReady(false);
      return;
    }

    let cancelled = false;
    let observer: MutationObserver | null = null;
    let fallbackTimer: number | undefined;

    setSdkReady(false);

    loadTabbyPromoScript().then((loaded) => {
      if (cancelled || !loaded || !window.TabbyPromo || !hostRef.current) {
        if (!cancelled) setSdkReady(false);
        return;
      }

      const el = hostRef.current;
      el.innerHTML = '';

      const checkRendered = () => {
        if (cancelled || !hostRef.current) return false;
        const ready =
          hostRef.current.childElementCount > 0 ||
          Boolean(hostRef.current.textContent?.trim());
        if (ready) {
          setSdkReady(true);
          observer?.disconnect();
          if (fallbackTimer) window.clearTimeout(fallbackTimer);
          return true;
        }
        return false;
      };

      observer = new MutationObserver(() => {
        checkRendered();
      });
      observer.observe(el, { childList: true, subtree: true, characterData: true });

      try {
        new window.TabbyPromo({
          selector: `#${containerId}`,
          currency: 'AED',
          price: validAmount.toFixed(2),
          installmentsCount: 4,
          lang: 'en',
          source: compact ? 'cart' : 'product',
          ...(TABBY_PUBLIC_KEY ? { publicKey: TABBY_PUBLIC_KEY } : {}),
          ...(TABBY_MERCHANT_CODE ? { merchantCode: TABBY_MERCHANT_CODE } : {}),
          theme: 'black',
        });

        // SDK synchronous-ව render කළොත් වහාම detect කරන්න
        if (!checkRendered()) {
          fallbackTimer = window.setTimeout(() => {
            if (!cancelled) checkRendered();
          }, 1500);
        }
      } catch {
        if (!cancelled) setSdkReady(false);
      }
    });

    return () => {
      cancelled = true;
      observer?.disconnect();
      if (fallbackTimer) window.clearTimeout(fallbackTimer);
    };
  }, [region, validAmount, containerId, compact]);

  if (region !== 'UAE' || validAmount <= 0) return null;

  const installment = (validAmount / 4).toFixed(2);

  return (
    <div className={className}>
      <div
        id={containerId}
        ref={hostRef}
        className={sdkReady ? 'min-h-[44px]' : 'min-h-[44px]'}
      />

      {!sdkReady && (
        <div className="mt-1 rounded-xl border border-[#D4AF37]/25 bg-obsidian/60 px-3.5 py-2.5 text-xs text-ivory/80 flex flex-wrap items-center justify-between gap-2">
          <span>
            Pay in 4 interest-free payments of{' '}
            <strong className="text-champagne">AED {installment}</strong> with Tabby
          </span>
          <button
            type="button"
            onClick={() => setInfoOpen(true)}
            className="text-[11px] font-medium text-gold underline hover:text-champagne"
          >
            Learn more
          </button>
        </div>
      )}

      <Modal open={infoOpen} onClose={() => setInfoOpen(false)} title="Pay later with Tabby">
        <div className="space-y-3 text-sm text-ivory/80">
          <p>
            Split your <strong className="text-champagne">AED {validAmount.toFixed(2)}</strong>{' '}
            order into 4 interest-free payments of{' '}
            <strong className="text-gold">AED {installment}</strong>.
          </p>
          <ul className="list-disc pl-5 space-y-1 text-xs text-ivory/65">
            <li>No interest or hidden fees when paid on time.</li>
            <li>Instant approval decision during checkout.</li>
            <li>Available for UAE (AED) orders.</li>
          </ul>
        </div>
      </Modal>
    </div>
  );
}