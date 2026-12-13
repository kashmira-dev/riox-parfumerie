import { useState } from 'react';
import { Truck, ShieldCheck, Mail } from 'lucide-react';
import type { LegalKey } from '@/components/LegalModal';
import { UAE_WHATSAPP, SL_WHATSAPP } from '@/config/storeConfig';

export default function Footer({ onLegal }: { onLegal: (k: LegalKey) => void }) {
  const year = new Date().getFullYear();
  const [newsletter, setNewsletter] = useState('');
  const [subscribed, setSubscribed] = useState(false);

  return (
    <footer className="bg-midnight border-t border-[#C5A46D]/25">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-20">
        <div className="grid md:grid-cols-2 lg:grid-cols-5 gap-12">
          <div>
            <p className="font-serif text-2xl tracking-[0.3em] text-brandgold">RIOX</p>
            <p className="text-[9px] uppercase tracking-[0.4em] text-softwhite/45 mt-1">Parfumerie</p>
            <p className="mt-5 text-sm text-softwhite/65 leading-relaxed">
              Haute parfumerie from Dubai and Colombo. Micro-batch extraits, blended
              slowly, sealed by hand, numbered one by one.
            </p>
          </div>

          <div>
            <p className="text-[11px] uppercase tracking-[0.3em] text-brandgold mb-5">Fragrances</p>
            <ul className="space-y-2.5 text-sm text-softwhite/65">
              <li><a href="#collection" className="hover:text-brandgold transition-colors duration-300">Signature Collection</a></li>
              <li><a href="#discover" className="hover:text-brandgold transition-colors duration-300">The Full Collection</a></li>
              <li><a href="#materials" className="hover:text-brandgold transition-colors duration-300">Notes &amp; Materials</a></li>
              <li><a href="#collection" className="hover:text-brandgold transition-colors duration-300">Discovery Set</a></li>
            </ul>
          </div>

          <div>
            <p className="text-[11px] uppercase tracking-[0.3em] text-brandgold mb-5">Our Story</p>
            <ul className="space-y-2.5 text-sm text-softwhite/65">
              <li><a href="#atelier" className="hover:text-brandgold transition-colors duration-300">The Maison</a></li>
              <li><a href="#atelier" className="hover:text-brandgold transition-colors duration-300">Atelier Reels</a></li>
              <li><a href="#discover" className="hover:text-brandgold transition-colors duration-300">Client Impressions</a></li>
              <li><a href="#collection" className="hover:text-brandgold transition-colors duration-300">Find Your Signature</a></li>
            </ul>
          </div>

          <div>
            <p className="text-[11px] uppercase tracking-[0.3em] text-brandgold mb-5">Client Care</p>
            <ul className="space-y-2.5 text-sm text-softwhite/65">
              <li>
                <button onClick={() => onLegal('shipping')} className="hover:text-brandgold transition-colors duration-300">
                  Shipping &amp; Returns
                </button>
              </li>
              <li>
                <button onClick={() => onLegal('privacy')} className="hover:text-brandgold transition-colors duration-300">
                  Privacy Policy
                </button>
              </li>
              <li>
                <button onClick={() => onLegal('terms')} className="hover:text-brandgold transition-colors duration-300">
                  Terms &amp; Conditions
                </button>
              </li>
              <li>
                <button onClick={() => onLegal('refunds')} className="hover:text-brandgold transition-colors duration-300">
                  Refund &amp; Return Policy
                </button>
              </li>
            </ul>
            <p className="mt-5 text-sm text-softwhite/65">
              Dubai WhatsApp: <a href={`https://wa.me/${UAE_WHATSAPP}`} target="_blank" rel="noreferrer" className="text-brandgold hover:text-goldmuted">+971 56 835 2361</a>
            </p>
            <p className="mt-1 text-sm text-softwhite/65">
              Colombo WhatsApp: <a href={`https://wa.me/${SL_WHATSAPP}`} target="_blank" rel="noreferrer" className="text-brandgold hover:text-goldmuted">+94 71 429 9427</a>
            </p>
          </div>

          <div>
            <p className="text-[11px] uppercase tracking-[0.3em] text-brandgold mb-5">The Atelier</p>
            <p className="text-sm text-softwhite/65 leading-relaxed">
              New compositions, private previews and atelier stories â€” once a month, never more.
            </p>
            {subscribed ? (
              <p className="mt-4 flex items-center gap-2 text-sm text-brandgold">
                <ShieldCheck size={15} /> Welcome to the list.
              </p>
            ) : (
              <form
                className="mt-4 flex"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newsletter.trim())) setSubscribed(true);
                }}
              >
                <input
                  type="email"
                  required
                  value={newsletter}
                  onChange={(e) => setNewsletter(e.target.value)}
                  placeholder="Email address"
                  className="w-full bg-black/50 border border-[#C5A46D]/30 px-4 py-2.5 text-sm text-white placeholder:text-softwhite/30 focus:border-brandgold outline-none transition-colors"
                />
                <button
                  type="submit"
                  className="shrink-0 bg-brandgold px-4 text-midnight hover:bg-goldmuted transition-colors duration-300"
                  aria-label="Subscribe"
                >
                  <Mail size={16} />
                </button>
              </form>
            )}
          </div>
        </div>

        <div className="mt-16 pt-6 border-t border-[#C5A46D]/15 text-center space-y-2">
          <p className="text-xs text-softwhite/50 leading-relaxed">
            Â© {year} RIOX FZE LLC | Trade License No: 2621022392888 | BC-889600, 26th Floor,
            Amber Gem Tower, Ajman, United Arab Emirates
          </p>
          <div className="text-xs text-softwhite/50 flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5">
            <span className="inline-flex flex-wrap items-center justify-center gap-1.5 break-all sm:break-normal">
              <Truck size={12} className="text-brandgold shrink-0" />
              <span>Email:</span>
              <a href="mailto:pasindusandakalum2003@gmail.com" className="text-brandgold hover:text-goldmuted">
                pasindusandakalum2003@gmail.com
              </a>
            </span>
            <span className="hidden sm:inline">|</span>
            <span className="whitespace-nowrap">UAE Hotline: +971 56 835 2361</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
