import { BrowserRouter, Route, Routes, useLocation, Link, useNavigate } from 'react-router-dom';
import { useEffect, useState } from 'react';
import Header from '@/components/Header';
import Hero from '@/components/Hero';
import Collection from '@/components/Collection';
import CartDrawer from '@/components/CartDrawer';
import Footer from '@/components/Footer';
import LegalModal from '@/components/LegalModal';
import Checkout from '@/pages/Checkout';
import Account from '@/pages/Account';
import Admin from '@/pages/Admin';
import { StoreProvider } from '@/context/StoreContext';
import type { LegalKey } from '@/components/LegalModal';
import {
  SignatureCarousel,
  PerfumeInMotion,
  NotesMaterials,
  RioxSignatureBanner,
  Atelier,
  FindYourSignature,
} from '@/components/EditorialSections';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

function Boutique() {
  const [cartOpen, setCartOpen] = useState(false);
  const [legal, setLegal] = useState<LegalKey | null>(null);
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-ink">
      <Header onOpenCart={() => setCartOpen(true)} />
      <main>
        <Hero />
        <SignatureCarousel />
        <PerfumeInMotion />
        <NotesMaterials />
        <Collection />
        <RioxSignatureBanner />
        <Atelier />
        <FindYourSignature />
      </main>
      <Footer onLegal={setLegal} />
      <CartDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        onCheckout={() => {
          setCartOpen(false);
          navigate('/checkout');
        }}
      />
      <LegalModal openKey={legal} onClose={() => setLegal(null)} />
    </div>
  );
}

function CheckoutPage() {
  return (
    <div className="min-h-screen bg-obsidian flex flex-col">
      <header className="fixed top-0 inset-x-0 z-50 bg-obsidian/70 backdrop-blur-md border-b border-[#D4AF37]/15">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-center">
          <Link to="/" className="font-serif text-2xl tracking-[0.2em] text-gold-shimmer">
            RIOX
          </Link>
        </div>
      </header>
      <div className="flex-1">
        <Checkout />
      </div>
      <Footer onLegal={() => {}} />
    </div>
  );
}

function AccountPage() {
  return (
    <div className="min-h-screen bg-obsidian flex flex-col">
      <header className="fixed top-0 inset-x-0 z-50 bg-obsidian/70 backdrop-blur-md border-b border-[#D4AF37]/15">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link to="/" className="font-serif text-2xl tracking-[0.2em] text-gold-shimmer">
            RIOX
          </Link>
          <Link
            to="/"
            className="text-xs uppercase tracking-wider text-ivory/50 hover:text-gold transition-colors"
          >
            Boutique
          </Link>
        </div>
      </header>
      <div className="flex-1 flex flex-col">
        <Account />
      </div>
      <Footer onLegal={() => {}} />
    </div>
  );
}

const routerBasename = import.meta.env.BASE_URL.replace(/\/+$/, '') || '/';

export default function App() {
  return (
    <StoreProvider>
      <BrowserRouter basename={routerBasename}>
        <ScrollToTop />
        <Routes>
          <Route path="/admin/*" element={<Admin />} />
          <Route path="/account" element={<AccountPage />} />
          <Route path="/checkout" element={<CheckoutPage />} />
          <Route path="*" element={<Boutique />} />
        </Routes>
      </BrowserRouter>
    </StoreProvider>
  );
}