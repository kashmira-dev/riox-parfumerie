import { useEffect, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendEmailVerification,
  signOut,
  type User,
} from 'firebase/auth';
import { collection, doc, getDoc, getDocs, query, where } from 'firebase/firestore';
import { auth, db } from '@/firebase';
import { Link } from 'react-router-dom';
import {
  Crown,
  LogOut,
  Package,
  ShieldCheck,
  MailWarning,
  Sparkles,
  ArrowLeft,
  Lock,
  Mail,
  Search,
} from 'lucide-react';

const ADMIN_EMAILS = [
  'himashikashmira2003@gmail.com',
  'pasindusandakalum2003@gmail.com',
];

interface TrackedOrder {
  id: string;
  orderNumber?: string;
  region?: 'UAE' | 'SL';
  currency?: 'AED' | 'LKR';
  total?: number;
  status?: string;
  paymentMethod?: string;
  paymentStatus?: string;
  emirateOrDistrict?: string;
  createdAt?: number | { seconds: number };
  items?: { name: string; size: string; qty: number; unitPrice?: number }[];
}

function formatOrderPrice(order: TrackedOrder) {
  const amt = order.total ?? 0;
  const isUae = order.region === 'UAE' || order.currency === 'AED';
  return isUae ? `AED ${amt.toLocaleString()}` : `Rs. ${amt.toLocaleString()}`;
}

