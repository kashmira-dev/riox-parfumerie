import { useEffect, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendEmailVerification,
  signOut,
  EmailAuthProvider,
  reauthenticateWithCredential,
  type User,
} from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, authPersistenceReady, db } from '@/firebase';
import { getUserOrders, getUserProfile, upsertUserProfile } from '@/services/dataService';
import type { Order, UserProfile } from '@/types';
import { Link, useNavigate } from 'react-router-dom';
import {
  Crown,
  LogOut,
  Package,
  ShieldCheck,
  MailWarning,
  Sparkles,
  ArrowLeft,
  Lock,
  Eye,
  EyeOff,
  Mail,
  Search,
  User as UserIcon,
  Phone,
  MapPin,
  X,
} from 'lucide-react';

const ADMIN_EMAILS = ['himashikashmira2003@gmail.com'];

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
  isDeleted?: boolean;
}

function formatOrderPrice(order: TrackedOrder) {
  const amt = order.total ?? 0;
  const isUae = order.region === 'UAE' || order.currency === 'AED';
  return isUae ? `AED ${amt.toLocaleString()}` : `Rs. ${amt.toLocaleString()}`;
}

export default function Account() {
  const navigate = useNavigate();
  const [user, setUser] = useState<User | null | undefined>(undefined);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isAdminUser, setIsAdminUser] = useState(false);
  const [hasAdminClaim, setHasAdminClaim] = useState(false);
  const [isRegister, setIsRegister] = useState(false);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [loading, setLoading] = useState(false);
  const [orders, setOrders] = useState<Order[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);

  // Step-up Admin Panel verification modal state
  const [adminModalOpen, setAdminModalOpen] = useState(false);
  const [adminEmailInput, setAdminEmailInput] = useState('');
  const [adminPasswordInput, setAdminPasswordInput] = useState('');
  const [showAdminPassword, setShowAdminPassword] = useState(false);
  const [adminAuthError, setAdminAuthError] = useState('');
  const [adminVerifying, setAdminVerifying] = useState(false);

  // Profile edit state
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editAddress, setEditAddress] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  // Single-order lookup state by exact Order ID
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
      if (currentUser) {
        const userEmail = currentUser.email?.trim().toLowerCase() ?? '';
        const tokenResult = await currentUser.getIdTokenResult().catch(() => null);
        const claimIsAdmin = tokenResult?.claims?.admin === true;
        setHasAdminClaim(claimIsAdmin);
        setIsAdminUser(claimIsAdmin);
        setAdminEmailInput(userEmail);

        setOrdersLoading(true);
        try {
          const [prof, userOrders] = await Promise.all([
            getUserProfile(currentUser.uid).catch(() => null),
            getUserOrders(currentUser.uid, userEmail).catch(() => []),
          ]);
          setProfile(prof);
          setEditName(prof?.name ?? '');
          setEditPhone(prof?.phone ?? '');
          setEditAddress(prof?.defaultAddressLine ?? '');
          setOrders(userOrders);
        } catch {
          setOrders([]);
        } finally {
          setOrdersLoading(false);
        }
      } else {
        setIsAdminUser(false);
        setHasAdminClaim(false);
        setAdminModalOpen(false);
        setProfile(null);
        setOrders([]);
      }
    });
  }, []);

  const openAdminModal = () => {
    const currentEmail = user?.email?.trim().toLowerCase() ?? '';
    setAdminEmailInput(currentEmail);
    setAdminPasswordInput('');
    setShowAdminPassword(false);
    setAdminAuthError('');
    setAdminModalOpen(true);
  };

  const handleAdminStepUpVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !user.email) return;

    const enteredEmail = adminEmailInput.trim().toLowerCase();
    const currentEmail = user.email.trim().toLowerCase();

    if (enteredEmail !== currentEmail || !ADMIN_EMAILS.includes(enteredEmail)) {
      setAdminAuthError('This account is not authorized for Admin Panel access.');
      return;
    }

    if (!adminPasswordInput) {
      setAdminAuthError('Please enter your admin password.');
      return;
    }

    setAdminVerifying(true);
    setAdminAuthError('');
    try {
      const credential = EmailAuthProvider.credential(currentEmail, adminPasswordInput);
      await reauthenticateWithCredential(user, credential);
      const refreshedToken = await user.getIdTokenResult(true);
      const claimIsAdmin = refreshedToken?.claims?.admin === true;
      setHasAdminClaim(claimIsAdmin);
      setIsAdminUser(claimIsAdmin);

      if (!claimIsAdmin) {
        setAdminAuthError('Admin custom claim (admin: true) is missing on this account.');
        return;
      }

      sessionStorage.setItem('riox_admin_verified_at', String(Date.now()));
      setAdminModalOpen(false);
      setAdminPasswordInput('');
      navigate('/admin');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Verification failed.';
      setAdminAuthError(msg.replace('Firebase: ', ''));
    } finally {
      setAdminVerifying(false);
    }
  };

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
      const snap = await getDoc(doc(db, 'orders', normalizedId));
      if (!snap.exists()) {
        setTrackError('Order not found');
        return;
      }

      const data = snap.data() as Omit<TrackedOrder, 'id'>;
      if (data.isDeleted === true) {
        setTrackError('Order not found');
        return;
      }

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
      await authPersistenceReady;
      if (isRegister) {
        const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
        await upsertUserProfile(
          cred.user.uid,
          {
            email: cleanEmail,
            name: fullName.trim() || undefined,
            phone: phone.trim() || undefined,
          },
          { isNewAccount: true },
        );
        await sendEmailVerification(cred.user);
        setInfo('Account created! Profile saved & verification link sent to your email.');
      } else {
        const cred = await signInWithEmailAndPassword(auth, cleanEmail, password);
        await upsertUserProfile(cred.user.uid, { email: cleanEmail });
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Authentication failed';
      setError(msg.replace('Firebase: ', ''));
    } finally {
      setLoading(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSavingProfile(true);
    setError('');
    setInfo('');
    try {
      const updates = {
        email: user.email?.toLowerCase() ?? '',
        name: editName.trim() || undefined,
        phone: editPhone.trim() || undefined,
        defaultAddressLine: editAddress.trim() || undefined,
      };
      await upsertUserProfile(user.uid, updates);
      setProfile((prev) => ({ ...(prev ?? { uid: user.uid, email: updates.email }), ...updates }));
      setInfo('Profile details saved.');
    } catch {
      setError('Could not save profile details.');
    } finally {
      setSavingProfile(false);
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
                  ? 'Register with a verified email to save your profile and orders'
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
              {isRegister && (
                <>
                  <div className="relative">
                    <UserIcon size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#F5D061]/70" />
                    <input
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Full name"
                      className="w-full rounded-xl bg-black/60 border border-[#D4AF37]/30 pl-10 pr-4 py-3 text-sm text-white placeholder:text-ivory/35 focus:border-[#F5D061] focus:outline-none"
                    />
                  </div>
                  <div className="relative">
                    <Phone size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#F5D061]/70" />
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="Mobile number (e.g. 05X XXX XXXX or 07X XXX XXXX)"
                      className="w-full rounded-xl bg-black/60 border border-[#D4AF37]/30 pl-10 pr-4 py-3 text-sm text-white placeholder:text-ivory/35 focus:border-[#F5D061] focus:outline-none"
                    />
                  </div>
                </>
              )}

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
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Password (min 6 characters)"
                  className="w-full rounded-xl bg-black/60 border border-[#D4AF37]/30 pl-10 pr-11 py-3 text-sm text-white placeholder:text-ivory/35 focus:border-[#F5D061] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#F5D061]/70 hover:text-[#F5D061] transition-colors"
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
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

        {error && (
          <div className="rounded-xl bg-red-500/10 border border-red-500/40 px-4 py-3 text-xs text-red-300">
            {error}
          </div>
        )}
        {info && (
          <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/40 px-4 py-3 text-xs text-emerald-300">
            {info}
          </div>
        )}

        <div className="rounded-3xl bg-gradient-to-br from-[#17171D] via-[#101014] to-[#0A0A0D] border border-[#F5D061]/35 p-6 sm:p-8 shadow-[0_0_45px_rgba(212,175,55,0.14)] flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="space-y-3">
            <div className="inline-flex items-center gap-2 rounded-full bg-[#D4AF37]/15 border border-[#F5D061]/40 px-3.5 py-1">
              <Crown size={13} className="text-[#F5D061]" />
              <span className="text-[10px] font-semibold uppercase tracking-[0.25em] text-[#F5D061]">
                RioX Privé Member
              </span>
            </div>
            <h1 className="font-serif text-2xl sm:text-4xl text-white break-all">
              {profile?.name || user.email}
            </h1>
            <div className="flex flex-wrap items-center gap-4 text-xs text-ivory/65">
              <span>{user.email}</span>
              <span>•</span>
              <span className="inline-flex items-center gap-1.5 text-emerald-400">
                <ShieldCheck size={14} />
                {user.emailVerified ? 'Verified Client' : 'Unverified Email'}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 self-start sm:self-center">
            {isAdminUser && (
              <button
                type="button"
                onClick={openAdminModal}
                className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#F5D061] via-[#D4AF37] to-[#B8860B] px-5 py-2.5 text-xs font-semibold uppercase tracking-wider text-black shadow-[0_0_25px_rgba(212,175,55,0.3)] hover:brightness-110 transition-all"
              >
                <Crown size={14} /> Admin Panel Login
              </button>
            )}
            <button
              onClick={() => auth && signOut(auth)}
              className="inline-flex items-center gap-2 rounded-full border border-[#F5D061]/35 bg-black/50 px-5 py-2.5 text-xs uppercase tracking-wider text-white hover:border-[#F5D061] hover:text-[#F5D061] transition-all"
            >
              <LogOut size={14} /> Sign Out
            </button>
          </div>
        </div>

        {/* Saved Profile Details */}
        <form
          onSubmit={handleSaveProfile}
          className="rounded-3xl bg-[#111115]/90 border border-[#D4AF37]/20 p-6 sm:p-8 space-y-4"
        >
          <h2 className="font-serif text-2xl text-white">Saved Member Details</h2>
          <div className="grid sm:grid-cols-3 gap-4">
            <div className="relative">
              <UserIcon size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#F5D061]/70" />
              <input
                type="text"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                placeholder="Full name"
                className="w-full rounded-xl bg-black/60 border border-[#D4AF37]/30 pl-10 pr-4 py-2.5 text-sm text-white"
              />
            </div>
            <div className="relative">
              <Phone size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#F5D061]/70" />
              <input
                type="tel"
                value={editPhone}
                onChange={(e) => setEditPhone(e.target.value)}
                placeholder="Mobile number"
                className="w-full rounded-xl bg-black/60 border border-[#D4AF37]/30 pl-10 pr-4 py-2.5 text-sm text-white"
              />
            </div>
            <div className="relative">
              <MapPin size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#F5D061]/70" />
              <input
                type="text"
                value={editAddress}
                onChange={(e) => setEditAddress(e.target.value)}
                placeholder="Default delivery address"
                className="w-full rounded-xl bg-black/60 border border-[#D4AF37]/30 pl-10 pr-4 py-2.5 text-sm text-white"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={savingProfile}
            className="rounded-full bg-[#D4AF37]/20 border border-[#F5D061]/40 px-6 py-2 text-xs font-semibold uppercase tracking-wider text-[#F5D061] hover:bg-[#D4AF37]/30 transition-colors disabled:opacity-50"
          >
            {savingProfile ? 'Saving...' : 'Save Profile'}
          </button>
        </form>

        {renderOrderTrackerCard()}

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
                  Orders placed while signed in will appear here automatically.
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
                    <p className="font-serif text-lg text-[#F5D061]">{ord.id}</p>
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

      {/* Step-Up Admin Re-Authentication Modal */}
      {adminModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-[#111115] border border-[#F5D061]/35 p-6 sm:p-7 shadow-[0_0_50px_rgba(212,175,55,0.2)] space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[10px] uppercase tracking-[0.3em] text-[#F5D061]">
                  Step-Up Security
                </p>
                <h2 className="font-serif text-2xl text-white mt-1">Admin Panel Login</h2>
                <p className="text-xs text-ivory/60 mt-1">
                  Re-enter your admin email and password to open the console.
                </p>
                <p className="text-[11px] mt-1.5">
                  Claim status:{' '}
                  <span className={hasAdminClaim ? 'text-emerald-400 font-medium' : 'text-amber-300 font-medium'}>
                    {hasAdminClaim ? 'admin: true (Verified)' : 'admin: false / missing'}
                  </span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAdminModalOpen(false)}
                aria-label="Close admin verification modal"
                className="text-ivory/50 hover:text-white transition-colors"
              >
                <X size={18} />
              </button>
            </div>

            {adminAuthError && (
              <div className="rounded-xl bg-red-500/10 border border-red-500/40 px-4 py-3 text-xs text-red-300">
                {adminAuthError}
              </div>
            )}

            <form onSubmit={handleAdminStepUpVerify} className="space-y-4">
              <div className="relative">
                <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#F5D061]/70" />
                <input
                  type="email"
                  required
                  value={adminEmailInput}
                  onChange={(e) => setAdminEmailInput(e.target.value)}
                  placeholder="Admin email"
                  className="w-full rounded-xl bg-black/60 border border-[#D4AF37]/30 pl-10 pr-4 py-3 text-sm text-white focus:border-[#F5D061] focus:outline-none"
                />
              </div>

              <div className="relative">
                <Lock size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#F5D061]/70" />
                <input
                  type={showAdminPassword ? 'text' : 'password'}
                  required
                  value={adminPasswordInput}
                  onChange={(e) => setAdminPasswordInput(e.target.value)}
                  placeholder="Admin password"
                  className="w-full rounded-xl bg-black/60 border border-[#D4AF37]/30 pl-10 pr-11 py-3 text-sm text-white focus:border-[#F5D061] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowAdminPassword((prev) => !prev)}
                  aria-label={showAdminPassword ? 'Hide admin password' : 'Show admin password'}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#F5D061]/70 hover:text-[#F5D061] transition-colors"
                >
                  {showAdminPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>

              <div className="flex items-center justify-end gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setAdminModalOpen(false)}
                  className="rounded-full border border-[#D4AF37]/25 px-5 py-2.5 text-xs uppercase tracking-wider text-ivory/70 hover:text-white transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={adminVerifying}
                  className="rounded-full bg-gradient-to-r from-[#F5D061] via-[#D4AF37] to-[#B8860B] px-6 py-2.5 text-xs font-semibold uppercase tracking-wider text-black hover:brightness-110 transition-all disabled:opacity-50"
                >
                  {adminVerifying ? 'Verifying...' : 'Verify & Enter'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}