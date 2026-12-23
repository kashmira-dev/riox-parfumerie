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

    const finish = (ok: boolean) => {
      if (!ok) tabbyCheckoutScriptPromise = null;
      resolve(ok && Boolean(window.TabbyCard));
    };

    if (existing) {
      if (window.TabbyCard) {
        resolve(true);
        return;
      }
      existing.addEventListener('load', () => finish(true), { once: true });
      existing.addEventListener('error', () => finish(false), { once: true });
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://checkout.tabby.ai/tabby-card.js';
    script.async = true;
    script.dataset.tabbyCard = 'true';
    script.onload = () => finish(true);
    script.onerror = () => finish(false);
    document.head.appendChild(script);
  });

  return tabbyCheckoutScriptPromise;
}

function getTabbyLogoUrl(): string {
  const base = import.meta.env.BASE_URL || '/';
  return `${base.endsWith('/') ? base : `${base}/`}assets/tabby-logo.svg`;
}

export function TabbyLogoBadge({ className = '' }: { className?: string }) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return null;
  }

  return (
    <img
      src={getTabbyLogoUrl()}
      alt="Tabby"
      className={`h-5 w-auto object-contain ${className}`}
      onError={() => setFailed(true)}
    />
  );
}

export default function TabbyCheckoutSnippet({
  amountAed,
  className = '',
}: TabbyCheckoutSnippetProps) {
  const { region } = useStore();
  const rawId = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const containerId = `tabby-card-${rawId}`;
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [sdkReady, setSdkReady] = useState(false);

  const validAmount = Number.isFinite(amountAed) && amountAed > 0 ? amountAed : 0;

  useEffect(() => {
    if (region !== 'UAE' || validAmount <= 0) {
      setSdkReady(false);
      return;
    }

    let cancelled = false;
    let observer: MutationObserver | null = null;
    let verifyTimer: number | undefined;

    setSdkReady(false);

    loadTabbyCheckoutScript().then((loaded) => {
      if (cancelled || !loaded || !window.TabbyCard || !hostRef.current) {
        if (!cancelled) setSdkReady(false);
        return;
      }

      const el = hostRef.current;
      el.innerHTML = '';

      const checkMounted = () => {
        if (cancelled || !hostRef.current) return false;
        const mounted =
          hostRef.current.childElementCount > 0 ||
          Boolean(hostRef.current.textContent?.trim());
        if (mounted) {
          setSdkReady(true);
          observer?.disconnect();
          if (verifyTimer) window.clearTimeout(verifyTimer);
          return true;
        }
        return false;
      };

      observer = new MutationObserver(() => {
        checkMounted();
      });
      observer.observe(el, { childList: true, subtree: true, characterData: true });

      try {
        new window.TabbyCard({
          selector: `#${containerId}`,
          currency: 'AED',
          price: validAmount.toFixed(2),
          installmentsCount: 4,
          lang: 'en',
          ...(TABBY_PUBLIC_KEY ? { publicKey: TABBY_PUBLIC_KEY } : {}),
          ...(TABBY_MERCHANT_CODE ? { merchantCode: TABBY_MERCHANT_CODE } : {}),
        });

        if (!checkMounted()) {
          verifyTimer = window.setTimeout(() => {
            if (!cancelled) checkMounted();
          }, 1500);
        }
      } catch {
        if (!cancelled) setSdkReady(false);
      }
    });

    return () => {
      cancelled = true;
      observer?.disconnect();
      if (verifyTimer) window.clearTimeout(verifyTimer);
    };
  }, [region, validAmount, containerId]);

  if (region !== 'UAE' || validAmount <= 0) return null;

  return (
    <div className={`box-border w-full min-w-0 max-w-full overflow-hidden ${className}`}>
      <div
        id={containerId}
        ref={hostRef}
        className={`box-border w-full min-w-0 max-w-full min-h-[48px] overflow-hidden rounded-xl border border-[#D4AF37]/25 ${
          sdkReady ? 'bg-white' : 'bg-obsidian/70'
        } [&>div]:!w-full [&>div]:!min-w-0 [&>div]:!max-w-full [&_iframe]:!block [&_iframe]:!w-full [&_iframe]:!min-w-0 [&_iframe]:!max-w-full`}
      />
      {!sdkReady && (
        <div className="mt-2 rounded-xl border border-[#D4AF37]/25 bg-obsidian/60 px-3.5 py-2.5 flex items-center justify-between gap-3">
          <TabbyLogoBadge />
        </div>
      )}
    </div>
  );
}