import { useEffect, useMemo, useState } from 'react';
import { Clock, Wind, Sparkles } from 'lucide-react';
import Modal from '@/components/Modal';
import TabbyPromo from '@/components/TabbyPromo';
import type { Perfume, SizeKey } from '@/types';
import { useStore, formatAED, formatLKR } from '@/context/StoreContext';

const isPerfumeSoldOut = (p: Pick<Perfume, 'inStock' | 'stockQty'>): boolean =>
  p.inStock === false || (typeof p.stockQty === 'number' && p.stockQty <= 0);

const getAvailableSizes = (perfume: Perfume | null): string[] => {
  if (!perfume?.prices) return [];
  const priceMap = perfume.prices as Record<string, { AED?: number; LKR?: number } | undefined>;
  return Object.entries(priceMap)
    .filter(([, entry]) => Boolean(entry) && ((entry!.AED ?? 0) > 0 || (entry!.LKR ?? 0) > 0))
    .map(([size]) => size);
};

function Meter({ value, max = 5 }: { value: number; max?: number }) {
  return (
    <div className="flex gap-1 shrink-0" aria-label={`${value} out of ${max}`}>
      {Array.from({ length: max }, (_, i) => (
        <span
          key={i}
          className={`h-1.5 w-4 sm:w-6 rounded-full ${i < value ? 'bg-gold' : 'bg-ivory/15'}`}
        />
      ))}
    </div>
  );
}

function NoteTier({ label, notes, tier }: { label: string; notes: string[]; tier: number }) {
  const widths = ['sm:max-w-[65%]', 'sm:max-w-[85%]', 'sm:max-w-full'];
  return (
    <div className={`mx-auto w-full ${widths[tier]} transition-all`}>
      <div
        className={`rounded-lg border px-3 sm:px-4 py-2.5 sm:py-3 text-center ${
          tier === 0
            ? 'border-gold/50 bg-gold/10'
            : tier === 1
              ? 'border-[#D4AF37]/30 bg-[#D4AF37]/5'
              : 'border-[#D4AF37]/15 bg-obsidian/40'
        }`}
      >
        <p className="text-[9.5px] sm:text-[10px] uppercase tracking-[0.22em] sm:tracking-[0.25em] text-ivory/50">
          {label}
        </p>
        <p className="mt-1 text-xs sm:text-sm text-champagne font-medium break-words">
          {notes.join(' • ')}
        </p>
      </div>
    </div>
  );
}

