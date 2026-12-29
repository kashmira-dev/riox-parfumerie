import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, Link, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft, ArrowRight, Loader2, CheckCircle2, Banknote, Landmark, CreditCard,
  Gift, User, UserX, Check, ShieldCheck,
} from 'lucide-react';
import { doc, getDoc } from 'firebase/firestore';
import Modal from '@/components/Modal';
import { useStore } from '@/context/StoreContext';
import { createOrder, getUserProfile } from '@/services/dataService';
import { auth, authPersistenceReady, db, isFirebaseConfigured } from '@/firebase';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  type User as FirebaseUser,
} from 'firebase/auth';
import type { Order, OrderItem, UserProfile } from '@/types';
import {
  EMIRATES,
  SL_DISTRICTS,
  LEGAL_ROUTES,
  calculateDeliveryFee,
  getWhatsAppNumberForRegion,
} from '@/config/storeConfig';
import TabbyCheckoutSnippet, { TabbyLogoBadge } from '@/components/TabbyCheckoutSnippet';

type PaymentKey = 'ziina' | 'tabby' | 'cod';

const API_BASE = ((import.meta.env.VITE_PAYMENT_API_BASE as string | undefined) ?? '').replace(/\/+$/, '');
const UAE_COD_WHATSAPP = '971568503293';
const PENDING_RETURN_DRAFT_KEY = 'riox_pending_gateway_draft_v1';

interface PendingGatewayDraft {
  orderId: string;
  accountMode: 'guest' | 'auth';
  name: string;
  email: string;
  phone: string;
  area: string;
  address: string;
  createdAt: number;
}

function getAppReturnBaseUrl(): string {
  const origin = window.location.origin.replace(/\/+$/, '');
  const baseUrl = (import.meta.env.BASE_URL || '/riox-parfumerie/').trim();
  const normalizedBase =
    baseUrl === '/' ? '' : `/${baseUrl.replace(/^\/+|\/+$/g, '')}`;

  if (normalizedBase && !origin.endsWith(normalizedBase)) {
    return `${origin}${normalizedBase}`;
  }
  return origin;
}

function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

function savePendingGatewayDraft(draft: PendingGatewayDraft): void {
  const payload = JSON.stringify(draft);
  try {
    sessionStorage.setItem(PENDING_RETURN_DRAFT_KEY, payload);
  } catch {
    // ignore storage errors
  }
  try {
    localStorage.setItem(PENDING_RETURN_DRAFT_KEY, payload);
  } catch {
    // ignore storage errors
  }
}

function readPendingGatewayDraft(orderId?: string): PendingGatewayDraft | null {
  const candidates: (string | null)[] = [];
  try {
    candidates.push(sessionStorage.getItem(PENDING_RETURN_DRAFT_KEY));
  } catch {
    // ignore storage errors
  }
  try {
    candidates.push(localStorage.getItem(PENDING_RETURN_DRAFT_KEY));
  } catch {
    // ignore storage errors
  }

  for (const raw of candidates) {
    if (!raw) continue;
    try {
      const parsed = JSON.parse(raw) as PendingGatewayDraft;
      if (!parsed || typeof parsed !== 'object') continue;
      if (Date.now() - (parsed.createdAt ?? 0) > 24 * 60 * 60 * 1000) continue;
      if (orderId && parsed.orderId && parsed.orderId.toUpperCase() !== orderId.toUpperCase()) {
        continue;
      }
      return parsed;
    } catch {
      // try next
    }
  }
  return null;
}

function clearPendingGatewayDraft(): void {
  try {
    sessionStorage.removeItem(PENDING_RETURN_DRAFT_KEY);
  } catch {
    // ignore storage errors
  }
  try {
    localStorage.removeItem(PENDING_RETURN_DRAFT_KEY);
  } catch {
    // ignore storage errors
  }
}

function sanitizePhoneDigits(raw: string, fallback: string): string {
  const digits = (raw || '').replace(/\D/g, '');
  return digits.length >= 8 ? digits : fallback.replace(/\D/g, '');
}

function buildCodWhatsAppUrl(order: Order): string {
  const rawWa = order.region === 'UAE' ? UAE_COD_WHATSAPP : getWhatsAppNumberForRegion(order.region);
  const waNumber = sanitizePhoneDigits(rawWa, order.region === 'UAE' ? UAE_COD_WHATSAPP : '94700000000');
  const waText = encodeURIComponent(
    `Hello RIOX Parfumerie, I would like to confirm my Cash on Delivery order:\n\n` +
    `Order ID: ${order.id}\nName: ${order.customerName}\nPhone: ${order.phone}\n` +
    `Delivery: ${order.emirateOrDistrict}, ${order.addressLine}\n\n` +
    order.items
      .map((i) => `• ${i.name} (${i.size === 'discovery' ? 'Discovery Set' : i.size}) × ${i.qty} — ${order.currency === 'AED' ? 'AED ' : 'Rs. '}${(i.unitPrice * i.qty).toLocaleString()}`)
      .join('\n') +
    `\n\nSubtotal: ${order.currency === 'AED' ? 'AED ' : 'Rs. '}${order.subtotal.toLocaleString()}` +
    `\nDelivery: ${order.deliveryFee === 0 ? 'FREE' : order.currency === 'AED' ? 'AED ' + order.deliveryFee : 'Rs. ' + order.deliveryFee}` +
    `\nTotal: ${order.currency === 'AED' ? 'AED ' : 'Rs. '}${order.total.toLocaleString()}` +
    `\nPayment: Cash on Delivery` +
    (order.giftBox ? `\nGift box: Yes${order.engravingNote ? ` (engraving: "${order.engravingNote}")` : ''}` : ''),
  );
  return `https://api.whatsapp.com/send?phone=${waNumber}&text=${waText}`;
}

function redirectToWhatsAppMobileSafe(waUrl: string): void {
  const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
  if (isMobile) {
    window.location.assign(waUrl);
    return;
  }
  const popup = window.open(waUrl, '_blank', 'noopener,noreferrer');
  if (!popup) {
    window.location.assign(waUrl);
  }
}

