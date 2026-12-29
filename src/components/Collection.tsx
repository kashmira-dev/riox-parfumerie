import { useEffect, useMemo, useState } from 'react';
import { Loader2, ShoppingBag, ArrowRight, Star } from 'lucide-react';
import { getPerfumes, seedCatalog } from '@/services/dataService';
import { useStore } from '@/context/StoreContext';
import type { Perfume, SizeKey } from '@/types';
import PerfumeModal from '@/components/PerfumeModal';
import Reveal from '@/components/Reveal';

export type ShopCategory = 'Men' | 'Women' | 'Unisex' | 'Oud';

const CATEGORIES: ('All' | ShopCategory)[] = [
  'All',
  'Men',
  'Women',
  'Unisex',
  'Oud',
];

const isSoldOut = (p: Pick<Perfume, 'inStock' | 'stockQty'>): boolean =>
  p.inStock === false || (typeof p.stockQty === 'number' && p.stockQty <= 0);

function getPrimarySizeAndPrice(
  p: Perfume,
  currency: 'AED' | 'LKR',
): { size: SizeKey; price: number | undefined } {
  const entries = Object.entries(
    (p.prices ?? {}) as Record<string, { AED?: number; LKR?: number } | undefined>,
  ).filter(([, v]) => Boolean(v) && ((v!.AED ?? 0) > 0 || (v!.LKR ?? 0) > 0));

  if (entries.length === 0) {
    return { size: '100ml' as SizeKey, price: undefined };
  }

  const preferred = entries.find(([k]) => k === '50ml') ?? entries[0];
  const [sizeKey, priceObj] = preferred;
  const rawPrice = priceObj?.[currency];
  return {
    size: sizeKey as SizeKey,
    price: typeof rawPrice === 'number' && rawPrice > 0 ? rawPrice : undefined,
  };
}

function getNormalizedCategory(p: Perfume): ShopCategory | null {
  const raw = (p as Perfume & { category?: string }).category?.trim().toLowerCase();
  if (!raw) return null;
  if (raw === 'men' || raw === 'man' || raw === "men's") return 'Men';
  if (raw === 'women' || raw === 'woman' || raw === "women's") return 'Women';
  if (raw === 'unisex') return 'Unisex';
  if (raw === 'oud') return 'Oud';
  return null;
}

function matchesCategory(p: Perfume, selected: 'All' | ShopCategory): boolean {
  if (selected === 'All') return true;

  const explicitCategory = getNormalizedCategory(p);
  if (explicitCategory) {
    return explicitCategory === selected;
  }

  const hay = `${p.name} ${p.subtitle} ${p.family ?? ''}`.toLowerCase();
  if (selected === 'Oud') return hay.includes('oud');
  if (selected === 'Men') return /\b(men|man|noir|homme|royal)\b/.test(hay) && !hay.includes('oud');
  if (selected === 'Women') return /\b(women|woman|rose|jasmin|jasmine|velvet|femme)\b/.test(hay) && !hay.includes('oud');
  if (selected === 'Unisex') return !hay.includes('oud') && !/\b(men|man|homme|women|woman|femme)\b/.test(hay);
  return false;
}