export default function PerfumeModal({ perfume, onClose }: { perfume: Perfume | null; onClose: () => void }) {
  const { addToCart, priceFor, currency } = useStore();
  const availableSizes = useMemo(() => getAvailableSizes(perfume), [perfume]);
  const [size, setSize] = useState<string>('');

  useEffect(() => {
    if (availableSizes.length > 0) {
      setSize((prev) => (availableSizes.includes(prev) ? prev : availableSizes[0]));
    } else {
      setSize('');
    }
  }, [availableSizes]);

  if (!perfume) return null;
  const soldOut = isPerfumeSoldOut(perfume);
  const activeSize = availableSizes.includes(size) ? size : availableSizes[0] ?? '';
  const price = activeSize ? priceFor(perfume, activeSize as SizeKey) : undefined;
  const aedPrice = activeSize ? perfume.prices?.[activeSize as SizeKey]?.AED : undefined;

  return (
    <Modal open={!!perfume} onClose={onClose} wide title={perfume.name}>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-8">
        <div className="space-y-4 sm:space-y-5 min-w-0">
          <div className="relative rounded-xl overflow-hidden border border-[#D4AF37]/20 bg-[#120F0C]">
            <img
              src={perfume.image}
              alt={perfume.name}
              loading="lazy"
              decoding="async"
              className="w-full aspect-[3/4] object-cover"
            />
            {soldOut && (
              <span className="absolute top-3 right-3 rounded bg-obsidian/90 border border-red-500/40 px-3 py-1 text-[10px] font-semibold uppercase tracking-widest text-red-300">
                Sold Out
              </span>
            )}
          </div>
          <p className="text-xs sm:text-sm leading-relaxed text-ivory/75">{perfume.description}</p>

          <div className="space-y-3 rounded-xl border border-[#D4AF37]/15 bg-obsidian/40 p-3.5 sm:p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-2 text-[11px] sm:text-xs uppercase tracking-wider text-ivory/50">
                <Clock size={13} className="shrink-0" /> Longevity
              </span>
              <span className="text-xs sm:text-sm text-champagne text-right">{perfume.longevity}</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-2 text-[11px] sm:text-xs uppercase tracking-wider text-ivory/50">
                <Wind size={13} className="shrink-0" /> Sillage
              </span>
              <Meter value={perfume.sillage} />
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-2 text-[11px] sm:text-xs uppercase tracking-wider text-ivory/50">
                <Sparkles size={13} className="shrink-0" /> Concentration
              </span>
              <span className="text-xs sm:text-sm text-champagne text-right">{perfume.concentration}</span>
            </div>
          </div>
        </div>

        <div className="space-y-5 sm:space-y-6 min-w-0">
          <p className="font-serif italic text-base sm:text-lg text-ivory/65">{perfume.subtitle}</p>

          <div>
            <p className="mb-3 text-[10px] uppercase tracking-[0.25em] sm:tracking-[0.3em] text-ivory/50 text-center">
              Olfactory Pyramid
            </p>
            <div className="space-y-2">
              <NoteTier tier={0} label="Top Notes" notes={perfume.topNotes} />
              <NoteTier tier={1} label="Heart Notes" notes={perfume.heartNotes} />
              <NoteTier tier={2} label="Base Notes" notes={perfume.baseNotes} />
            </div>
          </div>

          {availableSizes.length > 0 && (
            <div>
              <p className="mb-2 text-[10px] uppercase tracking-[0.25em] text-ivory/50">Select Size</p>
              <div className="flex flex-wrap gap-2">
                {availableSizes.map((s) => (
                  <button
                    key={s}
                    type="button"
                    disabled={soldOut}
                    onClick={() => setSize(s)}
                    className={`min-h-[40px] rounded-full border px-4 py-1.5 text-xs font-medium tracking-wide transition-all disabled:opacity-40 disabled:cursor-not-allowed ${
                      activeSize === s
                        ? 'border-gold bg-gold text-obsidian'
                        : 'border-[#D4AF37]/30 text-ivory/70 hover:border-gold hover:text-champagne'
                    }`}
                  >
                    {s === 'discovery' ? 'Discovery Set' : s}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#D4AF37]/20 bg-obsidian/40 px-4 sm:px-5 py-3.5 sm:py-4">
            <span className="text-[11px] sm:text-xs uppercase tracking-wider text-ivory/55">
              {activeSize ? `${activeSize === 'discovery' ? 'Discovery Set' : activeSize} — ` : ''}
              {currency}
            </span>
            <span className="font-serif text-xl sm:text-2xl text-brandgold tabular-nums">
              {price !== undefined && price > 0
                ? currency === 'AED'
                  ? formatAED(price)
                  : formatLKR(price)
                : '—'}
            </span>
          </div>

          {currency === 'AED' && !soldOut && aedPrice !== undefined && aedPrice > 0 && (
            <TabbyPromo amountAed={aedPrice} />
          )}

          <button
            type="button"
            disabled={soldOut || !activeSize}
            onClick={() => {
              if (soldOut || !activeSize) return;
              addToCart(perfume, activeSize as SizeKey);
              onClose();
            }}
            className="min-h-[46px] w-full rounded-none border border-brandgold bg-brandgold py-3.5 text-[11px] font-semibold uppercase tracking-[0.22em] text-midnight transition-all duration-300 hover:bg-transparent hover:text-brandgold disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {soldOut ? 'Out of Stock' : 'Add to Bag'}
          </button>
        </div>
      </div>
    </Modal>
  );
}

