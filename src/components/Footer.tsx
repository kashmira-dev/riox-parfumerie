import { useState } from 'react';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { db } from '@/firebase';
import { Mail, ArrowUpRight, Check, Loader2 } from 'lucide-react';
import type { LegalKey } from './LegalModal';
import { openWhatsAppMobileSafe } from '@/utils/whatsapp';

interface FooterProps {
  onLegal: (key: LegalKey) => void;
}

const UAE_WHATSAPP_PHONE = '971568352361';
const SL_WHATSAPP_PHONE = '94714299427';
const UAE_WHATSAPP = `https://api.whatsapp.com/send?phone=${UAE_WHATSAPP_PHONE}`;
const SL_WHATSAPP = `https://api.whatsapp.com/send?phone=${SL_WHATSAPP_PHONE}`;

const UAE_GREETING = 'Hello RIOX Parfumerie Dubai, I would like assistance with my order.';
const SL_GREETING = 'Hello RIOX Parfumerie Sri Lanka, I would like assistance with my order.';

export default function Footer({ onLegal }: FooterProps) {
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [message, setMessage] = useState('');

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setStatus('error');
      setMessage('Enter a valid email address.');
      return;
    }

    setStatus('loading');
    setMessage('');

    try {
      if (db) {
        await addDoc(collection(db, 'subscribers'), {
          email: cleanEmail,
          source: 'footer',
          createdAt: serverTimestamp(),
        });
      }
      setStatus('success');
      setMessage('Subscribed to Atelier previews.');
      setEmail('');
    } catch {
      setStatus('error');
      setMessage('Could not subscribe right now.');
    }
  };

  return (
    <footer className="bg-[#09090C] border-t border-[#D4AF37]/20 text-ivory/75">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12">
        {/* Top Grid with Balanced Luxury Spacing */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-9 items-start pb-8 border-b border-[#D4AF37]/12">
          {/* Brand & Direct Concierge */}
          <div className="lg:col-span-4 space-y-3.5">
            <div className="flex items-baseline gap-2.5">
              <span className="font-serif text-3xl tracking-[0.26em] text-gold-shimmer">RIOX</span>
              <span className="text-[10px] uppercase tracking-[0.35em] text-ivory/60">Parfumerie</span>
            </div>
            <p className="text-xs leading-relaxed text-ivory/65 max-w-sm">
              Haute parfumerie from Dubai and Colombo. Micro-batch extracts, blended slowly, sealed by hand.
            </p>
            <div className="flex flex-wrap items-center gap-2.5 pt-1 text-[11px]">
              <a
                href={UAE_WHATSAPP}
                onClick={(e) => {
                  e.preventDefault();
                  openWhatsAppMobileSafe(UAE_WHATSAPP_PHONE, UAE_GREETING);
                }}
                className="inline-flex items-center gap-1 rounded-full border border-[#D4AF37]/25 bg-white/[0.02] px-3.5 py-1.5 text-champagne hover:border-[#F5D061] transition-colors"
              >
                UAE WA <ArrowUpRight size={12} />
              </a>
              <a
                href={SL_WHATSAPP}
                onClick={(e) => {
                  e.preventDefault();
                  openWhatsAppMobileSafe(SL_WHATSAPP_PHONE, SL_GREETING);
                }}
                className="inline-flex items-center gap-1 rounded-full border border-[#D4AF37]/25 bg-white/[0.02] px-3.5 py-1.5 text-champagne hover:border-[#F5D061] transition-colors"
              >
                SL WA <ArrowUpRight size={12} />
              </a>
            </div>
          </div>

          {/* Navigation Columns */}
          <div className="lg:col-span-4 grid grid-cols-2 gap-6 text-xs">
            <div className="space-y-3">
              <p className="text-[10px] uppercase tracking-[0.28em] text-[#F5D061]">Maison</p>
              <ul className="space-y-2.5 text-ivory/65">
                <li>
                  <a href="#collection" className="hover:text-[#F5D061] transition-colors">
                    Signature Collection
                  </a>
                </li>
                <li>
                  <a href="#materials" className="hover:text-[#F5D061] transition-colors">
                    Notes &amp; Materials
                  </a>
                </li>
                <li>
                  <a href="#atelier" className="hover:text-[#F5D061] transition-colors">
                    The Atelier
                  </a>
                </li>
                <li>
                  <a href="#discovery" className="hover:text-[#F5D061] transition-colors">
                    Discovery Set
                  </a>
                </li>
              </ul>
            </div>

            <div className="space-y-3">
              <p className="text-[10px] uppercase tracking-[0.28em] text-[#F5D061]">Client Care</p>
              <ul className="space-y-2.5 text-ivory/65">
                <li>
                  <button
                    type="button"
                    onClick={() => onLegal('shipping')}
                    className="hover:text-[#F5D061] transition-colors text-left"
                  >
                    Shipping &amp; Returns
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => onLegal('privacy')}
                    className="hover:text-[#F5D061] transition-colors text-left"
                  >
                    Privacy Policy
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => onLegal('terms')}
                    className="hover:text-[#F5D061] transition-colors text-left"
                  >
                    Terms &amp; Conditions
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => onLegal('refunds')}
                    className="hover:text-[#F5D061] transition-colors text-left"
                  >
                    Refund Policy
                  </button>
                </li>
              </ul>
            </div>
          </div>

          {/* Inline Newsletter */}
          <div className="lg:col-span-4 space-y-3">
            <p className="text-[10px] uppercase tracking-[0.28em] text-[#F5D061]">Atelier Dispatch</p>
            <p className="text-xs leading-relaxed text-ivory/65">
              Monthly previews &amp; release notes — never spam.
            </p>
            <form onSubmit={handleSubscribe} className="flex items-stretch pt-1">
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email address"
                aria-label="Email address"
                className="flex-1 min-w-0 rounded-l-lg bg-black/60 border border-[#D4AF37]/30 border-r-0 px-3.5 py-2.5 text-xs text-white placeholder:text-ivory/35 focus:border-[#F5D061] focus:outline-none"
              />
              <button
                type="submit"
                disabled={status === 'loading'}
                aria-label="Subscribe"
                className="rounded-r-lg bg-gradient-to-r from-[#F5D061] to-[#D4AF37] px-4 text-black hover:brightness-110 transition-all disabled:opacity-50 flex items-center justify-center"
              >
                {status === 'loading' ? (
                  <Loader2 size={15} className="animate-spin" />
                ) : status === 'success' ? (
                  <Check size={15} />
                ) : (
                  <Mail size={15} />
                )}
              </button>
            </form>
            {message && (
              <p className={`text-[11px] ${status === 'success' ? 'text-emerald-400' : 'text-red-300'}`}>
                {message}
              </p>
            )}
          </div>
        </div>

        {/* Bottom Legal Bar */}
        <div className="pt-7 flex flex-col sm:flex-row items-center justify-between gap-4 text-[11px] text-ivory/60">
          <p className="text-center sm:text-left leading-relaxed">
            &copy; 2026 RIOX FZE LLC &mdash; Trade License: 2621022392888 &middot; BC-889600, Amber Gem Tower, Ajman, UAE
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4">
            <a href="mailto:rioxluxury@gmail.com" className="text-[#F5D061] hover:underline">
              rioxluxury@gmail.com
            </a>
            <span className="text-ivory/35">&middot;</span>
            <span className="text-ivory/80">+971 56 835 2361</span>
          </div>
        </div>
      </div>
    </footer>
  );
}