export default function Checkout() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { region, cart, subtotal, format, clearCart, giftBox, engraving } = useStore();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [signedInUser, setSignedInUser] = useState<FirebaseUser | null | undefined>(() =>
    auth ? auth.currentUser : null,
  );
  const [authReady, setAuthReady] = useState<boolean>(() => !auth);
  const [accountMode, setAccountMode] = useState<'guest' | 'auth'>(() =>
    auth?.currentUser ? 'auth' : 'guest',
  );
  const [registerMode, setRegisterMode] = useState(false);
  const [email, setEmail] = useState(() => auth?.currentUser?.email ?? '');
  const [password, setPassword] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [area, setArea] = useState('');
  const [address, setAddress] = useState('');
  const [payment, setPayment] = useState<PaymentKey>(region === 'UAE' ? 'ziina' : 'cod');
  const [placing, setPlacing] = useState(false);
  const [error, setError] = useState('');
  const [modalError, setModalError] = useState('');
  const [returnNotice, setReturnNotice] = useState<{
    tone: 'error' | 'info';
    text: string;
  } | null>(null);
  const [confirmed, setConfirmed] = useState<Order | null>(null);
  const [ziinaRedirect, setZiinaRedirect] = useState<string | null>(null);
  const [retryOrderId, setRetryOrderId] = useState<string | null>(null);
  const [retryOrderSnapshot, setRetryOrderSnapshot] = useState<Order | null>(null);

  const [gatewayModal, setGatewayModal] = useState<'ziina' | 'tabby' | null>(null);
  const [pendingOrder, setPendingOrder] = useState<Order | null>(null);
  const [gatewayBusy, setGatewayBusy] = useState(false);

  const processedReturnKeyRef = useRef<string>('');
  const prefilledUidRef = useRef<string>('');

  const applyProfileToForm = useCallback((u: FirebaseUser, profile: UserProfile | null) => {
    const cleanEmail = normalizeEmail(u.email || profile?.email || '');
    if (cleanEmail) setEmail((prev) => prev.trim() || cleanEmail);

    const resolvedName = (profile?.name || u.displayName || '').trim();
    if (resolvedName) setName((prev) => prev.trim() || resolvedName);

    if (profile?.phone?.trim()) {
      setPhone((prev) => prev.trim() || profile.phone!.trim());
    }
    if (profile?.defaultEmirateOrDistrict?.trim()) {
      setArea((prev) => prev || profile.defaultEmirateOrDistrict!.trim());
    }
    if (profile?.defaultAddressLine?.trim()) {
      setAddress((prev) => prev.trim() || profile.defaultAddressLine!.trim());
    }
  }, []);

  useEffect(() => {
    if (!auth) {
      setSignedInUser(null);
      setAuthReady(true);
      return;
    }
    let cancelled = false;

    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      if (cancelled) return;
      setSignedInUser(currentUser);
      setAuthReady(true);
      if (!currentUser) {
        prefilledUidRef.current = '';
        setAccountMode('guest');
        return;
      }

      setAccountMode('auth');
      if (currentUser.email) {
        setEmail((prev) => prev.trim() || normalizeEmail(currentUser.email!));
      }
      if (currentUser.displayName) {
        setName((prev) => prev.trim() || currentUser.displayName!);
      }

      if (prefilledUidRef.current === currentUser.uid) return;
      prefilledUidRef.current = currentUser.uid;

      try {
        const profile = await getUserProfile(currentUser.uid);
        applyProfileToForm(currentUser, profile);
      } catch {
        // Keep auth fallback fields if profile fetch fails
      }
    });

    const firebaseAuth = auth;
    void firebaseAuth.authStateReady().then(async () => {
      if (cancelled) return;
      const currentUser = firebaseAuth.currentUser;
      setSignedInUser(currentUser);
      setAuthReady(true);
      if (currentUser) {
        setAccountMode('auth');
        if (currentUser.email) {
          setEmail((prev) => prev.trim() || normalizeEmail(currentUser.email!));
        }
        if (prefilledUidRef.current !== currentUser.uid) {
          prefilledUidRef.current = currentUser.uid;
          try {
            const profile = await getUserProfile(currentUser.uid);
            if (!cancelled) applyProfileToForm(currentUser, profile);
          } catch {
            // Keep auth fallback fields if profile fetch fails
          }
        }
      } else {
        setAccountMode('guest');
      }
    });

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [applyProfileToForm]);

  const deliveryFee = useMemo(
    () =>
      calculateDeliveryFee({
        region,
        subtotal,
        districtOrEmirate: area,
      }),
    [region, subtotal, area],
  );

  const total = subtotal + deliveryFee;
  const currency = region === 'UAE' ? 'AED' : 'LKR';

  const findOrderById = useCallback(async (orderId: string): Promise<Order | null> => {
    const cleanId = orderId.trim().toUpperCase();
    if (isFirebaseConfigured && db) {
      const snap = await getDoc(doc(db, 'orders', cleanId));
      if (snap.exists()) {
        const data = snap.data() as Omit<Order, 'id'> & { orderRef?: string };
        return { ...data, id: data.orderRef ?? snap.id } as Order;
      }
    }
    const localRows = JSON.parse(localStorage.getItem('riox_orders_local') ?? '[]') as Order[];
    return localRows.find((o) => o.id.trim().toUpperCase() === cleanId) ?? null;
  }, []);

  const redirectRetryOrderToWhatsApp = useCallback(
    async (orderId: string, fallbackOrder: Order | null) => {
      const cleanId = orderId.trim().toUpperCase();
      setPlacing(true);
      setError('');
      try {
        const existing = (await findOrderById(cleanId).catch(() => null)) ?? fallbackOrder;
        const draft = readPendingGatewayDraft(cleanId);
        const resolvedOrder: Order = existing
          ? {
              ...existing,
              id: cleanId,
              customerName: existing.customerName || draft?.name || name.trim(),
              phone: existing.phone || draft?.phone || phone.trim(),
              emirateOrDistrict: existing.emirateOrDistrict || draft?.area || area,
              addressLine: existing.addressLine || draft?.address || address.trim(),
              paymentMethod: 'Cash on Delivery',
              paymentStatus: 'Unpaid',
            }
          : {
              id: cleanId,
              region,
              status: 'Pending',
              customerName: draft?.name || name.trim(),
              phone: draft?.phone || phone.trim(),
              addressLine: draft?.address || address.trim(),
              emirateOrDistrict: draft?.area || area,
              items: cart.map((i) => ({
                perfumeId: i.perfumeId,
                name: i.name,
                size: i.size,
                qty: i.qty,
                unitPrice: i.unitPrice,
                ...((i as typeof i & { sku?: string }).sku ? { sku: (i as typeof i & { sku?: string }).sku } : {}),
              })),
              subtotal,
              deliveryFee,
              total,
              currency,
              paymentMethod: 'Cash on Delivery',
              paymentStatus: 'Unpaid',
              giftBox,
              engravingNote: giftBox && engraving.trim() ? engraving.trim() : undefined,
              createdAt: Date.now(),
            };

        if (API_BASE) {
          await fetch(`${API_BASE}/api/confirm-cod-retry`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ orderId: cleanId }),
          }).catch(() => {});
        }

        clearPendingGatewayDraft();
        const waUrl = buildCodWhatsAppUrl(resolvedOrder);
        redirectToWhatsAppMobileSafe(waUrl);
      } finally {
        setPlacing(false);
      }
    },
    [address, area, cart, currency, deliveryFee, engraving, findOrderById, giftBox, name, phone, region, subtotal, total],
  );

  const handlePaymentMethodChange = (next: PaymentKey) => {
    setPayment(next);
    setError('');
    setModalError('');
    setReturnNotice(null);

    if (next === 'cod' && retryOrderId) {
      void redirectRetryOrderToWhatsApp(retryOrderId, retryOrderSnapshot);
    }
  };

  useEffect(() => {
    setError('');
    setModalError('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [step, confirmed]);

  useEffect(() => {
    if (accountMode === 'auth' && !email.trim() && auth?.currentUser?.email) {
      setEmail(auth.currentUser.email);
    }
  }, [accountMode, email]);

  const prevRegionRef = useRef(region);

  useEffect(() => {
    if (prevRegionRef.current === region) return;
    prevRegionRef.current = region;

    setArea('');
    if (region === 'SL') {
      setPayment('cod');
    } else {
      setPayment((prev) => (prev === 'cod' ? 'ziina' : prev));
    }
  }, [region]);

  useEffect(() => {
    const ziinaState = searchParams.get('ziina');
    const tabbyState = searchParams.get('tabby');
    const provider = ziinaState ? 'ziina' : tabbyState ? 'tabby' : null;
    const rawState = ziinaState ?? tabbyState;
    const returnedOrderId = searchParams.get('order')?.trim().toUpperCase();
    const returnedPaymentId = (
      searchParams.get('payment_id') ??
      searchParams.get('paymentId') ??
      ''
    ).trim();

    if (!provider || !rawState || !returnedOrderId) return;

    const returnKey = `${provider}:${rawState}:${returnedOrderId}:${returnedPaymentId}`;
    if (processedReturnKeyRef.current === returnKey) return;
    processedReturnKeyRef.current = returnKey;

    let active = true;

    const restoreDraftForOrder = async () => {
      const draft = readPendingGatewayDraft(returnedOrderId);
      if (draft) {
        setAccountMode(draft.accountMode);
        if (draft.name) setName(draft.name);
        if (draft.email) setEmail(draft.email);
        if (draft.phone) setPhone(draft.phone);
        if (draft.area) setArea(draft.area);
        if (draft.address) setAddress(draft.address);
      }
      const existingOrder = await findOrderById(returnedOrderId).catch(() => null);
      if (!active || !existingOrder) return;
      setRetryOrderSnapshot(existingOrder);
      if (existingOrder.customerName) setName(existingOrder.customerName);
      if ((existingOrder as Order & { email?: string }).email) {
        setEmail((existingOrder as Order & { email?: string }).email || '');
      }
      if (existingOrder.phone) setPhone(existingOrder.phone);
      if (existingOrder.emirateOrDistrict) setArea(existingOrder.emirateOrDistrict);
      if (existingOrder.addressLine) setAddress(existingOrder.addressLine);
    };

    const handleGatewayReturn = async () => {
      try {
        if (provider === 'tabby' && (rawState === 'cancel' || rawState === 'failure')) {
          if (!active) return;
          await restoreDraftForOrder();
          setRetryOrderId(returnedOrderId);
          setStep(2);
          setPayment('tabby');
          setConfirmed(null);
          setReturnNotice({
            tone: 'error',
            text:
              rawState === 'cancel'
                ? 'You aborted the payment. Please retry or choose another payment method.'
                : 'Sorry, Tabby is unable to approve this purchase. Please use an alternative payment method for your order.',
          });
          setError('');
          navigate('/checkout', { replace: true });

          fetch(`${API_BASE}/api/sync-tabby-status`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              orderId: returnedOrderId,
              paymentId: returnedPaymentId || undefined,
              returnState: rawState === 'failure' ? 'failure' : 'cancel',
            }),
          }).catch((syncErr) => {
            console.warn('Tabby status sync skipped/failed:', syncErr);
          });
          return;
        }

        if (provider === 'ziina' && rawState === 'cancel') {
          if (!active) return;
          await restoreDraftForOrder();
          setRetryOrderId(returnedOrderId);
          setStep(2);
          setPayment('ziina');
          setConfirmed(null);
          setReturnNotice({
            tone: 'error',
            text: 'Payment was cancelled. Your details & Order ID are kept — retry with Tabby, Ziina, or Cash on Delivery.',
          });
          setError('');
          navigate('/checkout', { replace: true });

          fetch(`${API_BASE}/api/sync-ziina-status`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              orderId: returnedOrderId,
              paymentIntentId: returnedPaymentId || undefined,
              returnState: 'cancel',
            }),
          }).catch((syncErr) => {
            console.warn('Ziina status sync skipped/failed:', syncErr);
          });
          return;
        }

        let captureFailed = false;
        let captureErrMsg = '';

        if (provider === 'tabby' && rawState === 'success') {
          const captureRes = await fetch(`${API_BASE}/api/capture-tabby-payment`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              orderId: returnedOrderId,
              paymentId: returnedPaymentId || undefined,
            }),
          });
          if (!captureRes.ok) {
            captureFailed = true;
            const errJson = (await captureRes.json().catch(() => ({}))) as { error?: string };
            captureErrMsg = errJson.error || '';
          }
        }

        const order = await findOrderById(returnedOrderId);
        if (!active) return;

        const isAlreadyPaid =
          order?.paymentStatus === 'Paid' ||
          String((order as (Order & { tabbyStatus?: string }) | null)?.tabbyStatus || '').toUpperCase() === 'CLOSED';

        if (rawState === 'success' && order && (!captureFailed || isAlreadyPaid)) {
          clearPendingGatewayDraft();
          setRetryOrderId(null);
          setRetryOrderSnapshot(null);
          setReturnNotice(null);
          setConfirmed({ ...order, paymentStatus: 'Paid' });
          setStep(3);
          setError('');
          clearCart();
        } else {
          await restoreDraftForOrder();
          setRetryOrderId(returnedOrderId);
          setStep(2);
          setError(
            captureErrMsg
              ? `Payment verification is still pending (${captureErrMsg}). Please contact support with order ${returnedOrderId}.`
              : 'Payment could not be verified yet. Please contact support with your order ID.',
          );
        }
      } catch (e) {
        console.error(`Failed to handle ${provider} return:`, e);
        if (active) {
          await restoreDraftForOrder();
          setRetryOrderId(returnedOrderId);
          setStep(2);
          setError('Could not verify your payment status. Please refresh or contact support.');
        }
      }
    };

    handleGatewayReturn();
    return () => {
      active = false;
    };
  }, [searchParams, findOrderById, clearCart, navigate]);

  type FieldKey = 'name' | 'email' | 'phone' | 'area' | 'address';
  const [touched, setTouched] = useState<Record<FieldKey, boolean>>({
    name: false, email: false, phone: false, area: false, address: false,
  });

  const validateField = (key: FieldKey): string => {
    switch (key) {
      case 'name': {
        const v = name.trim();
        if (!v) return 'Full name is required.';
        if (!/^[A-Za-zÀ-ÿ' .-]+$/.test(v) || (v.match(/[A-Za-z]/g) ?? []).length < 3)
          return 'Enter your full name (at least 3 letters, no numbers).';
        return '';
      }
      case 'email': {
        const v = normalizeEmail(email);
        if (!v || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v))
          return 'Valid email address is required for order updates and checkout.';
        return '';
      }
      case 'phone': {
        const v = phone.trim();
        if (!v) return 'Mobile number is required.';
        const ok =
          region === 'SL'
            ? /^07\d{8}$/.test(v) || /^\+947\d{8}$/.test(v)
            : /^05\d{8}$/.test(v) || /^\+9715\d{8}$/.test(v);
        if (!ok)
          return region === 'SL'
            ? 'Enter a valid Sri Lankan mobile: 07XXXXXXXX or +947XXXXXXXX.'
            : 'Enter a valid UAE mobile: 05XXXXXXXX or +9715XXXXXXXX.';
        return '';
      }
      case 'area':
        return area ? '' : region === 'UAE' ? 'Please select your Emirate.' : 'Please select your District.';
      case 'address': {
        const v = address.trim();
        if (!v) return 'Delivery address is required.';
        if (v.length < 10) return 'Address is too short — include street, house or building details.';
        return '';
      }
    }
  };

  const fieldErrors: Record<FieldKey, string> = {
    name: validateField('name'),
    email: validateField('email'),
    phone: validateField('phone'),
    area: validateField('area'),
    address: validateField('address'),
  };
  const showError = (k: FieldKey) => touched[k] && !!fieldErrors[k];
  const deliveryValid = Object.values(fieldErrors).every((e) => !e);

  const accountSignIn = async () => {
    if (!auth) { setAuthError('Connect Firebase keys in src/firebase.ts to enable accounts.'); return; }
    setAuthBusy(true);
    setAuthError('');
    const cleanAuthEmail = normalizeEmail(email);
    try {
      await authPersistenceReady;
      if (registerMode) {
        const cred = await createUserWithEmailAndPassword(auth, cleanAuthEmail, password);
        if (cred.user?.email) setEmail(cred.user.email);
        const profile = await getUserProfile(cred.user.uid).catch(() => null);
        applyProfileToForm(cred.user, profile);
      } else {
        const cred = await signInWithEmailAndPassword(auth, cleanAuthEmail, password);
        if (cred.user?.email) setEmail(cred.user.email);
        const profile = await getUserProfile(cred.user.uid).catch(() => null);
        applyProfileToForm(cred.user, profile);
      }
    } catch (err) {
      const code = (err as { code?: string }).code ?? '';
      setAuthError(
        code.includes('email-already-in-use') ? 'Account exists — switch to sign in.'
        : code.includes('invalid-credential') ? 'Invalid email or password.'
        : code.includes('weak-password') ? 'Password must be at least 6 characters.'
        : 'Something went wrong. Please try again.',
      );
    } finally {
      setAuthBusy(false);
    }
  };

  const startZiina = async (order: Order): Promise<string | null> => {
    try {
      const cleanId = order.id.trim().toUpperCase();
      const appBaseUrl = getAppReturnBaseUrl();
      const endpoint = `${API_BASE}/api/create-ziina-payment`;
      const resolvedEmail = normalizeEmail(email || auth?.currentUser?.email || '');
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId: cleanId,
          customerEmail: resolvedEmail || undefined,
          amountAed: order.total,
          amount: Math.round(order.total * 100),
          currency_code: 'AED',
          customerName: order.customerName,
          success_url: `${appBaseUrl}/checkout?ziina=success&order=${encodeURIComponent(cleanId)}`,
          cancel_url: `${appBaseUrl}/checkout?ziina=cancel&order=${encodeURIComponent(cleanId)}`,
        }),
      });
      if (!res.ok) throw new Error(`Ziina request failed (${res.status})`);
      const data = (await res.json()) as { redirect_url?: string; id?: string };
      return data.redirect_url ?? (data.id ? `https://pay.ziina.com/${data.id}` : null);
    } catch {
      return null;
    }
  };

  const startTabby = async (order: Order): Promise<string | null> => {
    try {
      const cleanId = order.id.trim().toUpperCase();
      const appBaseUrl = getAppReturnBaseUrl();
      const endpoint = `${API_BASE}/api/create-tabby-payment`;
      const resolvedEmail = normalizeEmail(email || auth?.currentUser?.email || '');
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId: cleanId,
          customerEmail: resolvedEmail || undefined,
          items: order.items.map((item) => {
            const sku = (item as OrderItem & { sku?: string }).sku;
            return {
              perfumeId: item.perfumeId,
              sku: sku || item.perfumeId,
              name: item.name,
              size: item.size,
              qty: item.qty,
              unitPrice: item.unitPrice,
            };
          }),
          success_url: `${appBaseUrl}/checkout?tabby=success&order=${encodeURIComponent(cleanId)}`,
          cancel_url: `${appBaseUrl}/checkout?tabby=cancel&order=${encodeURIComponent(cleanId)}`,
          failure_url: `${appBaseUrl}/checkout?tabby=failure&order=${encodeURIComponent(cleanId)}`,
        }),
      });
      if (!res.ok) {
        return null;
      }
      const data = (await res.json()) as { checkout_url?: string };
      return data.checkout_url ?? null;
    } catch (err) {
      console.error('Failed to start Tabby payment:', err);
      return null;
    }
  };

  const finalizeOrder = async (order: Order, clearBagAfter = true): Promise<boolean> => {
    setError('');
    setModalError('');
    const resolvedEmail = normalizeEmail(email || auth?.currentUser?.email || '') || undefined;
    try {
      await createOrder(order, resolvedEmail);
      if (clearBagAfter) {
        clearPendingGatewayDraft();
        setRetryOrderId(null);
        setRetryOrderSnapshot(null);
        setConfirmed(order);
        clearCart();
        setStep(3);
      }
      return true;
    } catch (e) {
      console.error(e);
      const msg = 'Could not save your order to the database. Please check connection and try again.';
      setError(msg);
      setModalError(msg);
      return false;
    }
  };

  const handleConfirmWebsiteGatewayPayment = async () => {
    if (!pendingOrder || !gatewayModal || gatewayBusy) return;
    setGatewayBusy(true);
    setError('');
    setModalError('');
    try {
      const isExistingRetryOrder =
        Boolean(retryOrderId) &&
        pendingOrder.id.trim().toUpperCase() === retryOrderId?.trim().toUpperCase();

      savePendingGatewayDraft({
        orderId: pendingOrder.id.trim().toUpperCase(),
        accountMode,
        name: pendingOrder.customerName,
        email: normalizeEmail(email || auth?.currentUser?.email || ''),
        phone: pendingOrder.phone,
        area: pendingOrder.emirateOrDistrict,
        address: pendingOrder.addressLine,
        createdAt: Date.now(),
      });

      if (gatewayModal === 'ziina') {
        if (!isExistingRetryOrder) {
          const saved = await finalizeOrder(pendingOrder, false);
          if (!saved) return;
        }

        const url = await startZiina(pendingOrder);
        if (!url) {
          const msg = 'Unable to start Ziina payment right now. Please try another payment method.';
          setError(msg);
          setModalError(msg);
          return;
        }

        setZiinaRedirect(url);
        setGatewayModal(null);
        setPendingOrder(null);
        window.location.assign(url);
        return;
      }

      if (!isExistingRetryOrder) {
        const saved = await finalizeOrder(pendingOrder, false);
        if (!saved) return;
      }

      const tabbyUrl = await startTabby(pendingOrder);
      if (!tabbyUrl) {
        const msg = 'Sorry, Tabby is unable to approve this purchase. Please use an alternative payment method for your order.';
        setError(msg);
        setModalError(msg);
        setGatewayModal(null);
        setPendingOrder(null);
        return;
      }

      setGatewayModal(null);
      setPendingOrder(null);
      window.location.assign(tabbyUrl);
    } finally {
      setGatewayBusy(false);
    }
  };

  const placeOrder = async () => {
    setTouched({ name: true, email: true, phone: true, area: true, address: true });
    setError('');
    setModalError('');
    if (cart.length === 0 || subtotal <= 0) {
      setError('Your bag is empty. Please add at least one item before placing an order.');
      return;
    }
    if (!deliveryValid) {
      setStep(1);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      setError('Please correct the highlighted fields before placing your order.');
      return;
    }
    setPlacing(true);
    const suffix = `${Date.now().toString(36).toUpperCase().slice(-4)}${Math.floor(10 + Math.random() * 90)}`;
    const id = retryOrderId ?? `RIOX-${suffix}`;
    const items: OrderItem[] = cart.map((i) => ({
      perfumeId: i.perfumeId,
      name: i.name,
      size: i.size,
      qty: i.qty,
      unitPrice: i.unitPrice,
      ...((i as typeof i & { sku?: string }).sku ? { sku: (i as typeof i & { sku?: string }).sku } : {}),
    }));
    const activePayment: PaymentKey = region === 'SL' ? 'cod' : payment;
    const activeUid = auth?.currentUser?.uid ?? signedInUser?.uid;
    const order: Order = {
      id,
      ...(activeUid ? { userId: activeUid } : {}),
      region,
      status: 'Pending',
      customerName: name.trim(),
      phone: phone.trim(),
      addressLine: address.trim(),
      emirateOrDistrict: area,
      items,
      subtotal,
      deliveryFee,
      total,
      currency,
      paymentMethod:
        activePayment === 'ziina' ? 'Ziina (Card / Apple Pay)'
        : activePayment === 'tabby' ? 'Pay later with Tabby'
        : 'Cash on Delivery',
      paymentStatus:
        activePayment === 'ziina' || activePayment === 'tabby'
          ? 'PaymentLinkPending'
          : 'Unpaid',
      giftBox,
      engravingNote: giftBox && engraving.trim() ? engraving.trim() : undefined,
      createdAt: Date.now(),
    };

    try {
      if (activePayment === 'ziina' || activePayment === 'tabby') {
        savePendingGatewayDraft({
          orderId: id.trim().toUpperCase(),
          accountMode,
          name: order.customerName,
          email: normalizeEmail(email || auth?.currentUser?.email || ''),
          phone: order.phone,
          area: order.emirateOrDistrict,
          address: order.addressLine,
          createdAt: Date.now(),
        });
        setPendingOrder(order);
        setGatewayModal(activePayment);
        return;
      }

      if (retryOrderId) {
        await redirectRetryOrderToWhatsApp(retryOrderId, order);
        return;
      }

      await finalizeOrder(order, true);
    } finally {
      setPlacing(false);
    }
  };

  const stepCls = (n: number) =>
    `flex items-center gap-2 ${step >= n ? 'text-gold' : 'text-ivory/35'}`;
  const stepDot = (n: number) =>
    `flex h-7 w-7 items-center justify-center rounded-full border text-xs font-semibold ${
      step >= n ? 'border-gold bg-gold/15 text-gold' : 'border-ivory/20 text-ivory/35'
    }`;

  if (confirmed) {
    const isCod = confirmed.paymentMethod === 'Cash on Delivery';
    const waUrl = buildCodWhatsAppUrl(confirmed);

    return (
      <div className="min-h-screen bg-obsidian pt-24 sm:pt-28 pb-20 px-3 sm:px-4">
        <div className="max-w-xl mx-auto text-center space-y-6 animate-fade-in-up">
          <CheckCircle2 size={64} className="mx-auto text-gold" strokeWidth={1.2} />
          <h1 className="font-serif text-3xl sm:text-5xl text-ivory">Order Confirmed</h1>
          <p className="text-ivory/60 text-sm sm:text-base">
            Your reference is <span className="font-serif text-2xl text-gold">{confirmed.id}</span>.
            Keep it to track your order from the header.
          </p>

          {error && (
            <p className="rounded-xl border border-amber-400/35 bg-amber-500/10 p-3 text-xs text-amber-200">
              {error}
            </p>
          )}

          <div className="rounded-2xl bg-velvet border border-[#D4AF37]/20 p-4 sm:p-6 text-left space-y-2 text-sm">
            {confirmed.items.map((i, idx) => (
              <div key={idx} className="flex justify-between gap-2 text-ivory/80">
                <span className="min-w-0 truncate">{i.name} ({i.size === 'discovery' ? 'Discovery Set' : i.size}) × {i.qty}</span>
                <span className="shrink-0 tabular-nums">{format(i.unitPrice * i.qty, i.unitPrice * i.qty)}</span>
              </div>
            ))}
            <div className="flex justify-between gap-2 text-ivory/60 pt-2 border-t border-[#D4AF37]/10">
              <span>Payment Method</span>
              <span className="text-champagne text-right">{confirmed.paymentMethod}</span>
            </div>
            <div className="flex justify-between gap-2 text-ivory/60">
              <span>Payment Status</span>
              <span className="text-champagne">{confirmed.paymentStatus ?? 'Unpaid'}</span>
            </div>
            <div className="flex justify-between gap-2 text-ivory/60">
              <span>Delivery</span>
              <span className="tabular-nums">{confirmed.deliveryFee === 0 ? 'Complimentary' : format(confirmed.deliveryFee, confirmed.deliveryFee)}</span>
            </div>
            <div className="flex justify-between gap-2 text-gold font-semibold pt-1 border-t border-[#D4AF37]/10">
              <span>Total</span><span className="tabular-nums">{format(confirmed.total, confirmed.total)}</span>
            </div>
          </div>

          {ziinaRedirect && (
            <a
              href={ziinaRedirect}
              className="block rounded-xl border border-gold/40 bg-gold/10 p-4 text-sm text-champagne hover:bg-gold/15 transition-colors"
            >
              Continue to Ziina Secure Checkout — Apple Pay / Visa / Mastercard →
            </a>
          )}

          {isCod && (
            <a
              href={waUrl}
              onClick={(e) => {
                e.preventDefault();
                redirectToWhatsAppMobileSafe(waUrl);
              }}
              className="inline-flex items-center justify-center gap-2 min-h-[48px] w-full rounded-full bg-gradient-to-r from-gold to-champagne py-4 px-4 text-sm font-semibold text-obsidian transition-all hover:shadow-[0_0_35px_rgba(212,175,55,0.4)]"
            >
              {confirmed.region === 'UAE'
                ? 'Confirm COD Order via Dubai WhatsApp'
                : 'Confirm COD Order via Sri Lanka WhatsApp'}
            </a>
          )}

          <div className="flex flex-wrap items-center justify-center gap-6 pt-2">
            <Link to="/" className="text-xs uppercase tracking-wider text-ivory/50 hover:text-gold transition-colors">
              Return to the Boutique
            </Link>
            {isFirebaseConfigured && (
              <Link to="/account" className="text-xs uppercase tracking-wider text-gold hover:text-champagne transition-colors">
                View My Orders
              </Link>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (cart.length === 0 && !returnNotice) {
    return (
      <div className="min-h-screen bg-obsidian pt-24 sm:pt-28 pb-20 px-4 text-center space-y-4">
        <h1 className="font-serif text-3xl text-ivory">Your bag is empty</h1>
        <button
          onClick={() => navigate('/')}
          className="text-xs uppercase tracking-wider text-gold hover:text-champagne"
        >
          ← Return to the Collection
        </button>
      </div>
    );
  }

  const inputCls =
    'w-full rounded-lg border border-[#D4AF37]/25 bg-obsidian/60 px-3.5 sm:px-4 py-2.5 text-sm text-white placeholder:text-ivory/30 focus:border-[#F5D061] focus:ring-2 focus:ring-[#F5D061]/30 transition-all focus:outline-none';
  const labelCls = 'block text-xs uppercase tracking-wider text-white/80 mb-1.5';
  const fieldCls = (invalid: boolean) =>
    invalid
      ? 'w-full rounded-lg border border-red-500/70 bg-obsidian/60 px-3.5 sm:px-4 py-2.5 text-sm text-white placeholder:text-ivory/30 focus:border-red-500 focus:ring-2 focus:ring-red-500/25 transition-all focus:outline-none'
      : inputCls;

  const payCards: { key: PaymentKey; icon: typeof CreditCard; title: string; desc: string; badge?: string }[] =
    region === 'UAE'
      ? [
          { key: 'ziina', icon: CreditCard, title: 'Ziina', desc: 'Apple Pay / Visa / Mastercard — website checkout' },
          {
            key: 'tabby',
            icon: Landmark,
            title: 'Pay later with Tabby',
            desc: 'Split into 4 interest-free payments',
            badge: 'tabby',
          },
          { key: 'cod', icon: Banknote, title: 'Cash on Delivery', desc: 'Confirm via WhatsApp & pay courier upon arrival' },
        ]
      : [
          { key: 'cod', icon: Banknote, title: 'Cash on Delivery', desc: 'Pay cash upon delivery across Sri Lanka' },
        ];

  const isSignedIn = Boolean(signedInUser || auth?.currentUser);

  return (
    <div className="min-h-screen bg-obsidian pt-24 sm:pt-28 pb-20 px-3 sm:px-4">
      <div className="max-w-5xl mx-auto">
        <button
          onClick={() => navigate('/')}
          className="flex items-center gap-1.5 min-h-[36px] text-xs uppercase tracking-wider text-ivory/50 hover:text-gold transition-colors mb-6 sm:mb-8"
        >
          <ArrowLeft size={14} /> Continue Shopping
        </button>

        <div className="flex items-center gap-6 mb-8 sm:mb-10">
          {([1, 2] as const).map((n) => (
            <button key={n} onClick={() => n < step && setStep(n as 1 | 2)} className={stepCls(n)}>
              <span className={stepDot(n)}>{step > n ? <Check size={13} /> : n}</span>
              <span className="text-xs uppercase tracking-wider">
                {n === 1 ? 'Delivery' : 'Payment'}
              </span>
            </button>
          ))}
        </div>

        <h1 className="font-serif text-3xl sm:text-5xl text-ivory mb-2">
          {step === 1 ? 'Delivery Details' : 'Payment'}
        </h1>
        <p className="text-sm text-ivory/50 mb-8 sm:mb-10">
          {region === 'UAE'
            ? 'Delivering across all 7 Emirates from our Dubai atelier.'
            : 'Delivering island-wide to all 25 districts from our Colombo atelier.'}
        </p>

        {returnNotice && (
          <div
            className={`mb-6 rounded-xl border px-4 py-3 text-sm ${
              returnNotice.tone === 'error'
                ? 'border-red-500/45 bg-red-500/10 text-red-200'
                : 'border-gold/35 bg-gold/10 text-champagne'
            }`}
          >
            {returnNotice.text}
            {retryOrderId && (
              <span className="ml-2 font-semibold text-gold">Order ID: {retryOrderId}</span>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-[1.2fr_1fr] gap-6 sm:gap-10">
          <div className="min-w-0 space-y-6 sm:space-y-8">
            {step === 1 && (
              <>
                {!authReady && !auth?.currentUser ? null : !isSignedIn ? (
                  <section className="rounded-2xl bg-velvet border border-[#D4AF37]/15 p-4 sm:p-6 space-y-4">
                    <div className="flex flex-col sm:flex-row gap-3">
                      <button
                        onClick={() => setAccountMode('guest')}
                        className={`flex-1 min-h-[54px] flex items-center gap-2.5 rounded-xl border px-4 py-3 text-left transition-all ${
                          accountMode === 'guest' ? 'border-gold bg-gold/10' : 'border-[#D4AF37]/15 hover:border-[#D4AF37]/40'
                        }`}
                      >
                        <UserX size={18} className={`shrink-0 ${accountMode === 'guest' ? 'text-gold' : 'text-ivory/40'}`} />
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-ivory">Guest Checkout</p>
                          <p className="text-xs text-ivory/50">Fastest — no account needed</p>
                        </div>
                      </button>
                      <button
                        onClick={() => setAccountMode('auth')}
                        className={`flex-1 min-h-[54px] flex items-center gap-2.5 rounded-xl border px-4 py-3 text-left transition-all ${
                          accountMode === 'auth' ? 'border-gold bg-gold/10' : 'border-[#D4AF37]/15 hover:border-[#D4AF37]/40'
                        }`}
                      >
                        <User size={18} className={`shrink-0 ${accountMode === 'auth' ? 'text-gold' : 'text-ivory/40'}`} />
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-ivory">Sign In / Register</p>
                          <p className="text-xs text-ivory/50">Save orders to your account</p>
                        </div>
                      </button>
                    </div>

                    {accountMode === 'auth' && (
                      <div className="space-y-3 pt-1">
                        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email address" className={inputCls} />
                        <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-2">
                          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password (min 6 characters)" className={inputCls} />
                          <button
                            type="button"
                            onClick={accountSignIn}
                            disabled={authBusy || !email.trim() || password.length < 6}
                            className="min-h-[44px] rounded-lg border border-gold/40 px-4 text-xs font-medium text-champagne hover:bg-gold/10 transition-colors disabled:opacity-40 flex items-center justify-center"
                          >
                            {authBusy ? <Loader2 size={14} className="animate-spin" /> : 'Continue'}
                          </button>
                        </div>
                        {authError && <p className="text-xs text-red-400">{authError}</p>}
                        <button
                          type="button"
                          onClick={() => { setRegisterMode(!registerMode); setAuthError(''); }}
                          className="text-xs text-gold hover:text-champagne transition-colors"
                        >
                          {registerMode ? 'Already have an account? Sign in' : 'New client? Create an account'}
                        </button>
                      </div>
                    )}
                  </section>
                ) : null}

                <section className="relative overflow-hidden rounded-2xl bg-velvet border border-[#F5D061]/25 p-4 sm:p-6 space-y-4 spotlight-gold">
                  <h2 className="font-serif text-xl text-white">Where should we deliver?</h2>
                  <div>
                    <label className={labelCls}>Full Name</label>
                    <input
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      onBlur={() => setTouched((t) => ({ ...t, name: true }))}
                      placeholder="Your full name"
                      className={fieldCls(showError('name'))}
                    />
                    {showError('name') && <p className="mt-1.5 text-xs text-red-400">{fieldErrors.name}</p>}
                  </div>
                  <div>
                    <label className={labelCls}>Email Address</label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      onBlur={() => setTouched((t) => ({ ...t, email: true }))}
                      placeholder="you@example.com"
                      className={fieldCls(showError('email'))}
                    />
                    {showError('email') && <p className="mt-1.5 text-xs text-red-400">{fieldErrors.email}</p>}
                  </div>
                  <div>
                    <label className={labelCls}>{region === 'UAE' ? 'UAE Mobile (+971)' : 'Sri Lankan Mobile (+94)'}</label>
                    <input
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      onBlur={() => setTouched((t) => ({ ...t, phone: true }))}
                      placeholder={region === 'UAE' ? '05X XXX XXXX or +9715X…' : '07X XXX XXXX or +947X…'}
                      className={fieldCls(showError('phone'))}
                    />
                    {showError('phone') && <p className="mt-1.5 text-xs text-red-400">{fieldErrors.phone}</p>}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className={labelCls}>{region === 'UAE' ? 'Emirate' : 'District'}</label>
                      <select
                        value={area}
                        onChange={(e) => setArea(e.target.value)}
                        onBlur={() => setTouched((t) => ({ ...t, area: true }))}
                        className={fieldCls(showError('area'))}
                      >
                        <option value="">Select…</option>
                        {(region === 'UAE' ? EMIRATES : SL_DISTRICTS).map((a) => (
                          <option key={a} value={a}>{a}</option>
                        ))}
                      </select>
                      {showError('area') && <p className="mt-1.5 text-xs text-red-400">{fieldErrors.area}</p>}
                    </div>
                    <div>
                      <label className={labelCls}>
                        {region === 'UAE' ? 'Street / Building / Villa' : 'Delivery Address'}
                      </label>
                      <input
                        value={address}
                        onChange={(e) => setAddress(e.target.value)}
                        onBlur={() => setTouched((t) => ({ ...t, address: true }))}
                        placeholder="Street, building, flat…"
                        className={fieldCls(showError('address'))}
                      />
                      {showError('address') && <p className="mt-1.5 text-xs text-red-400">{fieldErrors.address}</p>}
                    </div>
                  </div>
                </section>
              </>
            )}

            {step === 2 && (
              <section className="rounded-2xl bg-velvet border border-[#D4AF37]/15 p-4 sm:p-6 space-y-3 overflow-hidden">
                <h2 className="font-serif text-xl text-champagne mb-1">Payment Method</h2>
                {payCards.map(({ key, icon: Icon, title, desc }) => (
                  <div key={key} className="min-w-0">
                    <button
                      type="button"
                      onClick={() => handlePaymentMethodChange(key)}
                      className={`w-full min-h-[76px] sm:min-h-[84px] flex items-center gap-3 sm:gap-4 rounded-xl border px-3.5 sm:px-4 py-3.5 sm:py-4 text-left transition-all ${
                        payment === key ? 'border-gold bg-gold/10' : 'border-[#D4AF37]/15 hover:border-[#D4AF37]/40'
                      }`}
                    >
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center">
                        {key === 'tabby' ? (
                          <TabbyLogoBadge />
                        ) : (
                          <Icon size={20} className={payment === key ? 'text-gold' : 'text-ivory/40'} />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-ivory leading-snug">{title}</p>
                        {desc && <p className="text-xs text-ivory/50 leading-snug mt-0.5">{desc}</p>}
                      </div>
                      <span
                        className={`h-4 w-4 shrink-0 rounded-full border-2 ${
                          payment === key ? 'border-gold bg-gold' : 'border-ivory/25'
                        }`}
                      />
                    </button>
                    {key === 'tabby' && payment === 'tabby' && (
                      <TabbyCheckoutSnippet amountAed={total} className="mt-2 w-full overflow-hidden rounded-xl" />
                    )}
                  </div>
                ))}
                {error && <p className="text-xs text-red-400">{error}</p>}
              </section>
            )}
          </div>

          <aside className="lg:sticky lg:top-24 h-fit rounded-2xl bg-[#141418] border border-[#F5D061]/25 p-4 sm:p-6 space-y-4 min-w-0">
            <h2 className="font-serif text-xl text-white">Order Summary</h2>
            {cart.map((i) => (
              <div key={`${i.perfumeId}-${i.size}`} className="flex gap-3 items-center min-w-0">
                <img src={i.image} alt="" className="h-14 w-11 shrink-0 rounded-md object-cover" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-ivory truncate">{i.name}</p>
                  <p className="text-[10px] uppercase tracking-wider text-ivory/40">
                    {i.size === 'discovery' ? 'Discovery Set' : i.size} × {i.qty}
                  </p>
                </div>
                <span className="shrink-0 text-sm text-white font-medium tabular-nums">{format(i.unitPrice * i.qty, i.unitPrice * i.qty)}</span>
              </div>
            ))}
            <div className="border-t border-[#D4AF37]/10 pt-3 space-y-1.5 text-sm">
              <div className="flex justify-between gap-2 text-ivory/60">
                <span>Subtotal</span><span className="tabular-nums">{format(subtotal, subtotal)}</span>
              </div>
              <div className="flex justify-between gap-2 text-ivory/60">
                <span>Delivery</span>
                <span className="tabular-nums">{deliveryFee === 0 ? <span className="text-gold">Complimentary</span> : format(deliveryFee, deliveryFee)}</span>
              </div>
              <div className="flex justify-between gap-2 pt-2 border-t border-[#D4AF37]/10 text-base font-semibold">
                <span className="text-white">Total ({currency})</span><span className="text-gold-foil tabular-nums">{format(total, total)}</span>
              </div>
            </div>

            {giftBox && (
              <p className="flex items-center gap-2 text-xs text-ivory/60 break-words">
                <Gift size={13} className="text-gold shrink-0" /> Luxury gift box included
                {engraving ? ` — "${engraving}"` : ''}
              </p>
            )}

            {step === 1 && error && <p className="text-xs text-red-400">{error}</p>}

            {step === 1 ? (
              <button
                type="button"
                onClick={() => {
                  setTouched({ name: true, email: true, phone: true, area: true, address: true });
                  if (deliveryValid) {
                    setError('');
                    setStep(2);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  } else {
                    setError('Please correct the highlighted fields to continue.');
                  }
                }}
                className="btn-gold-sweep min-h-[48px] w-full flex items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#F5D061] via-gold to-[#B8860B] py-3.5 px-4 text-sm font-semibold text-obsidian transition-all hover:shadow-[0_0_30px_rgba(212,175,55,0.45)]"
              >
                Continue to Payment <ArrowRight size={15} />
              </button>
            ) : (
              <button
                type="button"
                onClick={placeOrder}
                disabled={placing}
                className="btn-gold-sweep min-h-[48px] w-full flex items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#F5D061] via-gold to-[#B8860B] py-3.5 px-4 text-sm font-semibold text-obsidian transition-all hover:shadow-[0_0_30px_rgba(212,175,55,0.45)] disabled:opacity-40 disabled:cursor-not-allowed disabled:shadow-none"
              >
                {placing && <Loader2 size={16} className="animate-spin" />}
                {retryOrderId && payment === 'cod'
                  ? `Confirm COD via WhatsApp (${retryOrderId})`
                  : `Place Order — ${format(total, total)}`}
              </button>
            )}
            <p className="text-center text-[10px] text-ivory/40">
              By placing this order you agree to our{' '}
              <Link to={LEGAL_ROUTES.termsAndConditions} className="underline hover:text-gold">
                Terms
              </Link>{' '}
              &amp;{' '}
              <Link to={LEGAL_ROUTES.refundAndReturnPolicy} className="underline hover:text-gold">
                Refund Policy
              </Link>
              .
            </p>
          </aside>
        </div>
      </div>

      <Modal
        open={gatewayModal !== null}
        onClose={() => {
          if (!gatewayBusy) {
            setGatewayModal(null);
            setModalError('');
          }
        }}
        title={gatewayModal === 'ziina' ? 'Ziina Website Checkout' : 'Pay later with Tabby'}
      >
        {pendingOrder && gatewayModal && (
          <div className="space-y-4 text-sm">
            <div className="rounded-xl border border-[#D4AF37]/25 bg-obsidian/60 p-4 space-y-1.5">
              <div className="flex justify-between gap-2 text-ivory/70">
                <span>Order Reference</span>
                <span className="text-champagne font-semibold">{pendingOrder.id}</span>
              </div>
              <div className="flex justify-between gap-2 text-ivory/70">
                <span>Amount Due</span>
                <span className="text-gold font-semibold tabular-nums">{format(pendingOrder.total, pendingOrder.total)}</span>
              </div>
              {gatewayModal === 'tabby' && (
                <TabbyCheckoutSnippet amountAed={pendingOrder.total} className="pt-2" />
              )}
            </div>

            {modalError && <p className="text-xs text-red-400">{modalError}</p>}

            <div className="flex items-center gap-2 text-xs text-ivory/60">
              <ShieldCheck size={15} className="text-gold shrink-0" />
              <span>Processed directly on the RIOX website — no WhatsApp redirect.</span>
            </div>

            <button
              type="button"
              onClick={handleConfirmWebsiteGatewayPayment}
              disabled={gatewayBusy}
              className="min-h-[48px] w-full flex items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#F5D061] via-gold to-[#B8860B] py-3 px-4 text-sm font-semibold text-obsidian hover:brightness-110 transition-all disabled:opacity-50"
            >
              {gatewayBusy && <Loader2 size={15} className="animate-spin" />}
              {gatewayModal === 'ziina'
                ? `Complete Ziina Payment — ${format(pendingOrder.total, pendingOrder.total)}`
                : `Pay later with Tabby — ${format(pendingOrder.total, pendingOrder.total)}`}
            </button>
          </div>
        )}
      </Modal>
    </div>
  );
}