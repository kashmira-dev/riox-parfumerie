import { useEffect, useState } from 'react';
import { LogOut, ArrowLeft } from 'lucide-react';
import AdminGate from '@/pages/AdminGate';
import { OrdersTab } from '@/pages/OrdersTab';
import CatalogTab from '@/pages/CatalogTab';
import FeedbackTab from '@/pages/FeedbackTab';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { collection, onSnapshot } from 'firebase/firestore';
import { auth, db } from '@/firebase';

const TABS = [
  { key: 'uae', label: 'Dubai / UAE Orders (AED)' },
  { key: 'sl', label: 'Sri Lanka Orders (LKR)' },
  { key: 'catalog', label: 'Perfumes Catalog' },
  { key: 'feedback', label: 'Customer Feedback' },
] as const;

type TabKey = (typeof TABS)[number]['key'];

const STORE_HOME_HREF = (import.meta.env.BASE_URL || '/').replace(/\/?$/, '/');

export default function Admin() {
  const [tab, setTab] = useState<TabKey>('uae');
  const [pendingCounts, setPendingCounts] = useState<{ UAE: number; SL: number }>({
    UAE: 0,
    SL: 0,
  });

  useEffect(() => {
    const firebaseAuth = auth;
    const firestore = db;
    if (!firebaseAuth || !firestore) return;

    let unsubscribeOrders: (() => void) | undefined;

    const unsubscribeAuth = onAuthStateChanged(firebaseAuth, (currentUser) => {
      unsubscribeOrders?.();
      unsubscribeOrders = undefined;

      if (!currentUser) {
        setPendingCounts({ UAE: 0, SL: 0 });
        return;
      }

      unsubscribeOrders = onSnapshot(
        collection(firestore, 'orders'),
        (snap) => {
          let uae = 0;
          let sl = 0;
          snap.forEach((d) => {
            const data = d.data() as {
              region?: string;
              status?: string;
              isDeleted?: boolean;
            };
            if (data.isDeleted !== true && data.status === 'Pending') {
              if (data.region === 'UAE') uae += 1;
              if (data.region === 'SL') sl += 1;
            }
          });
          setPendingCounts({ UAE: uae, SL: sl });
        },
        () => {
          setPendingCounts({ UAE: 0, SL: 0 });
        }
      );
    });

    return () => {
      unsubscribeOrders?.();
      unsubscribeAuth();
    };
  }, []);

  return (
    <AdminGate>
      {(user) => (
        <div className="min-h-screen bg-obsidian">
          <header className="border-b border-[#D4AF37]/15 bg-charcoal/60 backdrop-blur-md">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-4">
                <a
                  href={STORE_HOME_HREF}
                  className="text-ivory/50 hover:text-gold transition-colors"
                  aria-label="Back to store"
                >
                  <ArrowLeft size={18} />
                </a>
                <div>
                  <p className="font-serif text-xl tracking-[0.15em] text-gold-shimmer">
                    RIOX ATELIER CONSOLE
                  </p>
                  <p className="text-[10px] uppercase tracking-[0.25em] text-ivory/40">
                    {user.email}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (auth) {
                    void signOut(auth);
                  }
                }}
                className="inline-flex items-center gap-2 rounded-full border border-[#D4AF37]/25 px-4 py-2 text-xs text-ivory/70 hover:text-gold hover:border-gold transition-colors"
              >
                <LogOut size={13} /> Sign Out
              </button>
            </div>
            <div className="max-w-7xl mx-auto px-4 sm:px-6 flex gap-1 overflow-x-auto">
              {TABS.map((t) => {
                const badgeCount =
                  t.key === 'uae' ? pendingCounts.UAE : t.key === 'sl' ? pendingCounts.SL : 0;

                return (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => setTab(t.key)}
                    className={`inline-flex items-center gap-2 px-5 py-3 text-xs uppercase tracking-wider whitespace-nowrap border-b-2 transition-colors ${
                      tab === t.key
                        ? 'border-gold text-champagne'
                        : 'border-transparent text-ivory/45 hover:text-ivory/80'
                    }`}
                  >
                    <span>{t.label}</span>
                    {badgeCount > 0 && (
                      <span className="rounded-full bg-[#F5D061] px-2 py-0.5 text-[10px] font-semibold text-obsidian">
                        {badgeCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </header>

          <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
            {tab === 'uae' && <OrdersTab region="UAE" />}
            {tab === 'sl' && <OrdersTab region="SL" />}
            {tab === 'catalog' && <CatalogTab />}
            {tab === 'feedback' && <FeedbackTab />}
          </main>
        </div>
      )}
    </AdminGate>
  );
}