export default function Account() {
  const [user, setUser] = useState<User | null | undefined>(undefined);
  const [isRegister, setIsRegister] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [loading, setLoading] = useState(false);
  const [orders, setOrders] = useState<TrackedOrder[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);

  // Single-order lookup state by exact Order ID (e.g., RIOX-4821)
  const [trackInput, setTrackInput] = useState('');
  const [trackLoading, setTrackLoading] = useState(false);
  const [trackError, setTrackError] = useState('');
  const [trackedOrder, setTrackedOrder] = useState<TrackedOrder | null>(null);

  useEffect(() => {
    if (!auth) {
      setUser(null);
      return;
    }
    return onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      const userEmail = currentUser?.email?.toLowerCase();
      if (userEmail && db && ADMIN_EMAILS.includes(userEmail)) {
        setOrdersLoading(true);
        try {
          const q = query(collection(db, 'orders'), where('email', '==', userEmail));
          const snap = await getDocs(q);
          setOrders(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<TrackedOrder, 'id'>) })));
        } catch {
          setOrders([]);
        } finally {
          setOrdersLoading(false);
        }
      } else {
        setOrders([]);
      }
    });
  }, []);

  const handleTrackOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setTrackError('');
    setTrackedOrder(null);

    const normalizedId = trackInput.trim().toUpperCase();
    if (!normalizedId) {
      setTrackError('Please enter your Order ID (for example: RIOX-1234).');
      return;
    }

    if (!db) {
      setTrackError('Database connection is not configured.');
      return;
    }

    setTrackLoading(true);
    try {
      // Single-document read (`get`) matching `allow get: if true;` in Firestore rules
      const snap = await getDoc(doc(db, 'orders', normalizedId));
      if (!snap.exists()) {
        setTrackError(`No order found with ID "${normalizedId}". Check your reference and try again.`);
        return;
      }

      const data = snap.data() as Omit<TrackedOrder, 'id'>;
      setTrackedOrder({
        id: snap.id,
        orderNumber: data.orderNumber || snap.id,
        region: data.region,
        currency: data.currency,
        total: data.total,
        status: data.status || 'Pending',
        paymentMethod: data.paymentMethod,
        paymentStatus: data.paymentStatus,
        emirateOrDistrict: data.emirateOrDistrict,
        createdAt: data.createdAt,
        items: data.items,
      });
    } catch {
      setTrackError('Unable to look up this order right now. Please verify the Order ID.');
    } finally {
      setTrackLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auth) return;
    setError('');
    setInfo('');

    const cleanEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setLoading(true);
    try {
      if (isRegister) {
        const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
        await sendEmailVerification(cred.user);
        setInfo('Account created! A verification link has been sent to your email.');
      } else {
        await signInWithEmailAndPassword(auth, cleanEmail, password);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Authentication failed';
      setError(msg.replace('Firebase: ', ''));
    } finally {
      setLoading(false);
    }
  };

  const resendVerification = async () => {
    if (!user) return;
    try {
      await sendEmailVerification(user);
      setInfo('Verification link resent! Please check your inbox or spam folder.');
    } catch {
      setError('Please wait a moment before requesting another email.');
    }
  };

  const renderOrderTrackerCard = () => (
    <div className="rounded-3xl bg-[#111115]/95 border border-[#F5D061]/30 p-6 sm:p-8 space-y-5 shadow-[0_0_35px_rgba(212,175,55,0.08)]">
      <div className="space-y-1">
        <p className="text-[10px] uppercase tracking-[0.3em] text-[#F5D061]">
          Instant Order Lookup
        </p>
        <h2 className="font-serif text-2xl text-white">Track Your Order</h2>
        <p className="text-xs text-ivory/60">
          Enter your exact Order ID (e.g. <span className="text-champagne font-medium">RIOX-1234</span>) to view live fulfillment and payment status.
        </p>
      </div>

      <form onSubmit={handleTrackOrder} className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#F5D061]/70" />
          <input
            type="text"
            value={trackInput}
            onChange={(e) => setTrackInput(e.target.value)}
            placeholder="Enter Order ID (e.g. RIOX-4821)"
            className="w-full rounded-xl bg-black/60 border border-[#D4AF37]/30 pl-10 pr-4 py-3 text-sm uppercase text-white placeholder:normal-case placeholder:text-ivory/35 focus:border-[#F5D061] focus:outline-none"
          />
        </div>
        <button
          type="submit"
          disabled={trackLoading}
          className="rounded-full bg-gradient-to-r from-[#F5D061] via-[#D4AF37] to-[#B8860B] px-7 py-3 text-xs font-semibold uppercase tracking-[0.2em] text-black hover:brightness-110 transition-all disabled:opacity-50"
        >
          {trackLoading ? 'Checking...' : 'Track Order'}
        </button>
      </form>

      {trackError && (
        <div className="rounded-xl bg-red-500/10 border border-red-500/40 px-4 py-3 text-xs text-red-300">
          {trackError}
        </div>
      )}

      {trackedOrder && (
        <div className="rounded-2xl bg-black/60 border border-[#D4AF37]/30 p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#D4AF37]/15 pb-4">
            <div>
              <p className="text-[10px] uppercase tracking-wider text-ivory/45">Order Reference</p>
              <p className="font-serif text-2xl text-[#F5D061]">{trackedOrder.orderNumber || trackedOrder.id}</p>
              {trackedOrder.emirateOrDistrict && (
                <p className="text-xs text-ivory/60 mt-0.5">Destination: {trackedOrder.emirateOrDistrict}</p>
              )}
            </div>
            <div className="text-left sm:text-right space-y-1">
              <span className="inline-block rounded-full bg-[#D4AF37]/15 border border-[#F5D061]/35 px-3 py-1 text-[11px] font-medium uppercase tracking-wider text-[#F5D061]">
                {trackedOrder.status || 'Pending'}
              </span>
              {trackedOrder.paymentStatus && (
                <p className="text-xs text-ivory/70">
                  Payment: <span className="text-champagne">{trackedOrder.paymentStatus}</span>
                </p>
              )}
            </div>
          </div>

          {trackedOrder.items && trackedOrder.items.length > 0 && (
            <div className="space-y-1.5 text-xs text-ivory/80">
              {trackedOrder.items.map((item, idx) => (
                <div key={idx} className="flex justify-between">
                  <span>
                    {item.name} ({item.size === 'discovery' ? 'Discovery Set' : item.size}) × {item.qty}
                  </span>
                  {typeof item.unitPrice === 'number' && (
                    <span className="text-ivory/65">
                      {(trackedOrder.region === 'UAE' || trackedOrder.currency === 'AED' ? 'AED ' : 'Rs. ') +
                        (item.unitPrice * item.qty).toLocaleString()}
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}

          <div className="flex items-center justify-between pt-3 border-t border-[#D4AF37]/15 text-sm">
            <span className="text-ivory/60">{trackedOrder.paymentMethod || 'Order Total'}</span>
            <span className="font-semibold text-[#F5D061]">{formatOrderPrice(trackedOrder)}</span>
          </div>
        </div>
      )}
    </div>
  );

  if (user === undefined) {
    return (
      <div className="flex-1 flex items-center justify-center pt-24 text-gold font-serif text-xl">
        Entering Private Lounge...
      </div>
    );
  }

  // ─── LUXURY LOGIN / REGISTER + ORDER TRACKER VIEW ──────────────────────────
  if (!user) {
    return (
      <div className="flex-1 px-4 pt-28 pb-16 relative overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,_rgba(212,175,55,0.16),_transparent_60%)] pointer-events-none" />
        <div className="max-w-xl mx-auto space-y-8 relative z-10">
          {renderOrderTrackerCard()}

          <div className="w-full rounded-2xl bg-[#111115]/90 backdrop-blur-xl border border-[#F5D061]/30 p-8 shadow-[0_0_50px_rgba(212,175,55,0.12)]">
            <div className="text-center space-y-2 mb-7">
              <p className="text-[10px] uppercase tracking-[0.35em] text-[#F5D061]">
                RioX Privé Membership
              </p>
              <h1 className="font-serif text-3xl text-white">
                {isRegister ? 'Create Private Account' : 'Client Sign In'}
              </h1>
              <p className="text-xs text-[#F8F6F0]/60">
                {isRegister
                  ? 'Register with a verified email to access private member features'
                  : 'Sign in to your RioX account'}
              </p>
            </div>

            {error && (
              <div className="mb-4 rounded-xl bg-red-500/10 border border-red-500/40 px-4 py-3 text-xs text-red-300">
                {error}
              </div>
            )}
            {info && (
              <div className="mb-4 rounded-xl bg-emerald-500/10 border border-emerald-500/40 px-4 py-3 text-xs text-emerald-300">
                {info}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="relative">
                <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#F5D061]/70" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Email address"
                  className="w-full rounded-xl bg-black/60 border border-[#D4AF37]/30 pl-10 pr-4 py-3 text-sm text-white placeholder:text-ivory/35 focus:border-[#F5D061] focus:outline-none"
                />
              </div>

              <div className="relative">
                <Lock size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#F5D061]/70" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Password (min 6 characters)"
                  className="w-full rounded-xl bg-black/60 border border-[#D4AF37]/30 pl-10 pr-4 py-3 text-sm text-white placeholder:text-ivory/35 focus:border-[#F5D061] focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-full bg-gradient-to-r from-[#F5D061] via-[#D4AF37] to-[#B8860B] py-3.5 text-xs font-semibold uppercase tracking-[0.2em] text-black shadow-[0_0_25px_rgba(212,175,55,0.3)] hover:brightness-110 transition-all disabled:opacity-50"
              >
                {loading ? 'Please wait...' : isRegister ? 'Create Account' : 'Sign In'}
              </button>
            </form>

            <div className="mt-6 pt-5 border-t border-[#D4AF37]/15 flex items-center justify-between text-xs">
              <button
                type="button"
                onClick={() => {
                  setIsRegister(!isRegister);
                  setError('');
                  setInfo('');
                }}
                className="text-[#F5D061] hover:underline"
              >
                {isRegister ? 'Already a member? Sign In' : 'New client? Create an account'}
              </button>
              <Link to="/" className="text-ivory/60 hover:text-white transition-colors">
                Continue as guest →
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ─── LUXURY LOGGED-IN VIP DASHBOARD VIEW ────────────────────────────────────
  return (
    <div className="flex-1 pt-28 pb-20 px-4 sm:px-6 relative overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,_rgba(212,175,55,0.15),_transparent_55%)] pointer-events-none" />

      <div className="max-w-4xl mx-auto space-y-8 relative z-10">
        {!user.emailVerified && (
          <div className="rounded-2xl bg-amber-500/10 border border-amber-400/40 p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <MailWarning className="text-amber-400 shrink-0" size={20} />
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-amber-300">
                  Email Verification Pending
                </p>
                <p className="text-xs text-ivory/75">
                  Please verify <span className="text-white font-medium">{user.email}</span> via the link sent to your inbox.
                </p>
              </div>
            </div>
            <button
              onClick={resendVerification}
              className="rounded-full bg-amber-400/20 border border-amber-400/50 px-4 py-1.5 text-xs text-amber-200 hover:bg-amber-400/30 transition-colors"
            >
              Resend Verification Email
            </button>
          </div>
        )}

        {info && (
          <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/40 px-4 py-3 text-xs text-emerald-300">
            {info}
          </div>
        )}

        {/* VIP Gold Membership Card */}
        <div className="rounded-3xl bg-gradient-to-br from-[#17171D] via-[#101014] to-[#0A0A0D] border border-[#F5D061]/35 p-6 sm:p-8 shadow-[0_0_45px_rgba(212,175,55,0.14)] flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="space-y-3">
            <div className="inline-flex items-center gap-2 rounded-full bg-[#D4AF37]/15 border border-[#F5D061]/40 px-3.5 py-1">
              <Crown size={13} className="text-[#F5D061]" />
              <span className="text-[10px] font-semibold uppercase tracking-[0.25em] text-[#F5D061]">
                RioX Privé Member
              </span>
            </div>
            <h1 className="font-serif text-2xl sm:text-4xl text-white break-all">
              {user.email}
            </h1>
            <div className="flex flex-wrap items-center gap-4 text-xs text-ivory/65">
              <span className="inline-flex items-center gap-1.5 text-emerald-400">
                <ShieldCheck size={14} />
                {user.emailVerified ? 'Verified Client' : 'Unverified Email'}
              </span>
              <span>•</span>
              <span>Dubai & Colombo Atelier Access</span>
            </div>
          </div>

          <button
            onClick={() => auth && signOut(auth)}
            className="self-start sm:self-center inline-flex items-center gap-2 rounded-full border border-[#F5D061]/35 bg-black/50 px-5 py-2.5 text-xs uppercase tracking-wider text-white hover:border-[#F5D061] hover:text-[#F5D061] transition-all"
          >
            <LogOut size={14} /> Sign Out
          </button>
        </div>

        {/* Order Tracker Card */}
        {renderOrderTrackerCard()}

        {/* Order History Section */}
        <div className="rounded-3xl bg-[#111115]/90 border border-[#D4AF37]/20 p-6 sm:p-8 space-y-6">
          <div className="flex items-center justify-between border-b border-[#D4AF37]/15 pb-4">
            <div className="flex items-center gap-2.5">
              <Package size={18} className="text-[#F5D061]" />
              <h2 className="font-serif text-2xl text-white">Order History</h2>
            </div>
            <span className="text-xs uppercase tracking-wider text-ivory/45">
              {orders.length} {orders.length === 1 ? 'Order' : 'Orders'}
            </span>
          </div>

          {ordersLoading ? (
            <p className="text-center py-10 text-xs uppercase tracking-widest text-ivory/50">
              Retrieving orders...
            </p>
          ) : orders.length === 0 ? (
            <div className="text-center py-12 space-y-5">
              <div className="w-12 h-12 rounded-full bg-[#D4AF37]/10 border border-[#F5D061]/30 flex items-center justify-center mx-auto text-[#F5D061]">
                <Sparkles size={20} />
              </div>
              <div className="space-y-1">
                <p className="font-serif text-xl text-white">Your Private Wardrobe Awaits</p>
                <p className="text-xs text-ivory/55 max-w-sm mx-auto">
                  Use the Order Tracker above with your RIOX Order ID, or explore our signature extraits crafted in Dubai and Colombo.
                </p>
              </div>
              <Link
                to="/"
                className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#F5D061] via-[#D4AF37] to-[#B8860B] px-7 py-3 text-xs font-semibold uppercase tracking-[0.18em] text-black shadow-[0_0_25px_rgba(212,175,55,0.28)] hover:brightness-110 transition-all"
              >
                Discover the Collection
              </Link>
            </div>
          ) : (
            <div className="space-y-3">
              {orders.map((ord) => (
                <div
                  key={ord.id}
                  className="rounded-2xl bg-black/50 border border-[#D4AF37]/20 p-4 flex flex-wrap items-center justify-between gap-4"
                >
                  <div>
                    <p className="font-serif text-lg text-[#F5D061]">
                      {ord.orderNumber || ord.id}
                    </p>
                    <p className="text-xs text-ivory/70">
                      {ord.items?.map((i) => `${i.name} (${i.size}) ×${i.qty}`).join(', ')}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-semibold text-white">
                      {formatOrderPrice(ord)}
                    </p>
                    <span className="inline-block mt-1 rounded-full bg-[#D4AF37]/15 px-3 py-0.5 text-[10px] uppercase tracking-wider text-[#F5D061]">
                      {ord.status || 'Pending'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div>
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.2em] text-ivory/55 hover:text-[#F5D061] transition-colors"
          >
            <ArrowLeft size={14} /> Return to the Boutique
          </Link>
        </div>
      </div>
    </div>
  );
}