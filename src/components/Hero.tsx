import type { CSSProperties } from 'react';
import { useEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';

import bg1 from '../public/bg20.png';
import bg2 from '../public/bg17.png';
import bg5 from '../public/bg18.png';
import bg4 from '../public/bg22.png';
import bg3 from '../public/bg8.png';

const HERO_BACKGROUNDS = [
  {
    src: bg1,
    enterFrom: 'translate-x-16 -translate-y-4',
    pos: 'sm:object-[center_12%]',
    mobilePos: 'object-[78%_center]',
  },
  {
    src: bg2,
    enterFrom: '-translate-y-16',
    pos: 'sm:object-[center_15%]',
    mobilePos: 'object-[72%_center]',
  },
  {
    src: bg3,
    enterFrom: '-translate-x-16 translate-y-4',
    pos: 'sm:object-[center_10%]',
    mobilePos: 'object-[76%_center]',
  },
  {
    src: bg4,
    enterFrom: 'translate-y-16',
    pos: 'sm:object-[center_12%]',
    mobilePos: 'object-[74%_center]',
  },
  {
    src: bg5,
    enterFrom: 'translate-x-16 translate-y-6',
    pos: 'sm:object-[center_14%]',
    mobilePos: 'object-[78%_center]',
  },
];

// Clear, Glowing Rising Gold & Silver Orbs
const RISING_ORBS = Array.from({ length: 24 }, (_, i) => ({
  id: i,
  isSilver: i % 3 === 0,
  left: `${4 + ((i * 4.1) % 92)}%`,
  size: `${(i % 3) * 2.5 + 6}px`,
  duration: `${9 + (i % 6) * 1.8}s`,
  delay: `${-(i * 0.8)}s`,
  drift: `${i % 2 === 0 ? 28 : -28}px`,
}));

export default function Hero() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [prevIndex, setPrevIndex] = useState<number | null>(null);
  const [progress, setProgress] = useState(0);
  const activeRef = useRef(0);

  // Directional Slide + Soft Blur Sequencer (Cycles all 5 images every 3.2s)
  useEffect(() => {
    const SLIDE_DURATION = 3200;
    let startTime = performance.now();
    let rafId: number;

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const pct = Math.min((elapsed / SLIDE_DURATION) * 100, 100);
      setProgress(pct);

      if (elapsed >= SLIDE_DURATION) {
        startTime = now;
        const current = activeRef.current;
        const next = (current + 1) % HERO_BACKGROUNDS.length;
        setPrevIndex(current);
        activeRef.current = next;
        setActiveIndex(next);
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const handleSelectSlide = (idx: number) => {
    if (idx === activeIndex) return;
    setPrevIndex(activeIndex);
    activeRef.current = idx;
    setActiveIndex(idx);
    setProgress(0);
  };

  return (
    <section
      id="top"
      className="relative h-[calc(100svh-76px)] sm:h-[calc(100vh-84px)] min-h-[540px] sm:min-h-[580px] flex items-center overflow-hidden bg-[#080706]"
    >
      {/* Full-Bleed True-Color Background Images with Directional Glide & Blur Exit */}
      <div className="absolute inset-0 pointer-events-none select-none overflow-hidden">
        {HERO_BACKGROUNDS.map((bg, idx) => {
          const isCurrent = idx === activeIndex;
          const isExiting = idx === prevIndex && prevIndex !== activeIndex;

          let stateClasses = 'opacity-0 translate-x-0 translate-y-0 blur-0 z-[1]';
          if (isCurrent) {
            stateClasses = 'opacity-100 translate-x-0 translate-y-0 blur-0 z-[3]';
          } else if (isExiting) {
            stateClasses = 'opacity-0 -translate-x-14 blur-md z-[2]';
          } else {
            stateClasses = `opacity-0 ${bg.enterFrom} blur-sm z-[1]`;
          }

          return (
            <div
              key={idx}
              className={`absolute inset-0 transition-all duration-1000 ease-out ${stateClasses}`}
            >
              <img
                src={bg.src}
                alt={`RIOX Parfumerie Scene ${idx + 1}`}
                className={`h-full w-full object-cover ${bg.mobilePos} ${bg.pos} opacity-100 brightness-105 contrast-105 saturate-110`}
              />
            </div>
          );
        })}
      </div>

      {/* Left-Side Only Dark Vignette + Mobile Full Readability Scrim */}
      <div className="riox-hero-scrim absolute inset-0 bg-gradient-to-r from-[#080706]/95 via-[#080706]/72 via-45% to-transparent z-[4] pointer-events-none" />
      <div className="absolute inset-y-0 left-0 w-full lg:w-[55%] bg-[radial-gradient(circle_at_25%_50%,rgba(8,7,6,0.65),transparent_75%)] z-[4] pointer-events-none" />
      {/* Subtle Bottom Edge Blend */}
      <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#080706]/85 to-transparent z-[4] pointer-events-none" />

      {/* Clearly Visible Rising Luminous Gold & Silver Orbs */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none z-[10]">
        {RISING_ORBS.map((orb) => (
          <span
            key={orb.id}
            className="absolute rounded-full animate-[rioxOrbRise_linear_infinite]"
            style={
              {
                left: orb.left,
                bottom: '-18px',
                width: orb.size,
                height: orb.size,
                animationDuration: orb.duration,
                animationDelay: orb.delay,
                '--orb-drift': orb.drift,
                background: orb.isSilver
                  ? 'radial-gradient(circle at 35% 35%, #FFFFFF 0%, #E5E7EB 55%, rgba(255,255,255,0) 100%)'
                  : 'radial-gradient(circle at 35% 35%, #FFF8DC 0%, #D4AF37 60%, rgba(212,175,55,0) 100%)',
                boxShadow: orb.isSilver
                  ? '0 0 12px rgba(255, 255, 255, 0.85), 0 0 22px rgba(255, 255, 255, 0.45)'
                  : '0 0 14px rgba(247, 231, 206, 0.95), 0 0 26px rgba(212, 175, 55, 0.65)',
              } as CSSProperties
            }
          />
        ))}
      </div>

      {/* Left-Aligned Highlighted Typography */}
      <div className="relative z-20 max-w-7xl mx-auto px-4 sm:px-6 w-full py-6">
        <div className="grid lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 relative">
            {/* Soft Ambient Gold Highlight Glow Behind Left Text */}
            <div className="absolute -inset-6 rounded-3xl bg-[radial-gradient(circle_at_30%_45%,rgba(212,175,55,0.14),transparent_70%)] blur-xl pointer-events-none" />

            <div className="relative">
              {/* Top Pill Badge */}
              <div className="inline-flex items-center gap-3 mb-3 px-3.5 py-1 rounded-full border border-[#D4AF37]/40 bg-black/55 backdrop-blur-md">
                <span className="h-1.5 w-1.5 rounded-full bg-[#D4AF37] shadow-[0_0_8px_#D4AF37]" />
                <span className="text-[9.5px] sm:text-[10px] uppercase tracking-[0.22em] sm:tracking-[0.36em] text-[#F7E7CE] font-semibold">
                  The RIOX Fragrance Collection
                </span>
              </div>

              {/* Uppercase Display Headline */}
              <h1 className="font-display text-lg sm:text-xl lg:text-2xl tracking-[0.16em] sm:tracking-[0.28em] text-gold-shimmer uppercase animate-fade-in-up drop-shadow-[0_2px_14px_rgba(0,0,0,0.95)] leading-snug">
                Beyond The Ordinary.
                <span className="block text-[#F9F6F0] mt-0.5">Be Unforgettable.</span>
              </h1>

              {/* Sub-tagline */}
              <p
                className="mt-2.5 text-[10px] sm:text-[10.5px] uppercase tracking-[0.2em] sm:tracking-[0.34em] text-[#F7E7CE] font-medium animate-fade-in-up drop-shadow-[0_2px_10px_rgba(0,0,0,0.95)]"
                style={{ animationDelay: '0.08s' }}
              >
                Discover The Power of Your Signature Scent
              </p>

              {/* Main Serif Title with Gold Italic Highlight */}
              <h2
                className="mt-4 font-serif text-4xl sm:text-5xl lg:text-[58px] leading-[1.04] text-[#F9F6F0] animate-fade-in-up drop-shadow-[0_4px_24px_rgba(0,0,0,0.98)]"
                style={{ animationDelay: '0.15s' }}
              >
                Luxury in
                <span className="block italic text-gold-foil pb-1 drop-shadow-[0_0_24px_rgba(212,175,55,0.45)]">
                  Every Drop.
                </span>
              </h2>

              <div className="mt-4 h-px w-32 bg-gradient-to-r from-[#F7E7CE] via-[#D4AF37] to-transparent shadow-[0_0_12px_rgba(212,175,55,0.7)]" />

              {/* Clean Description */}
              <p
                className="mt-4 text-sm sm:text-[15px] text-[#F9F6F0]/90 leading-relaxed max-w-xl font-light animate-fade-in-up drop-shadow-[0_2px_14px_rgba(0,0,0,1)]"
                style={{ animationDelay: '0.28s' }}
              >
                Explore an exquisite world of captivating fragrances, timeless elegance and
                unforgettable impressions. Discover exceptional scents crafted to express your
                individuality.
              </p>

              {/* CTA Buttons */}
              <div
                className="mt-6 flex flex-wrap items-center gap-4 animate-fade-in-up"
                style={{ animationDelay: '0.42s' }}
              >
                <a
                  href="#collection"
                  className="btn-gold-gradient btn-gold-sweep inline-block px-7 sm:px-9 py-3.5 text-[11px] font-semibold uppercase tracking-[0.2em] sm:tracking-[0.25em] shadow-[0_12px_34px_rgba(212,175,55,0.35)]"
                >
                  Discover Collection
                </a>
                <a
                  href="#discovery"
                  className="inline-block border border-[#D4AF37]/75 bg-black/65 backdrop-blur-md px-6 sm:px-8 py-3.5 text-[11px] font-medium uppercase tracking-[0.18em] sm:tracking-[0.22em] text-[#F7E7CE] hover:border-[#F7E7CE] hover:bg-[#D4AF37]/20 transition-all duration-300 shadow-[0_10px_28px_rgba(0,0,0,0.7)]"
                >
                  Explore Fragrances
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Slide Progress Bars (5 Scenes) */}
      <div className="absolute bottom-5 right-6 sm:right-10 z-20 flex items-center gap-2">
        {HERO_BACKGROUNDS.map((_, idx) => (
          <button
            key={idx}
            type="button"
            onClick={() => handleSelectSlide(idx)}
            aria-label={`View scene ${idx + 1}`}
            className="relative h-1 w-8 sm:w-10 overflow-hidden bg-white/30 rounded-full shadow-sm"
          >
            <span
              className="absolute inset-y-0 left-0 bg-[#D4AF37] transition-all duration-75"
              style={{
                width: idx === activeIndex ? `${progress}%` : idx < activeIndex ? '100%' : '0%',
              }}
            />
          </button>
        ))}
      </div>

      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 text-white/80 drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)]">
        <ChevronDown size={18} className="animate-scroll-hint" />
      </div>

      <style>{`
        @keyframes rioxOrbRise {
          0% {
            transform: translate3d(0, 0, 0) scale(0.75);
            opacity: 0;
          }
          12% {
            opacity: 0.95;
          }
          85% {
            opacity: 0.85;
          }
          100% {
            transform: translate3d(var(--orb-drift), -102vh, 0) scale(1.1);
            opacity: 0;
          }
        }
      `}</style>
    </section>
  );
}