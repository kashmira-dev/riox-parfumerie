import { useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '@/context/StoreContext';
import { getPerfumes, uploadImage } from '@/services/dataService';
import {
  subscribeToFeedbacks,
  createFeedback,
  type ReviewItem,
} from '@/services/feedbackService';
import {
  ChevronLeft,
  ChevronRight,
  Play,
  X,
  Star,
  ShieldCheck,
  Sparkles,
  Droplet,
  Flower2,
  Citrus,
  Gem,
  Camera,
  Plus,
  Quote,
  CheckCircle2,
  Loader2,
  ShoppingBag,
  Gift,
} from 'lucide-react';
import type { Perfume, SizeKey } from '@/types';
import PerfumeModal from '@/components/PerfumeModal';
import Reveal from '@/components/Reveal';

import reel1Video from '../public/reel-1.mp4';
import reel2Video from '../public/reel-4.mp4';
import reel3Video from '../public/reel-3.mp4';
import reel4Video from '../public/reel-2.mp4';
import reel5Video from '../public/reel-7.mp4';
import stageBg from '../public/riox-stage.png.jpeg';
import motionBg from '../public/bg14.png';

const IMG = (id: string, w = 800) => `https://images.unsplash.com/${id}?q=80&w=${w}&auto=format&fit=crop`;

function resolveSizeAndPrice(
  p: Perfume,
  currency: 'AED' | 'LKR',
  preferredKeys: string[] = ['50ml', '100ml', '30ml', 'discovery'],
): { size: SizeKey; price: number | undefined } {
  const entries = Object.entries(
    (p.prices ?? {}) as Record<string, { AED?: number; LKR?: number } | undefined>,
  ).filter(([, v]) => Boolean(v) && ((v!.AED ?? 0) > 0 || (v!.LKR ?? 0) > 0));

  if (entries.length === 0) {
    return { size: '100ml' as SizeKey, price: undefined };
  }

  const matched =
    preferredKeys.map((k) => entries.find(([key]) => key === k)).find(Boolean) ?? entries[0];
  const [sizeKey, priceObj] = matched;
  const rawPrice = priceObj?.[currency];
  return {
    size: sizeKey as SizeKey,
    price: typeof rawPrice === 'number' && rawPrice > 0 ? rawPrice : undefined,
  };
}

/* ─── Section 2 — Signature Collection (4-Card Page Carousel + Warm Ivory Contrast) ─── */
interface SignatureCarouselProps {
  excludeIds?: string[];
}

const SIGNATURE_PAGE_SIZE = 4;

export function SignatureCarousel({ excludeIds = [] }: SignatureCarouselProps) {
  const { format, currency, region } = useStore();
  const [perfumes, setPerfumes] = useState<Perfume[]>([]);
  const [selected, setSelected] = useState<Perfume | null>(null);
  const [pageIdx, setPageIdx] = useState(0);
  const trackRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    getPerfumes().then(setPerfumes);
  }, []);

  const featuredList = useMemo(() => {
    const excluded = new Set(excludeIds);
    const filtered = perfumes.filter((p) => !excluded.has(p.id));
    return (filtered.length > 0 ? filtered : perfumes).slice(0, 8);
  }, [perfumes, excludeIds]);

  const pages = useMemo(() => {
    const chunks: Perfume[][] = [];
    for (let i = 0; i < featuredList.length; i += SIGNATURE_PAGE_SIZE) {
      chunks.push(featuredList.slice(i, i + SIGNATURE_PAGE_SIZE));
    }
    return chunks;
  }, [featuredList]);

  const totalPages = pages.length;

  useEffect(() => {
    if (totalPages > 0 && pageIdx >= totalPages) {
      setPageIdx(0);
    }
  }, [totalPages, pageIdx]);

  const goToPage = (nextPage: number) => {
    if (totalPages === 0) return;
    const wrapped = ((nextPage % totalPages) + totalPages) % totalPages;
    setPageIdx(wrapped);
    trackRef.current?.scrollTo({
      left: wrapped * (trackRef.current?.clientWidth || 0),
      behavior: 'smooth',
    });
  };

  return (
    <section
      id="collection"
      className="bg-[#EFE9DE] py-14 sm:py-16 lg:py-20 scroll-mt-20 overflow-hidden border-y border-[#C5A46D]/45"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <Reveal className="flex items-end justify-between gap-6 mb-8 sm:mb-10">
          <div className="min-w-0">
            <div className="h-px w-16 mb-3.5 bg-[#8B650E]" />
            <p className="text-[10px] uppercase tracking-[0.38em] text-[#7A5708] font-semibold">
              Featured Perfume Products
            </p>
            <h2 className="mt-2 font-serif text-3xl sm:text-5xl text-[#12100E] leading-tight">
              Signature <span className="italic text-[#8B650E]">Collection</span>
            </h2>
          </div>

          <div className="flex items-center gap-2.5">
            {totalPages > 1 && (
              <div className="hidden sm:flex items-center gap-1.5 mr-2">
                {pages.map((_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => goToPage(idx)}
                    aria-label={`Go to page ${idx + 1}`}
                    className={`h-2 rounded-full transition-all duration-300 ${
                      pageIdx === idx
                        ? 'w-6 bg-[#12100E]'
                        : 'w-2 bg-[#12100E]/25 hover:bg-[#8B650E]'
                    }`}
                  />
                ))}
              </div>
            )}
            <button
              type="button"
              onClick={() => goToPage(pageIdx - 1)}
              aria-label="Previous 4 fragrances"
              className="h-11 w-11 border border-[#12100E]/30 bg-[#FAF7F2] text-[#12100E] hover:border-[#12100E] hover:bg-[#12100E] hover:text-[#F7E7CE] shadow-sm transition-all duration-200 flex items-center justify-center"
            >
              <ChevronLeft size={17} />
            </button>
            <button
              type="button"
              onClick={() => goToPage(pageIdx + 1)}
              aria-label="Next 4 fragrances"
              className="h-11 w-11 border border-[#12100E]/30 bg-[#FAF7F2] text-[#12100E] hover:border-[#12100E] hover:bg-[#12100E] hover:text-[#F7E7CE] shadow-sm transition-all duration-200 flex items-center justify-center"
            >
              <ChevronRight size={17} />
            </button>
          </div>
        </Reveal>

        <div
          ref={trackRef}
          className="no-scrollbar flex overflow-x-auto snap-x snap-mandatory scroll-smooth"
        >
          {pages.map((group, pageIndex) => (
            <div
              key={pageIndex}
              className="w-full shrink-0 snap-start grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 lg:gap-5"
            >
              {group.map((p, i) => {
                const { size: defaultSize, price } = resolveSizeAndPrice(p, currency);
                const soldOut = p.inStock === false || (typeof p.stockQty === 'number' && p.stockQty <= 0);
                const catLabel =
                  (p as Perfume & { category?: string }).category ??
                  (p.name.toLowerCase().includes('oud') ? 'Oud' : 'Unisex');

                return (
                  <Reveal
                    key={p.id}
                    delay={i * 45}
                    className="min-w-0"
                  >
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
                      className="group relative cursor-pointer bg-[#FAF7F2] border border-[#12100E]/18 hover:border-[#8B650E] hover:-translate-y-1.5 shadow-[0_8px_24px_rgba(18,16,14,0.08)] hover:shadow-[0_18px_38px_rgba(18,16,14,0.22),0_0_0_1px_rgba(184,134,11,0.45)] transition-all duration-300 flex flex-col h-full overflow-hidden"
                    >
                      <div className="relative aspect-[4/4.4] overflow-hidden bg-[#E6DFD2] border-b border-[#12100E]/15">
                        <img
                          src={p.image}
                          alt={p.name}
                          loading="lazy"
                          decoding="async"
                          className={`h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105 ${
                            soldOut ? 'opacity-60 grayscale-[25%]' : ''
                          }`}
                        />
                        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#12100E]/55 via-[#12100E]/10 to-transparent opacity-60 group-hover:opacity-90 transition-opacity duration-300" />
                        <span className="absolute top-2.5 left-2.5 bg-[#12100E]/90 text-[#F7E7CE] border border-[#D4AF37]/40 px-2 py-0.5 text-[8.5px] font-semibold uppercase tracking-[0.2em]">
                          {catLabel}
                        </span>
                      </div>

                      <div className="p-3 sm:p-4 flex flex-col flex-1 justify-between bg-[#FAF7F2] group-hover:bg-[#FFFDF9] transition-colors duration-300 min-w-0">
                        <div className="min-w-0">
                          <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-0.5 sm:gap-2">
                            <h3 className="font-serif text-base sm:text-lg text-[#12100E] group-hover:text-[#6E4F07] transition-colors duration-200 truncate">
                              {p.name}
                            </h3>
                            <span className="shrink-0 font-serif text-sm sm:text-base font-semibold text-[#12100E] group-hover:text-[#8B650E] transition-colors duration-200 tabular-nums">
                              {price !== undefined ? format(price, price) : '—'}
                            </span>
                          </div>
                          <p className="mt-1 text-[11px] sm:text-xs text-[#2B2B2B]/80 line-clamp-2 leading-relaxed">
                            {p.subtitle}
                          </p>
                          <p className="mt-2 text-[9.5px] font-medium uppercase tracking-[0.18em] text-[#5C441E] truncate">
                            {defaultSize === 'discovery' ? 'Set' : defaultSize} · {region === 'UAE' ? 'AED' : 'LKR'}
                          </p>
                        </div>

                        <div className="mt-3.5 pt-3 border-t border-[#12100E]/15 group-hover:border-[#8B650E]/45 flex items-center transition-colors duration-300">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelected(p);
                            }}
                            className="group/btn relative min-h-[38px] w-full overflow-hidden rounded-sm border border-[#12100E]/85 bg-[#12100E] group-hover:bg-gradient-to-r group-hover:from-[#12100E] group-hover:via-[#2A200B] group-hover:to-[#12100E] text-[#F7E7CE] group-hover:text-[#F5D061] shadow-sm group-hover:shadow-[0_8px_20px_rgba(18,16,14,0.28)] py-2 text-[10px] font-semibold uppercase tracking-[0.22em] transition-all duration-300"
                          >
                            <span className="pointer-events-none absolute inset-y-0 -left-full w-1/2 -skew-x-25 bg-gradient-to-r from-transparent via-[#F5D061]/30 to-transparent transition-transform duration-700 ease-out group-hover/btn:translate-x-[350%]" />
                            <span className="relative z-10">
                              {soldOut ? 'Sold Out · View' : 'View'}
                            </span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </Reveal>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      <PerfumeModal perfume={selected} onClose={() => setSelected(null)} />
    </section>
  );
}

/* ─── Section 3 — The Perfume in Motion ─── */
const OLFACTORY_STAGES = [
  {
    id: '01 · Opening',
    title: 'Saffron & Crimson Rose',
    detail: 'Spiced Persian saffron threads and dew-kissed Damask rose petals ignite on warm skin within seconds.',
    notes: ['Persian Saffron', 'Damask Rose', 'Wild Honey'],
    projection: 'Intimate Radiance',
    hours: '0 – 2 HRS',
    auraColor: 'rgba(247, 231, 206, 0.24)',
    ringScale: 'scale-90',
  },
  {
    id: '02 · Heart',
    title: 'Velvet Amber & Labdanum',
    detail: 'A molten heart of golden amber resin and nocturnal jasmine wraps the silhouette in magnetic warmth.',
    notes: ['Golden Amber', 'Nocturnal Jasmine', 'Labdanum'],
    projection: 'Magnetic Sillage',
    hours: '2 – 6 HRS',
    auraColor: 'rgba(212, 175, 55, 0.30)',
    ringScale: 'scale-100',
  },
  {
    id: '03 · Sillage',
    title: 'Aged Oud & Smoked Resin',
    detail: 'Deep Cambodian agarwood and dark cedar anchor an unforgettable trail lasting well beyond midnight.',
    notes: ['Cambodian Oud', 'Smoked Cedar', 'Black Resin'],
    projection: '14H+ Royal Trail',
    hours: '6 – 14+ HRS',
    auraColor: 'rgba(184, 134, 11, 0.38)',
    ringScale: 'scale-110',
  },
];

export function PerfumeInMotion() {
  const [stageIdx, setStageIdx] = useState(0);
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });
  const activeStage = OLFACTORY_STAGES[stageIdx];

  useEffect(() => {
    const timer = setInterval(() => {
      setStageIdx((prev) => (prev + 1) % OLFACTORY_STAGES.length);
    }, 4500);
    return () => clearInterval(timer);
  }, []);

  const handleMouseMove = (e: React.MouseEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width - 0.5) * 10;
    const y = ((e.clientY - rect.top) / rect.height - 0.5) * 6;
    setMousePos({ x, y });
  };

  return (
    <section
      onMouseMove={handleMouseMove}
      onMouseLeave={() => setMousePos({ x: 0, y: 0 })}
      className="relative min-h-[600px] lg:min-h-[680px] py-10 flex items-center bg-[#060504] overflow-hidden border-y border-[#D4AF37]/25"
    >
      <div
        className="absolute inset-0 pointer-events-none select-none overflow-hidden"
        style={{
          transform: `translate3d(${mousePos.x}px, ${mousePos.y}px, 0)`,
          transition: 'transform 0.35s ease-out',
        }}
      >
        <img
          src={motionBg}
          alt="RIOX Majestic — Olfactory Composition"
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover object-[58%_85%] scale-[1.02] origin-[55%_85%] brightness-110 contrast-110 saturate-115"
        />
        <div
          className={`absolute right-[18%] top-1/2 -translate-y-1/2 h-[360px] w-[360px] rounded-full border border-[#D4AF37]/30 transition-all duration-1000 ${activeStage.ringScale}`}
        />
        <div
          className={`absolute right-[12%] top-1/2 -translate-y-1/2 h-[480px] w-[480px] rounded-full border border-[#F7E7CE]/15 transition-all duration-1000 ${activeStage.ringScale}`}
        />
      </div>

      <div className="absolute inset-0 bg-gradient-to-r from-[#060504]/90 via-[#060504]/60 via-48% to-transparent z-[3] pointer-events-none" />
      <div className="absolute inset-y-0 left-0 w-full lg:w-[52%] bg-[radial-gradient(circle_at_24%_50%,rgba(6,5,4,0.72),transparent_78%)] z-[3] pointer-events-none" />
      <div className="absolute inset-x-0 top-0 h-12 bg-gradient-to-b from-[#060504] to-transparent z-[3] pointer-events-none" />
      <div className="absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-[#060504] to-transparent z-[3] pointer-events-none" />

      <div
        className="absolute inset-0 pointer-events-none transition-all duration-1000 z-[4]"
        style={{
          background: `radial-gradient(circle at 72% 52%, ${activeStage.auraColor}, transparent 48%)`,
        }}
      />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 w-full py-4">
        <div className="max-w-lg lg:max-w-[540px]">
          <Reveal direction="left">
            <p className="text-[10px] sm:text-[10.5px] uppercase tracking-[0.34em] sm:tracking-[0.42em] text-[#E6D0A1] font-medium">
              Olfactory Pyramid · Interactive Sillage
            </p>

            <h2 className="mt-2.5 font-serif text-3xl sm:text-5xl lg:text-[54px] font-medium text-[#F9F6F0] leading-[1.03] drop-shadow-[0_4px_20px_rgba(0,0,0,0.95)]">
              The Perfume{' '}
              <span className="italic font-normal text-transparent bg-clip-text bg-gradient-to-r from-[#F7E7CE] via-[#E6D0A1] to-[#C8A252]">
                in Motion
              </span>
            </h2>

            <p className="mt-2.5 text-[#F9F6F0]/85 text-xs sm:text-sm leading-relaxed font-light">
              Trace how RIOX evolves across three sensory acts — from luminous first mist to
              lingering midnight sillage.
            </p>

            <div className="mt-4 flex flex-wrap gap-2">
              {OLFACTORY_STAGES.map((st, idx) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setStageIdx(idx)}
                  className={`min-h-[36px] px-3.5 py-1.5 rounded-full text-[9.5px] uppercase tracking-[0.2em] border transition-all duration-300 ${
                    stageIdx === idx
                      ? 'border-[#F7E7CE] bg-gradient-to-r from-[#F7E7CE] via-[#E6D0A1] to-[#C8A252] text-[#080706] font-semibold shadow-[0_0_20px_rgba(212,175,55,0.45)]'
                      : 'border-[#D4AF37]/35 bg-black/70 backdrop-blur-md text-[#F9F6F0]/80 hover:border-[#E6D0A1] hover:text-white'
                  }`}
                >
                  {st.id}
                </button>
              ))}
            </div>

            <div
              key={activeStage.id}
              className="relative mt-3.5 bg-[#090706]/94 backdrop-blur-xl border border-[#D4AF37]/45 rounded-2xl p-4 sm:p-5 shadow-[0_18px_45px_rgba(0,0,0,0.92)] transition-all duration-500 animate-fade-in"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-[9.5px] uppercase tracking-[0.22em] text-[#E6D0A1]">
                <span>{activeStage.projection}</span>
                <span className="px-2.5 py-0.5 rounded-full bg-[#D4AF37]/15 border border-[#D4AF37]/40 text-[#F7E7CE]">
                  {activeStage.hours}
                </span>
              </div>

              <h3 className="mt-1.5 font-serif text-xl sm:text-[26px] text-[#F9F6F0] leading-tight">
                {activeStage.title}
              </h3>

              <p className="mt-1.5 text-xs text-[#F9F6F0]/85 leading-relaxed font-light">
                {activeStage.detail}
              </p>

              <div className="mt-3 flex flex-wrap gap-1.5">
                {activeStage.notes.map((note) => (
                  <span
                    key={note}
                    className="px-2.5 py-0.5 rounded-full border border-white/15 bg-white/[0.04] text-[9.5px] tracking-wider text-[#F7E7CE]"
                  >
                    ✦ {note}
                  </span>
                ))}
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-4 sm:gap-6">
              <a
                href="#collection"
                className="inline-block rounded-full bg-gradient-to-r from-[#F7E7CE] via-[#E6D0A1] to-[#C8A252] text-[#080706] hover:brightness-110 px-7 sm:px-8 py-3 text-[10px] font-semibold uppercase tracking-[0.22em] shadow-[0_10px_28px_rgba(212,175,55,0.3)] transition-all duration-300"
              >
                Discover The Extraits
              </a>
              <span className="text-[10px] uppercase tracking-[0.22em] text-[#E6D0A1]/80">
                32% Extrait Concentration
              </span>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

/* ─── Section 4 — Notes & Materials ─── */
const MATERIALS = [
  { img: 'photo-1550684848-fac1c5b4e853', label: 'Raw Oud', note: 'Assam & Cambodi agarwood' },
  { img: 'photo-1532336414038-cf19250c5757', label: 'Damask Rose', note: 'Absolute, Grasse' },
  { img: 'photo-1596040033229-a9821ebd058d', label: 'Warm Spices', note: 'Cinnamon, saffron, cardamom' },
  { img: 'photo-1509358271058-acd22cc93898', label: 'Aged Amber', note: 'Labdanum & benzoin resin' },
];

export function NotesMaterials() {
  return (
    <section id="materials" className="relative bg-ink py-20 sm:py-28 scroll-mt-20 overflow-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 grid lg:grid-cols-2 gap-12 lg:gap-16 items-center">
        <Reveal direction="left">
          <p className="text-[11px] uppercase tracking-[0.4em] sm:tracking-[0.45em] text-[#C5A46D]">
            A Master&apos;s Voice
          </p>
          <h2 className="mt-4 sm:mt-5 font-serif text-4xl sm:text-6xl text-softwhite leading-[1.08]">
            Notes &amp; <span className="italic text-gold-foil">Materials</span>
          </h2>
          <div className="mt-6 sm:mt-7 h-px w-24 bg-gradient-to-r from-[#C5A46D] to-transparent" />
          <p className="mt-6 sm:mt-8 text-softwhite/70 leading-relaxed max-w-lg text-sm sm:text-base">
            Luxury raw materials only: raw oud, aged amber resin, Damask rose and warm spices —
            sourced at origin, rested in steel, and weighed by hand. Nothing synthetic hides in
            the shadow of a beautiful name.
          </p>
          <ul className="mt-6 sm:mt-8 space-y-3 text-sm text-softwhite/75">
            {['Rare Cambodian & Assam oud', 'Ceylonese sandalwood and cinnamon bark', 'Wild jasmine & Damask rose absolutes'].map((m) => (
              <li key={m} className="flex items-center gap-3">
                <Sparkles size={13} className="text-[#C5A46D] shrink-0" /> {m}
              </li>
            ))}
          </ul>
        </Reveal>
        <div className="flex lg:grid lg:grid-cols-2 overflow-x-auto lg:overflow-visible snap-x snap-mandatory gap-3 lg:gap-4 pb-2 lg:pb-0 no-scrollbar">
          {MATERIALS.map((m, i) => (
            <Reveal
              key={m.label}
              delay={i * 120}
              className={`shrink-0 lg:shrink w-[200px] sm:w-[240px] lg:w-auto snap-start ${i % 2 === 1 ? 'lg:translate-y-8' : ''}`}
            >
              <div className="group relative overflow-hidden border border-[#C5A46D]/30">
                <img
                  src={IMG(m.img, 600)}
                  alt={m.label}
                  loading="lazy"
                  decoding="async"
                  className="aspect-[4/5] w-full object-cover opacity-80 transition-all duration-700 group-hover:opacity-100 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/20 to-transparent" />
                <div className="absolute bottom-4 inset-x-4">
                  <p className="font-serif text-xl text-softwhite">{m.label}</p>
                  <p className="text-[10px] uppercase tracking-[0.2em] text-[#C5A46D]/90 mt-1">{m.note}</p>
                </div>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ─── Section 6 — The RIOX Signature Interactive Podium Stage ─── */
export function RioxSignatureBanner() {
  const { format, currency } = useStore();
  const [perfumes, setPerfumes] = useState<Perfume[]>([]);
  const [activeIdx, setActiveIdx] = useState(0);
  const [selected, setSelected] = useState<Perfume | null>(null);
  const bannerRef = useRef<HTMLElement>(null);
  const [parallaxY, setParallaxY] = useState(0);

  useEffect(() => {
    getPerfumes().then((list) => setPerfumes(list.slice(0, 4)));
  }, []);

  useEffect(() => {
    const onScroll = () => {
      const el = bannerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const progress = (window.innerHeight - rect.top) / (window.innerHeight + rect.height);
      setParallaxY((progress - 0.5) * 32);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const featured = perfumes[activeIdx] ?? perfumes[0];
  const { price: featuredPrice } = featured
    ? resolveSizeAndPrice(featured, currency)
    : { price: undefined };

  return (
    <section
      ref={bannerRef}
      className="relative bg-black py-16 sm:py-20 lg:py-24 overflow-hidden flex items-center border-y border-[#C5A46D]/30"
    >
      <div
        className="absolute -inset-16 bg-black pointer-events-none"
        style={{
          transform: `translate3d(0, ${parallaxY}px, 0) scale(1.04)`,
          transition: 'transform 0.15s ease-out',
        }}
      >
        <img
          src={stageBg}
          alt="RioX Luxury Perfumes Stage"
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover object-[18%_12%] md:object-[left_12%] opacity-80 animate-slow-drift"
        />
      </div>

      <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/45 to-black/60 pointer-events-none" />
      <div className="absolute inset-0 bg-gradient-to-r from-black/35 via-black/70 to-black/92 pointer-events-none" />

      <span
        className="silk-ribbon h-32 w-[140%] -left-[20%] top-[16%] opacity-55 pointer-events-none"
        style={{ '--tilt': '-6deg' } as React.CSSProperties}
      />
      <span
        className="silk-ribbon h-20 w-[130%] -left-[15%] top-[68%] opacity-45 pointer-events-none"
        style={{ '--tilt': '5deg', animationDelay: '-5s' } as React.CSSProperties}
      />
      <span className="mist-wisp h-80 w-80 bg-[#D4AF37]/20 -bottom-8 left-[14%] pointer-events-none" />
      <span
        className="mist-wisp h-96 w-96 bg-[#F7E7CE]/15 -top-8 right-[12%] pointer-events-none"
        style={{ animationDelay: '-4s' }}
      />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 w-full">
        <div className="grid lg:grid-cols-12 gap-8 items-center">
          <div className="hidden lg:block lg:col-span-5" />

          <div className="lg:col-span-7 text-center lg:text-left min-w-0">
            <Reveal>
              <div className="inline-flex items-center gap-2.5 mb-2">
                <span className="h-px w-8 bg-[#C5A46D]" />
                <p className="text-[10px] uppercase tracking-[0.42em] text-[#E5C585] font-medium">
                  The House Seal
                </p>
              </div>

              <h2 className="font-serif text-4xl sm:text-6xl text-softwhite drop-shadow-[0_6px_24px_rgba(0,0,0,0.95)]">
                The RIOX <span className="italic text-gold-foil">Signature</span>
              </h2>

              <p className="mt-3 text-softwhite/85 text-xs sm:text-sm leading-relaxed max-w-lg mx-auto lg:mx-0 drop-shadow-[0_2px_10px_rgba(0,0,0,0.95)]">
                Smell Iconic. Feel Powerful. Select a signature extrait on the marble pedestal to
                explore its notes and concentration.
              </p>

              {perfumes.length > 0 && (
                <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3 max-w-xl mx-auto lg:mx-0">
                  {perfumes.map((p, idx) => {
                    const isActive = idx === activeIdx;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onMouseEnter={() => setActiveIdx(idx)}
                        onClick={() => setSelected(p)}
                        className={`group relative overflow-hidden bg-black/75 backdrop-blur-md border transition-all duration-500 p-1.5 text-center min-w-0 ${
                          isActive
                            ? 'border-[#D4AF37] -translate-y-1.5 shadow-[0_14px_32px_rgba(212,175,55,0.35)]'
                            : 'border-[#C5A46D]/30 hover:border-[#D4AF37]/80 hover:-translate-y-1'
                        }`}
                      >
                        <div className="aspect-[4/5] overflow-hidden bg-black/40">
                          <img
                            src={p.image}
                            alt={p.name}
                            loading="lazy"
                            decoding="async"
                            className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-110"
                          />
                        </div>
                        <p className="mt-1.5 font-serif text-xs text-softwhite truncate">
                          {p.name}
                        </p>
                        <p className="text-[8px] uppercase tracking-[0.16em] text-[#D4AF37] mt-0.5">
                          Quick View
                        </p>
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="mt-6 flex flex-wrap items-center justify-center lg:justify-start gap-3">
                {featured && (
                  <button
                    type="button"
                    onClick={() => setSelected(featured)}
                    className="btn-gold-gradient btn-gold-sweep min-h-[42px] px-7 py-3 text-[10px] font-semibold uppercase tracking-[0.22em] shadow-[0_10px_28px_rgba(212,175,55,0.35)]"
                  >
                    Inspect {featured.name}
                    {featuredPrice !== undefined ? ` · ${format(featuredPrice, featuredPrice)}` : ''}
                  </button>
                )}
                <a
                  href="#collection"
                  className="min-h-[42px] inline-flex items-center border border-[#C5A46D]/60 bg-black/65 backdrop-blur-md px-6 py-3 text-[10px] uppercase tracking-[0.2em] text-champagne hover:border-[#D4AF37] hover:bg-[#D4AF37]/15 transition-all duration-300"
                >
                  Full Collection
                </a>
              </div>
            </Reveal>
          </div>
        </div>
      </div>

      <PerfumeModal perfume={selected} onClose={() => setSelected(null)} />
    </section>
  );
}

/* ─── Atelier reels + Firestore Live-Synced Customer Photo & Comment Display ─── */
const REELS = [
  {
    video: reel1Video,
    poster: IMG('photo-1541643600914-78b084683601', 600),
    label: 'Noir Oud — Unboxing',
    pinUrl: 'https://www.pinterest.com/pin/1085719422750151060/',
  },
  {
    video: reel2Video,
    poster: IMG('photo-1588405748880-12d1d2a59f75', 600),
    label: 'The Atelier — Dubai',
    pinUrl: 'https://www.pinterest.com/pin/897764506986072057/',
  },
  {
    video: reel3Video,
    poster: IMG('photo-1616949755610-8c9bbc08f138', 600),
    label: 'Sealing by Hand',
    pinUrl: 'https://www.pinterest.com/pin/967429563950281014/',
  },
  {
    video: reel4Video,
    poster: IMG('photo-1608528577891-eb055944f2e7', 600),
    label: 'Coffret Presentation',
    pinUrl: 'https://www.pinterest.com/pin/1140888518132816316/',
  },
];

function formatCollectorName(raw: string): string {
  const cleaned = raw.trim().replace(/\s+/g, ' ');
  if (!cleaned) return 'Collector';
  return cleaned
    .split(' ')
    .map((part) => (part.length ? part[0].toUpperCase() + part.slice(1) : ''))
    .join(' ');
}

export function Atelier() {
  const [activeReel, setActiveReel] = useState<(typeof REELS)[number] | null>(null);
  const [reviews, setReviews] = useState<ReviewItem[]>([]);

  useEffect(() => {
    const unsubscribe = subscribeToFeedbacks((items) => {
      setReviews(items);
    });
    return () => unsubscribe();
  }, []);

  const [formOpen, setFormOpen] = useState(false);
  const [name, setName] = useState('');
  const [city, setCity] = useState('');
  const [fragrance, setFragrance] = useState('');
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submittedBanner, setSubmittedBanner] = useState(false);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      alert('Please select a valid image file (JPG, PNG, WEBP).');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      alert('Please select a photo under 5 MB.');
      return;
    }

    setUploadingPhoto(true);
    try {
      const uploadedUrl = await uploadImage(file, 'feedbacks');
      setPhotoUrl(uploadedUrl);
    } catch (err) {
      console.error('Failed to upload feedback photo:', err);
      alert('Photo upload failed. Please try again.');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !comment.trim() || submitting || uploadingPhoto) return;

    setSubmitting(true);
    try {
      const safeAvatar =
        photoUrl && !photoUrl.startsWith('data:') ? photoUrl : null;

      await createFeedback({
        name: formatCollectorName(name),
        city: city.trim() || 'Dubai & Colombo',
        fragrance: fragrance.trim() || 'RIOX Extrait',
        rating,
        text: comment.trim(),
        avatar: safeAvatar,
      });

      setName('');
      setCity('');
      setFragrance('');
      setRating(5);
      setComment('');
      setPhotoUrl('');
      setFormOpen(false);
      setSubmittedBanner(true);
      setTimeout(() => setSubmittedBanner(false), 4000);
    } catch (err) {
      console.error('Failed to publish review:', err);
      alert('Could not save feedback to database. Check Firestore rules.');
    } finally {
      setSubmitting(false);
    }
  };

  const shouldScroll = reviews.length >= 4;
  const displayReviews = shouldScroll ? [...reviews, ...reviews] : reviews;

  return (
    <section id="atelier" className="bg-white py-16 sm:py-20 border-t border-[#E8DFD1] scroll-mt-20 overflow-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <Reveal className="text-center mb-10 sm:mb-12">
          <p className="text-[11px] uppercase tracking-[0.45em] text-[#8B650E] font-medium">Atelier Reels</p>
          <h2 className="mt-3 font-serif text-3xl sm:text-5xl text-[#12100E]">Inside the Maison</h2>
        </Reveal>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {REELS.map((r, i) => (
            <Reveal key={r.label} delay={i * 100} className="min-w-0">
              <button
                type="button"
                onClick={() => setActiveReel(r)}
                className="group relative block w-full text-left overflow-hidden border border-[#E6DDD0] hover:border-[#B5945B] shadow-sm transition-all duration-300"
              >
                <video
                  src={r.video}
                  poster={r.poster}
                  preload="metadata"
                  autoPlay
                  loop
                  muted
                  playsInline
                  className="aspect-[3/4] w-full object-cover transition-all duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent pointer-events-none" />
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                  <span className="flex h-12 w-12 items-center justify-center rounded-full border border-white/80 bg-black/40 backdrop-blur-sm text-white transition-all duration-300 group-hover:bg-[#C5A46D] group-hover:border-[#C5A46D] group-hover:text-[#12100E] group-hover:scale-110">
                    <Play size={16} className="ml-0.5" />
                  </span>
                </div>
                <p className="absolute bottom-3 sm:bottom-4 inset-x-3 sm:inset-x-4 text-[9.5px] sm:text-[10px] uppercase tracking-[0.18em] sm:tracking-[0.2em] text-white/95 pointer-events-none truncate">
                  {r.label}
                </p>
              </button>
            </Reveal>
          ))}
        </div>

        <div className="mt-16 sm:mt-20 pt-12 sm:pt-14 border-t border-[#E8DFD1] flex flex-col sm:flex-row sm:items-end justify-between gap-6">
          <div className="min-w-0">
            <div className="flex items-center gap-2.5">
              <span className="h-px w-8 bg-[#B5945B]" />
              <p className="text-[10px] sm:text-[10.5px] uppercase tracking-[0.35em] sm:tracking-[0.4em] text-[#8B650E] font-medium">
                Client Impressions · Verified Collectors
              </p>
            </div>
            <h3 className="mt-2.5 font-serif text-3xl sm:text-4xl text-[#12100E]">
              Collector <span className="italic text-[#8B650E]">Impressions</span>
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {submittedBanner && (
              <span className="inline-flex items-center gap-1.5 text-xs text-[#8B650E] font-medium animate-fade-in">
                <CheckCircle2 size={14} /> Published to Maison Wall
              </span>
            )}
            <button
              type="button"
              onClick={() => setFormOpen(true)}
              className="min-h-[42px] inline-flex items-center gap-2 rounded-full bg-[#12100E] hover:bg-[#8B650E] text-[#F7E7CE] hover:text-white px-5 sm:px-6 py-3 text-[10px] sm:text-[10.5px] font-semibold uppercase tracking-[0.2em] sm:tracking-[0.22em] transition-all duration-300 shadow-[0_10px_25px_rgba(18,16,14,0.18)]"
            >
              <Plus size={14} /> Add Photo &amp; Comment
            </button>
          </div>
        </div>
      </div>

      {reviews.length > 0 ? (
        <div className="relative mt-10 w-full overflow-hidden py-3 group">
          {shouldScroll && (
            <>
              <div className="pointer-events-none absolute inset-y-0 left-0 w-12 sm:w-28 bg-gradient-to-r from-white to-transparent z-10" />
              <div className="pointer-events-none absolute inset-y-0 right-0 w-12 sm:w-28 bg-gradient-to-l from-white to-transparent z-10" />
            </>
          )}

          <div
            className={
              shouldScroll
                ? 'flex w-max gap-4 sm:gap-6 animate-[rioxFeedbackScroll_38s_linear_infinite] group-hover:[animation-play-state:paused] px-4'
                : 'max-w-7xl mx-auto px-4 sm:px-6 flex flex-nowrap sm:flex-wrap overflow-x-auto sm:overflow-visible snap-x snap-mandatory justify-start sm:justify-center gap-4 sm:gap-6 no-scrollbar pb-2 sm:pb-0'
            }
          >
            {displayReviews.map((r, idx) => {
              const displayName = formatCollectorName(r.name);
              return (
                <div
                  key={`${r.id}-${idx}`}
                  className="relative snap-start w-[280px] sm:w-[380px] shrink-0 rounded-2xl bg-[#FAF8F5] border border-[#E6DDD0] hover:border-[#C5A46D] p-5 sm:p-6 shadow-[0_12px_32px_rgba(18,16,14,0.05)] hover:shadow-[0_16px_40px_rgba(181,148,91,0.18)] transition-all duration-500 flex flex-col justify-between"
                >
                  <Quote size={26} className="absolute top-5 right-5 text-[#C5A46D]/25" />

                  <div>
                    <div className="flex items-center gap-3.5">
                      <div className="relative h-12 w-12 shrink-0 rounded-full p-0.5 bg-gradient-to-tr from-[#B5945B] via-[#F7E7CE] to-[#9A7B45] shadow-sm">
                        {r.avatar ? (
                          <img
                            src={r.avatar}
                            alt={displayName}
                            loading="lazy"
                            decoding="async"
                            className="h-full w-full rounded-full object-cover bg-[#12100E]"
                          />
                        ) : (
                          <div className="h-full w-full rounded-full bg-[#12100E] text-[#F7E7CE] flex items-center justify-center font-serif text-lg">
                            {displayName.charAt(0).toUpperCase()}
                          </div>
                        )}
                      </div>

                      <div className="min-w-0">
                        <p className="font-serif text-lg text-[#12100E] leading-tight truncate">
                          {displayName}
                        </p>
                        <p className="mt-0.5 text-[10px] uppercase tracking-[0.16em] text-[#7A5E32] flex items-center gap-1 truncate">
                          <ShieldCheck size={11} className="shrink-0" /> Verified · {r.city}
                        </p>
                      </div>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex gap-0.5">
                        {Array.from({ length: r.rating }, (_, s) => (
                          <Star key={s} size={11} className="fill-[#C5A46D] text-[#C5A46D]" />
                        ))}
                      </div>
                      {r.fragrance && (
                        <span className="text-[9px] uppercase tracking-[0.2em] px-2.5 py-0.5 rounded-full bg-[#EFE8DD] text-[#5C441E] font-medium truncate max-w-full">
                          {r.fragrance}
                        </span>
                      )}
                    </div>

                    <p className="mt-3.5 font-serif italic text-[16px] sm:text-[17px] text-[#2B2B2B] leading-relaxed">
                      “{r.text}”
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 mt-10">
          <div className="rounded-2xl border border-dashed border-[#D4AF37]/45 bg-[#FAF8F5] py-10 px-6 text-center">
            <p className="font-serif italic text-xl text-[#12100E]/75">
              Be the first collector to leave your impression of RIOX.
            </p>
          </div>
        </div>
      )}

      {formOpen && (
        <div
          onClick={() => setFormOpen(false)}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 animate-fade-in"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-md max-h-[90svh] overflow-y-auto rounded-2xl bg-[#0D0B09] border border-[#D4AF37]/50 text-[#F9F6F0] p-5 sm:p-7 shadow-[0_24px_60px_rgba(0,0,0,0.9)]"
          >
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              aria-label="Close modal"
              className="absolute top-4 right-4 flex h-8 w-8 items-center justify-center rounded-full border border-white/15 text-white/70 hover:border-[#D4AF37] hover:text-white transition-colors"
            >
              <X size={15} />
            </button>

            <p className="text-[9.5px] uppercase tracking-[0.36em] text-[#E6D0A1]">
              Maison Guestbook
            </p>
            <h3 className="mt-1 font-serif text-3xl text-white">
              Share Your <span className="italic text-[#E6D0A1]">Impression</span>
            </h3>

            <form onSubmit={handleSubmitReview} className="mt-5 space-y-4">
              <div className="flex items-center gap-4">
                <label className="relative flex h-16 w-16 shrink-0 cursor-pointer items-center justify-center rounded-full border border-dashed border-[#D4AF37]/70 bg-white/[0.04] hover:bg-[#D4AF37]/10 overflow-hidden transition-all">
                  {uploadingPhoto ? (
                    <Loader2 size={20} className="animate-spin text-[#E6D0A1]" />
                  ) : photoUrl ? (
                    <img
                      src={photoUrl}
                      alt="Preview"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <Camera size={20} className="text-[#E6D0A1]" />
                  )}
                  <input
                    type="file"
                    accept="image/*"
                    disabled={uploadingPhoto}
                    onChange={handlePhotoUpload}
                    className="hidden"
                  />
                </label>
                <div>
                  <p className="text-xs font-medium text-[#F9F6F0]">Upload Your Photo</p>
                  {uploadingPhoto ? (
                    <p className="text-[11px] text-[#E6D0A1] mt-0.5">
                      Uploading photo to CDN...
                    </p>
                  ) : photoUrl ? (
                    <button
                      type="button"
                      onClick={() => setPhotoUrl('')}
                      className="text-[11px] text-red-400 hover:underline mt-0.5"
                    >
                      Remove photo
                    </button>
                  ) : (
                    <p className="text-[11px] text-white/55 mt-0.5">
                      Add your portrait or flacon photo (up to 5 MB)
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] uppercase tracking-[0.2em] text-[#E6D0A1] mb-1">
                    Your Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Ayesha K."
                    className="w-full rounded-lg bg-white/[0.05] border border-white/15 focus:border-[#D4AF37] px-3 py-2 text-xs text-white outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] uppercase tracking-[0.2em] text-[#E6D0A1] mb-1">
                    City
                  </label>
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="Dubai / Colombo"
                    className="w-full rounded-lg bg-white/[0.05] border border-white/15 focus:border-[#D4AF37] px-3 py-2 text-xs text-white outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                <div>
                  <label className="block text-[10px] uppercase tracking-[0.2em] text-[#E6D0A1] mb-1">
                    Fragrance Worn
                  </label>
                  <input
                    type="text"
                    value={fragrance}
                    onChange={(e) => setFragrance(e.target.value)}
                    placeholder="Noir Oud Royale"
                    className="w-full rounded-lg bg-white/[0.05] border border-white/15 focus:border-[#D4AF37] px-3 py-2 text-xs text-white outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] uppercase tracking-[0.2em] text-[#E6D0A1] mb-1">
                    Rating
                  </label>
                  <div className="flex gap-1 py-1.5">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setRating(star)}
                        className="p-0.5"
                      >
                        <Star
                          size={16}
                          className={
                            star <= rating
                              ? 'fill-[#D4AF37] text-[#D4AF37]'
                              : 'text-white/25'
                          }
                        />
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-[10px] uppercase tracking-[0.2em] text-[#E6D0A1] mb-1">
                  Your Comment *
                </label>
                <textarea
                  required
                  rows={3}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Share how the scent lingered on your skin..."
                  className="w-full rounded-lg bg-white/[0.05] border border-white/15 focus:border-[#D4AF37] px-3 py-2 text-xs text-white outline-none resize-none"
                />
              </div>

              <button
                type="submit"
                disabled={submitting || uploadingPhoto}
                className="w-full rounded-full bg-gradient-to-r from-[#F7E7CE] via-[#E6D0A1] to-[#C8A252] text-[#080706] py-3 text-[10.5px] font-semibold uppercase tracking-[0.24em] hover:brightness-110 transition-all shadow-[0_10px_28px_rgba(212,175,55,0.3)] disabled:opacity-50"
              >
                {uploadingPhoto
                  ? 'Uploading Photo...'
                  : submitting
                    ? 'Publishing...'
                    : 'Publish Impression'}
              </button>
            </form>
          </div>
        </div>
      )}

      {activeReel && (
        <div
          onClick={() => setActiveReel(null)}
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4 animate-fade-in"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-sm bg-white border border-[#C5A46D] shadow-2xl overflow-hidden"
          >
            <button
              type="button"
              onClick={() => setActiveReel(null)}
              aria-label="Close video"
              className="absolute top-3 right-3 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 border border-[#C5A46D] text-[#12100E] hover:bg-[#12100E] hover:text-white transition-colors"
            >
              <X size={16} />
            </button>
            <video
              src={activeReel.video}
              poster={activeReel.poster}
              controls
              autoPlay
              loop
              playsInline
              className="aspect-[3/4] w-full object-cover bg-black"
            />
            <div className="p-4 flex items-center justify-between bg-[#FAF8F5] border-t border-[#E6DDD0]">
              <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-[#12100E] truncate pr-2">
                {activeReel.label}
              </p>
              <a
                href={activeReel.pinUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="shrink-0 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#9A7B45] hover:underline"
              >
                Pinterest ↗
              </a>
            </div>
          </div>
        </div>
      )}

      <style>{`
        @keyframes rioxFeedbackScroll {
          0%   { transform: translateX(0); }
          100% { transform: translateX(-50%); }
        }
      `}</style>
    </section>
  );
}

/* ─── Section — Gift Collection (Perfume Gift Sets) ─── */
const FALLBACK_GIFT_SETS: Perfume[] = [
  {
    id: 'gift-royal-trio-coffret',
    name: 'Royal Trio Coffret',
    subtitle: 'Three signature flacons presented in a gold-trimmed black coffret with satin lining.',
    family: 'Oud & Amber',
    concentration: 'Extrait de Parfum',
    description:
      'A collector presentation coffret housing three signature extraits with rich oud, warm amber, and velvety spice layers.',
    topNotes: ['Persian Saffron', 'Cardamom', 'Bergamot'],
    heartNotes: ['Damask Rose', 'Golden Amber', 'Labdanum'],
    baseNotes: ['Cambodian Oud', 'Sandalwood', 'Benzoin'],
    longevity: '12+ Hours',
    sillage: 5,
    image:
      'https://images.unsplash.com/photo-1615634260167-c8cdede054de?q=80&w=900&auto=format&fit=crop',
    inStock: true,
    stockQty: 15,
    prices: {
      '30ml': { AED: 290, LKR: 23800 },
      '50ml': { AED: 590, LKR: 48500 },
      '100ml': { AED: 840, LKR: 69000 },
      discovery: { AED: 420, LKR: 34500 },
    },
  },
  {
    id: 'gift-maison-discovery-box',
    name: 'Maison Collector Box',
    subtitle: 'Curated luxury gifting box with warm amber, rose, and oud compositions for special occasions.',
    family: 'Oud & Amber',
    concentration: 'Extrait de Parfum',
    description:
      'Crafted for gifting milestones across Dubai and Colombo, balancing luminous floral petals against warm resinous depth.',
    topNotes: ['Pink Pepper', 'Neroli', 'Mandarin'],
    heartNotes: ['Damask Rose', 'Jasmine Sambac', 'Iris'],
    baseNotes: ['Amber Resin', 'White Musk', 'Cedarwood'],
    longevity: '10–12 Hours',
    sillage: 4,
    image:
      'https://images.unsplash.com/photo-1592945403244-b3fbafd7f539?q=80&w=900&auto=format&fit=crop',
    inStock: true,
    stockQty: 12,
    prices: {
      '30ml': { AED: 245, LKR: 20200 },
      '50ml': { AED: 495, LKR: 40500 },
      '100ml': { AED: 720, LKR: 59000 },
      discovery: { AED: 360, LKR: 29500 },
    },
  },
  {
    id: 'gift-bridal-noir-set',
    name: 'Noir Atelier Gift Set',
    subtitle: 'Hand-finished presentation set crafted for milestone celebrations across Dubai & Colombo.',
    family: 'Oud & Amber',
    concentration: 'Extrait de Parfum',
    description:
      'An evening-ready luxury set pairing warm Ceylon spice and smoked woods inside a structured black-and-gold gift box.',
    topNotes: ['Cinnamon Bark', 'Nutmeg', 'Blood Orange'],
    heartNotes: ['Dark Incense', 'Praline', 'Patchouli'],
    baseNotes: ['Smoked Oud', 'Tonka Bean', 'Vetiver'],
    longevity: '14+ Hours',
    sillage: 5,
    image:
      'https://images.unsplash.com/photo-1541643600914-78b084683601?q=80&w=900&auto=format&fit=crop',
    inStock: true,
    stockQty: 10,
    prices: {
      '30ml': { AED: 310, LKR: 25500 },
      '50ml': { AED: 640, LKR: 52500 },
      '100ml': { AED: 890, LKR: 73000 },
      discovery: { AED: 460, LKR: 37800 },
    },
  },
];

export function GiftCollection() {
  const { format, currency, region, addToCart } = useStore();
  const [giftSets, setGiftSets] = useState<Perfume[]>(FALLBACK_GIFT_SETS);
  const [selected, setSelected] = useState<Perfume | null>(null);
  const [addedId, setAddedId] = useState<string | null>(null);

  useEffect(() => {
    getPerfumes()
      .then((list) => {
        const matched = list.filter((p) => {
          const hay = `${p.name} ${p.subtitle ?? ''} ${(p as Perfume & { category?: string }).category ?? ''}`.toLowerCase();
          return hay.includes('gift') || hay.includes('set') || hay.includes('coffret') || hay.includes('box');
        });
        if (matched.length > 0) {
          setGiftSets(matched);
        }
      })
      .catch(() => {
        // Keep FALLBACK_GIFT_SETS if catalog fetch is unavailable
      });
  }, []);

  const handleAddGiftSet = (e: React.MouseEvent, item: Perfume) => {
    e.stopPropagation();
    const soldOut =
      item.inStock === false || (typeof item.stockQty === 'number' && item.stockQty <= 0);
    if (soldOut) return;

    const { size } = resolveSizeAndPrice(item, currency, ['discovery', '50ml', '100ml', '30ml']);
    addToCart(item, size);
    setAddedId(item.id);
    setTimeout(() => {
      setAddedId((curr) => (curr === item.id ? null : curr));
    }, 1200);
  };

  return (
    <section
      id="gifts"
      className="bg-[#0B0907] py-16 sm:py-20 lg:py-24 scroll-mt-20 border-t border-[#D4AF37]/25"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <Reveal className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 mb-10 sm:mb-12">
          <div className="min-w-0">
            <div className="h-px w-16 mb-3.5 bg-[#D4AF37]" />
            <p className="text-[10px] uppercase tracking-[0.4em] text-[#E6D0A1] font-medium flex items-center gap-2">
              <Gift size={13} className="text-[#D4AF37]" /> Perfume Gift Sets
            </p>
            <h2 className="mt-2 font-serif text-3xl sm:text-5xl text-[#F9F6F0] leading-tight">
              Gift <span className="italic text-[#E6D0A1]">Collection</span>
            </h2>
          </div>

          <p className="text-xs text-[#F9F6F0]/65 max-w-sm leading-relaxed">
            Signature coffrets and curated fragrance sets ready for gifting, with optional gift
            message &amp; engraving notes in your bag.
          </p>
        </Reveal>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
          {giftSets.map((item, idx) => {
            const { size, price } = resolveSizeAndPrice(item, currency, [
              'discovery',
              '50ml',
              '100ml',
              '30ml',
            ]);
            const soldOut =
              item.inStock === false || (typeof item.stockQty === 'number' && item.stockQty <= 0);
            const isAdded = addedId === item.id;

            return (
              <Reveal key={item.id} delay={idx * 60} className="min-w-0">
                <div
                  onClick={() => setSelected(item)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelected(item);
                    }
                  }}
                  className="group cursor-pointer bg-[#120F0C] border border-[#D4AF37]/25 hover:border-[#D4AF37]/70 transition-colors duration-200 flex flex-col justify-between h-full"
                >
                  <div className="aspect-[4/3] w-full overflow-hidden bg-[#17130F]">
                    <img
                      src={item.image}
                      alt={item.name}
                      loading="lazy"
                      decoding="async"
                      className={`h-full w-full object-cover transition-transform duration-500 group-hover:scale-105 ${
                        soldOut ? 'opacity-60 grayscale-[20%]' : ''
                      }`}
                    />
                  </div>

                  <div className="p-4 sm:p-5 flex flex-col flex-1 justify-between border-t border-[#D4AF37]/15 min-w-0">
                    <div>
                      <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1 sm:gap-3">
                        <h3 className="font-serif text-xl sm:text-2xl text-[#F9F6F0] group-hover:text-[#E6D0A1] transition-colors truncate">
                          {item.name}
                        </h3>
                        <span className="shrink-0 font-serif text-lg sm:text-xl text-[#E6D0A1] tabular-nums">
                          {price !== undefined ? format(price, price) : '—'}
                        </span>
                      </div>

                      <p className="mt-1.5 text-xs text-[#F9F6F0]/65 line-clamp-2 leading-relaxed">
                        {item.subtitle}
                      </p>

                      <p className="mt-2.5 text-[10px] uppercase tracking-[0.2em] text-[#E6D0A1]/75">
                        {size === 'discovery' ? 'Gift Coffret' : size} ·{' '}
                        {region === 'UAE' ? 'AED' : 'LKR'}
                      </p>
                    </div>

                    <div className="mt-4 pt-3.5 border-t border-white/10 flex items-center gap-2">
                      <button
                        type="button"
                        disabled={soldOut || price === undefined}
                        onClick={(e) => handleAddGiftSet(e, item)}
                        className="min-h-[40px] flex-1 inline-flex items-center justify-center gap-1.5 bg-[#D4AF37] hover:bg-[#E6D0A1] text-[#0B0907] py-2.5 text-[10px] font-semibold uppercase tracking-[0.2em] transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        <ShoppingBag size={12} />
                        {soldOut ? 'Sold Out' : isAdded ? 'Added to Bag' : 'Add Gift Set'}
                      </button>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelected(item);
                        }}
                        className="min-h-[40px] border border-[#D4AF37]/40 hover:border-[#D4AF37] text-[#F9F6F0] px-3.5 py-2.5 text-[10px] uppercase tracking-[0.18em] transition-colors"
                      >
                        Details
                      </button>
                    </div>
                  </div>
                </div>
              </Reveal>
            );
          })}
        </div>
      </div>

      <PerfumeModal perfume={selected} onClose={() => setSelected(null)} />
    </section>
  );
}

/* ─── Section 7 — Find Your Signature closing CTA ─── */
export function FindYourSignature() {
  return (
    <section className="relative bg-black py-24 sm:py-32 lg:py-36 overflow-hidden text-center border-t border-[#C5A46D]/30">
      <div className="absolute inset-0 pointer-events-none select-none overflow-hidden">
        <video
          src={reel5Video}
          preload="auto"
          autoPlay
          loop
          muted
          playsInline
          className="h-full w-full object-cover object-center opacity-100 brightness-105 contrast-110 saturate-115"
        />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(0,0,0,0.52)_0%,rgba(0,0,0,0.28)_60%,rgba(0,0,0,0.75)_100%)]" />
        <div className="absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-black/80 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/85 to-transparent" />
      </div>

      <div className="relative z-10 max-w-3xl mx-auto px-4 sm:px-6">
        <Reveal>
          <div className="inline-flex items-center gap-3 mb-2">
            <span className="h-px w-8 bg-[#E5C585] shadow-[0_2px_10px_rgba(0,0,0,0.9)]" />
            <p className="text-[11px] uppercase tracking-[0.38em] sm:tracking-[0.45em] text-[#F7E7CE] font-semibold drop-shadow-[0_2px_10px_rgba(0,0,0,0.95)]">
              Your First RIOX
            </p>
            <span className="h-px w-8 bg-[#E5C585] shadow-[0_2px_10px_rgba(0,0,0,0.9)]" />
          </div>

          <h2 className="mt-4 font-serif text-4xl sm:text-7xl text-white leading-[1.05] drop-shadow-[0_6px_28px_rgba(0,0,0,0.98)]">
            Find Your <span className="italic text-gold-foil">Signature</span>
          </h2>

          <p className="mt-6 sm:mt-7 text-sm sm:text-base text-white/95 font-medium leading-relaxed max-w-xl mx-auto drop-shadow-[0_3px_14px_rgba(0,0,0,0.98)]">
            Begin with the atelier discovery coffret, or choose a full flacon of your signature
            extrait. Hand-sealed, numbered, and delivered express in Dubai and Colombo.
          </p>

          <a
            href="#collection"
            className="btn-gold-gradient btn-gold-sweep mt-8 sm:mt-10 inline-block px-10 sm:px-12 py-4 text-[11px] font-semibold uppercase tracking-[0.25em] shadow-[0_14px_38px_rgba(0,0,0,0.75)]"
          >
            Discover RIOX
          </a>
        </Reveal>
      </div>
    </section>
  );
}

/* ─── Family icon map used by the ivory grid ─── */
export const FAMILY_ICONS = { Droplet, Flower2, Citrus, Gem } as const;