export default function Collection() {
  const { format, currency, addToCart } = useStore();
  const [perfumes, setPerfumes] = useState<Perfume[]>([]);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState<'All' | ShopCategory>('All');
  const [selected, setSelected] = useState<Perfume | null>(null);
  const [addedId, setAddedId] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      setPerfumes(await getPerfumes());
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const seed = async () => {
    setLoading(true);
    try {
      await seedCatalog();
      await load();
    } finally {
      setLoading(false);
    }
  };

  const filtered = useMemo(
    () => perfumes.filter((p) => matchesCategory(p, category)),
    [perfumes, category],
  );

  const handleQuickAdd = (p: Perfume, defaultSize: SizeKey) => {
    if (isSoldOut(p)) return;
    addToCart(p, defaultSize);
    setAddedId(p.id);
    window.setTimeout(() => {
      setAddedId((curr) => (curr === p.id ? null : curr));
    }, 1200);
  };

  return (
    <section id="discovery" className="bg-[#F3EFE7] py-16 sm:py-24 text-[#0A0A0A] scroll-mt-24 overflow-hidden">
      <div className="max-w-7xl mx-auto px-3 sm:px-6">
        <Reveal className="text-center mb-8 sm:mb-10">
          <p className="text-[10px] sm:text-[11px] uppercase tracking-[0.35em] sm:tracking-[0.45em] text-[#8B6F3E]">
            Shop by Category
          </p>
          <h2 className="mt-3 sm:mt-4 font-serif text-3xl sm:text-5xl lg:text-6xl leading-tight">
            Every Flacon, <span className="italic text-[#B8860B]">Numbered by Hand</span>
          </h2>
        </Reveal>

        <div className="mb-8 sm:mb-10 flex items-center justify-start sm:justify-center gap-2 overflow-x-auto no-scrollbar pb-1">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`shrink-0 min-h-[40px] border px-4 sm:px-6 py-2 text-[10px] sm:text-[11px] uppercase tracking-[0.18em] transition-colors duration-200 ${
                category === cat
                  ? 'border-[#0A0A0A] bg-[#0A0A0A] text-[#F3EFE7]'
                  : 'border-[#0A0A0A]/25 text-[#1A1A1A]/85 hover:border-[#0A0A0A] hover:text-[#0A0A0A]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="flex justify-center py-20">
            <Loader2 className="animate-spin text-[#8B6F3E]" size={32} />
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-16 space-y-4">
            <p className="text-[#2B2B2B]/75">No fragrances found in {category}.</p>
            {perfumes.length === 0 && (
              <button
                type="button"
                onClick={seed}
                className="border border-[#0A0A0A]/40 px-6 py-2.5 text-[11px] uppercase tracking-[0.15em] text-[#0A0A0A] hover:bg-[#0A0A0A]/5 transition-colors"
              >
                Load Initial Catalog
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5">
            {filtered.map((p, i) => {
              const soldOut = isSoldOut(p);
              const { size: primarySize, price } = getPrimarySizeAndPrice(p, currency);
              const rating = Math.min(5, Math.max(4, Math.round((p.sillage + 3) / 1.4)));
              const itemCategory =
                getNormalizedCategory(p) ??
                (p.name.toLowerCase().includes('oud') ? 'Oud' : 'Unisex');
              const isAdded = addedId === p.id;

              return (
                <Reveal key={p.id} delay={(i % 4) * 60} className="min-w-0">
                  <div className="group bg-white border border-[#0A0A0A]/12 overflow-hidden transition-all duration-300 hover:border-[#C5A46D]/70 flex flex-col h-full min-w-0">
                    <div
                      onClick={() => setSelected(p)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelected(p);
                        }
                      }}
                      className="relative aspect-[4/5] overflow-hidden cursor-pointer bg-[#FAF8F5]"
                    >
                      <img
                        src={p.image}
                        alt={p.name}
                        loading="lazy"
                        decoding="async"
                        className={`h-full w-full object-cover transition-transform duration-500 group-hover:scale-105 ${
                          soldOut ? 'opacity-65 grayscale-[30%]' : ''
                        }`}
                      />
                      <span
                        className={`absolute top-2.5 left-2.5 sm:top-3 sm:left-3 px-2 sm:px-2.5 py-1 text-[8.5px] sm:text-[9px] font-semibold uppercase tracking-[0.16em] sm:tracking-[0.18em] ${
                          soldOut
                            ? 'bg-[#0A0A0A]/90 text-white'
                            : 'bg-[#0A0A0A]/85 text-[#F3EFE7] backdrop-blur-sm'
                        }`}
                      >
                        {soldOut ? 'Sold Out' : itemCategory}
                      </span>
                    </div>

                    <div className="p-3 sm:p-4 flex flex-col flex-1 min-w-0">
                      <h3 className="font-serif text-base sm:text-xl leading-snug truncate text-[#1A1A1A]">
                        {p.name}
                      </h3>
                      <p className="mt-0.5 text-[10.5px] sm:text-[11px] text-[#2B2B2B]/75 line-clamp-1">
                        {p.subtitle}
                      </p>

                      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-1.5">
                        <div className="flex items-center gap-0.5" aria-label={`${rating} out of 5 stars`}>
                          {Array.from({ length: 5 }, (_, s) => (
                            <Star
                              key={s}
                              size={10}
                              className={s < rating ? 'fill-[#B8860B] text-[#B8860B]' : 'text-[#0A0A0A]/20'}
                            />
                          ))}
                          <span className="ml-1 text-[9.5px] sm:text-[10px] text-[#2B2B2B]/65">{rating}.0</span>
                        </div>
                        <span className="text-[9px] sm:text-[10px] uppercase tracking-wider text-[#2B2B2B]/70 truncate">
                          {soldOut
                            ? 'Sold Out'
                            : typeof p.stockQty === 'number'
                              ? `${primarySize} · ${p.stockQty} left`
                              : primarySize}
                        </span>
                      </div>

                      <div className="mt-auto pt-3 border-t border-[#0A0A0A]/10 flex flex-col sm:flex-row sm:items-baseline justify-between gap-0.5">
                        <span className="font-serif text-base sm:text-lg font-medium text-[#1A1A1A] tabular-nums">
                          {price !== undefined ? format(price, price) : '—'}
                        </span>
                        {currency === 'AED' && price !== undefined && price >= 100 && !soldOut && (
                          <span className="text-[9.5px] sm:text-[10px] text-[#2B2B2B]/75">
                            4× AED {Math.ceil(price / 4)} Tabby
                          </span>
                        )}
                      </div>

                      <div className="mt-3 grid grid-cols-1 sm:grid-cols-5 gap-1.5 items-stretch">
                        <button
                          type="button"
                          onClick={() => setSelected(p)}
                          className="sm:col-span-3 min-h-[38px] border border-[#0A0A0A]/30 text-[9.5px] sm:text-[10px] font-semibold uppercase tracking-[0.14em] text-[#1A1A1A] transition-colors hover:border-[#0A0A0A] flex items-center justify-center gap-1"
                        >
                          Details <ArrowRight size={11} />
                        </button>
                        <button
                          type="button"
                          disabled={soldOut || price === undefined}
                          onClick={() => handleQuickAdd(p, primarySize)}
                          className="sm:col-span-2 min-h-[38px] bg-[#0A0A0A] text-[9.5px] sm:text-[10px] font-semibold uppercase tracking-[0.14em] text-[#F3EFE7] transition-colors hover:bg-[#222222] disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-1"
                        >
                          <ShoppingBag size={11} /> {soldOut ? 'Sold' : isAdded ? 'Added' : 'Add'}
                        </button>
                      </div>
                    </div>
                  </div>
                </Reveal>
              );
            })}
          </div>
        )}
      </div>

      <PerfumeModal perfume={selected} onClose={() => setSelected(null)} />
    </section>
  );
}
