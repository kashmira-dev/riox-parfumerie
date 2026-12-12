import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ShoppingBag, PackageSearch, Menu, X, UserRound } from 'lucide-react';
import { useStore } from '@/context/StoreContext';
import type { Region } from '@/config/storeConfig';
import TrackOrderModal from '@/components/TrackOrderModal';
import rioxLogo from '../public/logo.jpeg';

interface Props {
  onOpenCart: () => void;
}

export default function Header({ onOpenCart }: Props) {
  const { region, setRegion, cartCount } = useStore();
  const [trackOpen, setTrackOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const navLinks = [
    { label: 'Fragrances', sectionId: 'collection' },
    { label: 'Discovery Set', sectionId: 'discovery' },
    { label: 'The Atelier', sectionId: 'atelier' },
  ];

  const handleSectionClick = (sectionId: string) => {
    setMobileOpen(false);
    const target = document.getElementById(sectionId);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      window.location.hash = sectionId;
    }
  };

  const marqueeText =
    'COMPLIMENTARY EXPRESS DELIVERY IN DUBAI & COLOMBO  ✦  32% PURE EXTRAIT DE PARFUM  ✦  HAND-SEALED & NUMBERED FLACONS  ✦  12H+ LONGEVITY  ✦  ';

  return (
    <>
      {/* Deep Obsidian & Gold Accent Announcement Bar */}
      <div className="bg-[#0C0906] text-[#D4AF37] py-1.5 overflow-hidden border-b border-[#D4AF37]/25">
        <div className="animate-marquee">
          <span className="text-[9px] sm:text-[10px] font-semibold uppercase tracking-[0.2em] sm:tracking-[0.28em] whitespace-nowrap pr-8">
            {marqueeText}
          </span>
          <span className="text-[9px] sm:text-[10px] font-semibold uppercase tracking-[0.2em] sm:tracking-[0.28em] whitespace-nowrap pr-8">
            {marqueeText}
          </span>
        </div>
      </div>

      {/* Royal Gold & Obsidian Header */}
      <header
        className={`sticky top-0 z-50 transition-all duration-500 ${
          scrolled
            ? 'bg-[#080706]/95 backdrop-blur-2xl border-b border-[#D4AF37]/40 shadow-[0_12px_40px_rgba(0,0,0,0.85)]'
            : 'bg-gradient-to-b from-[#080706]/90 via-[#080706]/75 to-transparent backdrop-blur-md border-b border-[#D4AF37]/20'
        }`}
      >
        <div className="max-w-7xl mx-auto px-3 sm:px-6 py-2.5 flex items-center justify-between gap-2 sm:gap-4">
          {/* Fixed RX Monogram Crest Inside Circle + Crisp White RIOX with Gold Shimmer Sweep */}
          <Link to="/" className="flex items-center gap-2 sm:gap-3 group shrink-0 min-w-0">
            <div className="relative flex h-10 w-10 sm:h-11 sm:w-11 shrink-0 items-center justify-center rounded-full border border-[#D4AF37]/60 bg-[#050505] overflow-hidden shadow-[0_0_16px_rgba(212,175,55,0.25)] group-hover:border-[#F7E7CE] group-hover:shadow-[0_0_24px_rgba(212,175,55,0.55)] transition-all duration-300">
              <img
                src={rioxLogo}
                alt="RIOX Monogram"
                className="h-[64%] w-[64%] object-contain object-center select-none pointer-events-none"
              />
            </div>

            <div className="flex items-baseline gap-2 sm:gap-2.5 min-w-0">
              <span className="font-serif text-lg sm:text-[25px] tracking-[0.2em] sm:tracking-[0.32em] leading-none font-medium text-transparent bg-clip-text bg-[linear-gradient(110deg,#FFFFFF_32%,#D4AF37_46%,#FFF5D6_50%,#D4AF37_54%,#FFFFFF_68%)] bg-[length:240%_100%] animate-[rioxWhiteGoldShimmer_3.8s_ease-in-out_infinite] drop-shadow-[0_2px_10px_rgba(212,175,55,0.2)] whitespace-nowrap">
                RIOX
              </span>
              <span className="hidden md:block text-[8.5px] uppercase tracking-[0.42em] text-white/60 border-l border-[#D4AF37]/35 pl-2.5 whitespace-nowrap">
                Parfumerie
              </span>
            </div>
          </Link>

          {/* Editorial Navigation with Gold Underline Sweep */}
          <nav className="hidden lg:flex items-center gap-9 text-[10.5px] font-medium uppercase tracking-[0.24em] text-softwhite/85">
            {navLinks.map((l) => (
              <button
                key={l.label}
                type="button"
                onClick={() => handleSectionClick(l.sectionId)}
                className="relative py-1 uppercase hover:text-[#F7E7CE] transition-colors duration-300 after:content-[''] after:absolute after:left-0 after:bottom-0 after:h-px after:w-0 after:bg-gradient-to-r after:from-[#D4AF37] after:to-[#F7E7CE] hover:after:w-full after:transition-all after:duration-300"
              >
                {l.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setTrackOpen(true)}
              className="relative py-1 uppercase flex items-center gap-1.5 hover:text-[#F7E7CE] transition-colors duration-300 after:content-[''] after:absolute after:left-0 after:bottom-0 after:h-px after:w-0 after:bg-gradient-to-r after:from-[#D4AF37] after:to-[#F7E7CE] hover:after:w-full after:transition-all after:duration-300"
            >
              <PackageSearch size={13} className="text-[#D4AF37]" /> Track Order
            </button>
          </nav>

          {/* Right Action Controls */}
          <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
            {/* Metallic Gold Currency Switcher */}
            <div className="flex items-center rounded-full border border-[#D4AF37]/45 bg-black/70 p-0.5 shadow-[inset_0_1px_4px_rgba(0,0,0,0.8),0_0_18px_rgba(212,175,55,0.12)]">
              {(['UAE', 'SL'] as Region[]).map((r) => {
                const active = region === r;
                return (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRegion(r)}
                    className={`px-2 sm:px-3 py-1 rounded-full text-[9px] sm:text-[10px] font-bold tracking-wider whitespace-nowrap transition-all duration-300 ${
                      active
                        ? 'bg-gradient-to-r from-[#F7E7CE] via-[#D4AF37] to-[#B8860B] text-[#0A0806] shadow-[0_0_14px_rgba(212,175,55,0.55)]'
                        : 'text-softwhite/65 hover:text-[#F7E7CE]'
                    }`}
                  >
                    {r === 'UAE' ? '🇦🇪 AED' : '🇱🇰 LKR'}
                  </button>
                );
              })}
            </div>

            {/* Account Button */}
            <Link
              to="/account"
              className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-full border border-white/10 bg-white/[0.03] text-softwhite/80 hover:border-[#D4AF37]/60 hover:text-[#F7E7CE] hover:bg-[#D4AF37]/10 transition-all duration-300"
              aria-label="My account"
            >
              <UserRound size={15} />
            </Link>

            {/* Shopping Bag Button */}
            <button
              type="button"
              onClick={onOpenCart}
              className="relative flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-full border border-[#D4AF37]/35 bg-[#D4AF37]/10 text-[#F7E7CE] hover:border-[#F7E7CE] hover:bg-[#D4AF37]/20 transition-all duration-300"
              aria-label="Open shopping bag"
            >
              <ShoppingBag size={15} />
              {cartCount > 0 && (
                <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] px-1 items-center justify-center rounded-full bg-gradient-to-r from-[#F7E7CE] to-[#D4AF37] text-[9px] font-extrabold text-[#0A0806] shadow-[0_0_10px_rgba(212,175,55,0.85)] tabular-nums">
                  {cartCount}
                </span>
              )}
            </button>

            {/* Mobile Hamburger */}
            <button
              type="button"
              className="lg:hidden flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-full border border-white/15 text-softwhite/85 hover:border-[#D4AF37] hover:text-[#F7E7CE]"
              onClick={() => setMobileOpen(!mobileOpen)}
              aria-label="Menu"
            >
              {mobileOpen ? <X size={17} /> : <Menu size={17} />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <nav className="lg:hidden border-t border-[#D4AF37]/25 bg-[#080706]/98 backdrop-blur-2xl px-4 sm:px-6 py-4 flex flex-col gap-2 text-[11px] uppercase tracking-[0.22em] text-softwhite/90">
            {navLinks.map((l) => (
              <button
                key={l.label}
                type="button"
                onClick={() => handleSectionClick(l.sectionId)}
                className="min-h-[42px] py-2.5 text-left uppercase hover:text-[#D4AF37] transition-colors"
              >
                {l.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                setTrackOpen(true);
              }}
              className="min-h-[42px] py-2.5 text-left flex items-center gap-2 text-[#E5C585] hover:text-white"
            >
              <PackageSearch size={14} /> Track Order
            </button>
          </nav>
        )}
      </header>

      <TrackOrderModal open={trackOpen} onClose={() => setTrackOpen(false)} />

      <style>{`
        @keyframes rioxWhiteGoldShimmer {
          0%   { background-position: 100% 50%; }
          50%  { background-position: 0% 50%; }
          100% { background-position: 100% 50%; }
        }
      `}</style>
    </>
  );
}