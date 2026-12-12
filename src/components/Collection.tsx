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

function matchesCategory(p: Perfume, selected: 'All' | ShopCategory): boolean {
  if (selected === 'All') return true;

  const rawCategory = (p as Perfume & { category?: string }).category?.trim().toLowerCase();
  if (rawCategory) {
    if (selected === 'Men' && (rawCategory === 'men' || rawCategory === 'man' || rawCategory === "men's")) return true;
    if (selected === 'Women' && (rawCategory === 'women' || rawCategory === 'woman' || rawCategory === "women's")) return true;
    if (selected === 'Unisex' && rawCategory === 'unisex') return true;
    if (selected === 'Oud' && rawCategory === 'oud') return true;
  }

  const hay = `${p.name} ${p.subtitle} ${p.family ?? ''}`.toLowerCase();
  if (selected === 'Oud') return hay.includes('oud');
  if (selected === 'Men') return /\b(men|man|noir|homme|royal)\b/.test(hay);
  if (selected === 'Women') return /\b(women|woman|rose|jasmin|jasmine|velvet|femme)\b/.test(hay);
  if (selected === 'Unisex') return !hay.includes('oud');
  return true;
}

export default function Collection() {
  const { format, currency, addToCart } = useStore();
  const [perfumes, setPerfumes] = useState<Perfume[]>([]);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState<'All' | ShopCategory>('All');
  const [selected, setSelected] = useState<Perfume | null>(null);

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
  };

  return (
    <section id="discovery" className="bg-[#F3EFE7] py-24 text-[#0A0A0A] scroll-mt-24">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <Reveal className="text-center mb-10">
          <p className="text-[11px] uppercase tracking-[0.45em] text-[#8B6F3E]">Shop by Category</p>
          <h2 className="mt-4 font-serif text-5xl sm:text-6xl leading-tight">
            Every Flacon, <span className="italic text-[#B8860B]">Numbered by Hand</span>
          </h2>
        </Reveal>

        <div className="mb-10 flex flex-wrap justify-center gap-2">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`rounded-none border px-6 py-2.5 text-[11px] uppercase tracking-[0.18em] transition-colors duration-200 ${
                category === cat
                  ? 'border-[#0A0A0A] bg-[#0A0A0A] text-[#F3EFE7]'
                  : 'border-[#0A0A0A]/25 text-[#0A0A0A]/75 hover:border-[#0A0A0A] hover:text-[#0A0A0A]'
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
            <p className="text-[#0A0A0A]/55">No fragrances found in {category}.</p>
            {perfumes.length === 0 && (
              <button
                type="button"
                onClick={seed}
                className="rounded-none border border-[#0A0A0A]/40 px-6 py-2.5 text-[11px] uppercase tracking-[0.15em] text-[#0A0A0A] hover:bg-[#0A0A0A]/5 transition-colors"
              >
                Load Initial Catalog
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-5">
            {filtered.map((p, i) => {
              const soldOut = isSoldOut(p);
              const { size: primarySize, price } = getPrimarySizeAndPrice(p, currency);
              const rating = Math.min(5, Math.max(4, Math.round((p.sillage + 3) / 1.4)));
              const itemCategory =
                (p as Perfume & { category?: string }).category ||
                (p.name.toLowerCase().includes('oud') ? 'Oud' : 'Unisex');

              return (
                <Reveal key={p.id} delay={(i % 4) * 60}>
                  <div className="group bg-white border border-[#0A0A0A]/10 shadow-[0_2px_14px_rgba(10,10,10,0.05)] overflow-hidden transition-transform duration-300 hover:-translate-y-1 flex flex-col h-full">
                    <div
                      onClick={() => setSelected(p)}
                      className="relative aspect-[4/5] overflow-hidden cursor-pointer bg-[#FAF8F5]"
                    >
                      <img
                        src={p.image}
                        alt={p.name}
                        loading="lazy"
                        className={`h-full w-full object-cover transition-transform duration-500 group-hover:scale-105 ${
                          soldOut ? 'opacity-70 grayscale-[25%]' : ''
                        }`}
                      />
                      {soldOut && (
                        <span className="absolute top-2.5 right-2.5 bg-[#0A0A0A]/90 px-2.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-white">
                          Sold Out
                        </span>
                      )}
                      {!soldOut && (
                        <span className="absolute top-2.5 left-2.5 bg-[#0A0A0A] px-2.5 py-0.5 text-[8px] font-bold uppercase tracking-[0.16em] text-[#C5A46D]">
                          {itemCategory}
                        </span>
                      )}
                    </div>

                    <div className="p-3.5 sm:p-4 flex flex-col flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="font-serif text-lg sm:text-xl leading-snug truncate">{p.name}</h3>
                          <p className="mt-0.5 text-[11px] text-[#0A0A0A]/55 line-clamp-1">{p.subtitle}</p>
                        </div>
                        <span className="shrink-0 border border-[#C5A46D] px-1.5 py-0.5 text-[8px] uppercase tracking-wider text-[#8B6F3E]">
                          {itemCategory}
                        </span>
                      </div>

                      <div className="mt-2 flex items-center gap-1" aria-label={`${rating} out of 5 stars`}>
                        {Array.from({ length: 5 }, (_, s) => (
                          <Star
                            key={s}
                            size={11}
                            className={s < rating ? 'fill-[#C5A46D] text-[#C5A46D]' : 'text-[#0A0A0A]/15'}
                          />
                        ))}
                        <span className="ml-1 text-[9px] tracking-wide text-[#0A0A0A]/45">({rating}.0)</span>
                      </div>

                      <div className="mt-3 flex items-baseline justify-between">
                        <span className="font-serif text-base sm:text-lg font-medium text-[#8B6F3E]">
                          {price !== undefined ? format(price, price) : '—'}
                        </span>
                        <span className="text-[9px] uppercase tracking-wider text-[#0A0A0A]/50">
                          {soldOut
                            ? 'Sold Out'
                            : typeof p.stockQty === 'number'
                              ? `${primarySize} · ${p.stockQty} left`
                              : primarySize}
                        </span>
                      </div>

                      {currency === 'AED' && price !== undefined && price >= 100 && !soldOut && (
                        <p className="mt-1 text-[9px] text-[#0A0A0A]/45 leading-tight">
                          or 4× AED {Math.ceil(price / 4)} with Tabby
                        </p>
                      )}

                      <div className="mt-auto pt-3 grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          onClick={() => setSelected(p)}
                          className="border border-[#0A0A0A] bg-[#0A0A0A] py-2 text-[9px] font-semibold uppercase tracking-[0.14em] text-[#F3EFE7] transition-colors duration-200 hover:bg-transparent hover:text-[#0A0A0A] flex items-center justify-center gap-1"
                        >
                          Discover <ArrowRight size={10} />
                        </button>
                        <button
                          type="button"
                          disabled={soldOut || price === undefined}
                          onClick={() => handleQuickAdd(p, primarySize)}
                          className="border border-[#C5A46D] bg-gradient-to-r from-[#F7E7CE] via-[#D4AF37] to-[#B8860B] py-2 text-[9px] font-semibold uppercase tracking-[0.14em] text-[#0A0A0A] transition-colors duration-200 hover:brightness-105 disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-1"
                        >
                          <ShoppingBag size={10} /> {soldOut ? 'Sold Out' : 'Add'}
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