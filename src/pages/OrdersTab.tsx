import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Trash2,
  Loader2,
  Package,
  BellRing,
  Volume2,
  VolumeX,
  MessageCircle,
  X,
  Truck,
  FileText,
} from 'lucide-react';
import {
  collection,
  onSnapshot,
  query,
  orderBy,
} from 'firebase/firestore';
import { db } from '@/firebase';
import { getOrders, updateOrderStatus, deleteOrder } from '@/services/dataService';
import { formatAED, formatLKR, useStore } from '@/context/StoreContext';
import StatusTimeline from '@/components/StatusTimeline';
import type { Order } from '@/types';
import type { OrderStatus } from '@/config/storeConfig';
import {
  API_BASE_URL,
  ORDER_STATUSES,
  getWhatsAppNumberForRegion,
} from '@/config/storeConfig';

type PaymentState = 'Unpaid' | 'PaymentLinkPending' | 'Paid';
type OrderRecord = Order & {
  isDeleted?: boolean;
  courierName?: string;
  courierLabelUrl?: string;
  courierStatus?: string;
  shipoxOrderId?: string;
};

const WORKER_API_BASE = (
  API_BASE_URL || 'https://riox-parfumerie-api.kanjibloom-official.workers.dev'
).replace(/\/+$/, '');

function extractSeconds(value: unknown): number | null {
  if (typeof value === 'object' && value !== null && 'seconds' in value) {
    const sec = (value as { seconds?: unknown }).seconds;
    if (typeof sec === 'number') return sec;
  }
  return null;
}

function formatOrderDate(createdAt: Order['createdAt']): string {
  if (!createdAt) return 'Just now';
  if (typeof createdAt === 'number') return new Date(createdAt).toLocaleString();
  const sec = extractSeconds(createdAt);
  if (sec !== null) return new Date(sec * 1000).toLocaleString();
  return 'Recent';
}

function getOrderTimestamp(createdAt: Order['createdAt']): number {
  if (typeof createdAt === 'number') return createdAt;
  const sec = extractSeconds(createdAt);
  if (sec !== null) return sec * 1000;
  return 0;
}

function playNotificationChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const notes = [659.25, 880];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.14);
      gain.gain.setValueAtTime(0.001, now + i * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.12, now + i * 0.14 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.14 + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.14);
      osc.stop(now + i * 0.14 + 0.48);
    });
  } catch {
    // Ignore autoplay restrictions
  }
}

function isCodOrder(method?: string): boolean {
  const m = (method ?? '').toLowerCase();
  return m.includes('cod') || m.includes('cash');
}

function isPaidStatus(status?: string): boolean {
  return (status ?? '').toLowerCase().startsWith('paid');
}

function getPaymentBadge(method?: string, status?: string) {
  const m = (method ?? '').toLowerCase();
  const s = status ?? (m.includes('cash') ? 'Unpaid' : 'PaymentLinkPending');

  let methodLabel = method || 'Cash on Delivery';
  let methodCls = 'border-[#D4AF37]/30 bg-[#D4AF37]/10 text-champagne';

  if (m.includes('ziina')) {
    methodLabel = 'Ziina';
    methodCls = 'border-sky-400/35 bg-sky-500/15 text-sky-200';
  } else if (m.includes('tabby')) {
    methodLabel = 'Tabby (4x)';
    methodCls = 'border-emerald-400/35 bg-emerald-500/15 text-emerald-200';
  } else if (m.includes('cash')) {
    methodLabel = 'COD';
    methodCls = 'border-amber-400/35 bg-amber-500/15 text-amber-200';
  }

  const paid = isPaidStatus(s);
  const statusCls = paid
    ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-300'
    : 'border-amber-400/35 bg-amber-500/10 text-amber-200';

  return { methodLabel, methodCls, statusLabel: s, statusCls };
}

export function OrdersTab({ region }: { region: 'UAE' | 'SL' }) {
  const { setRegion } = useStore();
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<OrderStatus | 'All'>('All');
  const [trackingDraft, setTrackingDraft] = useState<Record<string, string>>({});
  const [weightDraft, setWeightDraft] = useState<Record<string, string>>({});
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [incomingAlert, setIncomingAlert] = useState<OrderRecord | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [dispatchingId, setDispatchingId] = useState<string | null>(null);

  const initializedRef = useRef(false);
  const seenIdsRef = useRef<Set<string>>(new Set());
  const soundEnabledRef = useRef(soundEnabled);
  soundEnabledRef.current = soundEnabled;

  useEffect(() => {
    setRegion(region);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [region]);

  useEffect(() => {
    if (!db) {
      let active = true;
      setLoading(true);
      getOrders()
        .then((list) => {
          if (active) setOrders(list as OrderRecord[]);
        })
        .finally(() => {
          if (active) setLoading(false);
        });
      return () => {
        active = false;
      };
    }

    setLoading(true);
    const q = query(collection(db, 'orders'), orderBy('createdAt', 'desc'));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list: OrderRecord[] = snapshot.docs
          .map((d) => ({
            id: d.id,
            ...(d.data() as Omit<OrderRecord, 'id'>),
          }))
          .filter((o) => o.isDeleted !== true);

        list.sort((a, b) => getOrderTimestamp(b.createdAt) - getOrderTimestamp(a.createdAt));

        if (!initializedRef.current) {
          seenIdsRef.current = new Set(list.map((o) => o.id));
          initializedRef.current = true;
        } else {
          const brandNewOrders = snapshot
            .docChanges()
            .filter((ch) => ch.type === 'added')
            .map((ch) => ({
              id: ch.doc.id,
              ...(ch.doc.data() as Omit<OrderRecord, 'id'>),
            }))
            .filter((o) => o.isDeleted !== true && !seenIdsRef.current.has(o.id));

          list.forEach((o) => seenIdsRef.current.add(o.id));

          const matchingNew = brandNewOrders.find((o) => o.region === region) ?? brandNewOrders[0];
          if (matchingNew) {
            setIncomingAlert(matchingNew);
            if (soundEnabledRef.current) {
              playNotificationChime();
            }
          }
        }

        setOrders(list);
        setLoading(false);
      },
      (err) => {
        console.error('Orders live listener error:', err);
        getOrders()
          .then((list) => setOrders(list as OrderRecord[]))
          .finally(() => setLoading(false));
      },
    );

    return () => unsubscribe();
  }, [region]);

  const regionOrders = useMemo(
    () => orders.filter((o) => o.region === region),
    [orders, region],
  );
  const filtered = useMemo(
    () => regionOrders.filter((o) => filter === 'All' || o.status === filter),
    [regionOrders, filter],
  );
  const revenue = useMemo(
    () =>
      regionOrders
        .filter((o) => o.status !== 'Cancelled')
        .reduce((s, o) => s + o.total, 0),
    [regionOrders],
  );

  const fmt = (n: number) => (region === 'UAE' ? formatAED(n) : formatLKR(n));

  const setStatus = async (o: OrderRecord, status: OrderStatus) => {
    try {
      await updateOrderStatus(o.id, { status });
      setOrders((prev) => prev.map((x) => (x.id === o.id ? { ...x, status } : x)));
    } catch (err) {
      console.error('Update status failed:', err);
      alert('Failed to update order status in database.');
    }
  };

  const setPaymentState = async (o: OrderRecord, paymentStatus: PaymentState) => {
    try {
      await updateOrderStatus(
        o.id,
        { paymentStatus } as Partial<Pick<Order, 'status' | 'courierTracking'>>,
      );
      setOrders((prev) =>
        prev.map((x) => (x.id === o.id ? { ...x, paymentStatus } : x)),
      );
    } catch (err) {
      console.error('Update payment status failed:', err);
      alert('Failed to update payment status in database.');
    }
  };

  const saveTracking = async (o: OrderRecord) => {
    try {
      const tracking = trackingDraft[o.id] ?? o.courierTracking ?? '';
      await updateOrderStatus(o.id, { courierTracking: tracking });
      setOrders((prev) =>
        prev.map((x) => (x.id === o.id ? { ...x, courierTracking: tracking } : x)),
      );
    } catch (err) {
      console.error('Save tracking failed:', err);
      alert('Failed to save courier tracking in database.');
    }
  };

  const dispatchExparGO = async (o: OrderRecord) => {
    if (o.region !== 'UAE' || dispatchingId) return;

    const cod = isCodOrder(o.paymentMethod);
    const paid = isPaidStatus(o.paymentStatus);

    if (!cod && !paid) {
      alert(
        `Prepaid order (${o.paymentMethod}) is not Paid yet (${o.paymentStatus || 'Unpaid'}). Wait for payment confirmation before dispatching.`,
      );
      return;
    }

    setDispatchingId(o.id);
    try {
      const rawWeight = Number(weightDraft[o.id] ?? '0.5');
      const weightKg = Number.isFinite(rawWeight) && rawWeight > 0 ? rawWeight : 0.5;

      const res = await fetch(`${WORKER_API_BASE}/api/dispatch-exparago`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId: o.id, weightKg }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.awb) {
        throw new Error(data?.error || `ExparGO dispatch failed (${res.status})`);
      }

      setTrackingDraft((prev) => ({ ...prev, [o.id]: String(data.awb) }));
      setOrders((prev) =>
        prev.map((x) => {
          if (x.id !== o.id) return x;
          const nextStatus: OrderStatus = x.status === 'Pending' ? 'Packed' : x.status;
          return {
            ...x,
            courierName: 'ExparGO (Shipox)',
            courierTracking: String(data.awb),
            shipoxOrderId: String(data.shipoxOrderId || ''),
            courierLabelUrl: String(data.labelUrl || x.courierLabelUrl || ''),
            courierStatus: 'created',
            status: nextStatus,
          };
        }),
      );

      alert(`ExparGO AWB Created: ${data.awb}`);
    } catch (err) {
      console.error('ExparGO dispatch error:', err);
      alert(err instanceof Error ? err.message : 'Failed to dispatch with ExparGO.');
    } finally {
      setDispatchingId(null);
    }
  };

  const remove = async (o: OrderRecord) => {
    if (deletingId) return;
    if (!window.confirm(`Hide order ${o.id} from the console? Order data will stay saved in Firestore.`)) {
      return;
    }
    setDeletingId(o.id);
    try {
      await deleteOrder(o.id);
      seenIdsRef.current.delete(o.id);
      setOrders((prev) => prev.filter((x) => x.id !== o.id));
    } catch (err) {
      console.error('Soft delete order failed:', err);
      alert('Could not archive order in database. Check Firestore admin rules and console.');
    } finally {
      setDeletingId(null);
    }
  };

  const buildAlertWhatsAppUrl = (o: OrderRecord) => {
    const waNum = getWhatsAppNumberForRegion(o.region);
    const msg = encodeURIComponent(
      `New RIOX Order Alert!\nOrder ID: ${o.id}\nRegion: ${o.region}\nCustomer: ${o.customerName} (${o.phone})\nArea: ${o.emirateOrDistrict}\nPayment: ${o.paymentMethod}\nTotal: ${o.currency === 'AED' ? 'AED ' : 'Rs. '}${o.total.toLocaleString()}`,
    );
    return `https://wa.me/${waNum}?text=${msg}`;
  };

  const buildCustomerAwbWhatsAppUrl = (o: OrderRecord) => {
    const digits = String(o.phone || '').replace(/\D/g, '');
    const normalizedPhone = digits.startsWith('971')
      ? digits
      : digits.startsWith('0')
        ? `971${digits.slice(1)}`
        : digits;
    const awb = o.courierTracking || o.shipoxOrderId || '';
    const msg = encodeURIComponent(
      `Hello ${o.customerName}, your RIOX Parfumerie order ${o.id} has been dispatched with ExparGO.\nTracking / AWB: ${awb}\nTrack here: https://expargodelivery.my.shipox.com/`,
    );
    return `https://wa.me/${normalizedPhone}?text=${msg}`;
  };

  return (
    <div className="space-y-6">
      {incomingAlert && (
        <div className="rounded-2xl border border-[#F5D061] bg-gradient-to-r from-[#231B0B] via-[#17130A] to-[#231B0B] p-4 shadow-[0_12px_35px_rgba(212,175,55,0.22)] flex flex-wrap items-center justify-between gap-4 animate-fade-in">
          <div className="flex items-start sm:items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#F5D061]/20 border border-[#F5D061]/50 text-[#F5D061]">
              <BellRing size={18} />
            </span>
            <div>
              <p className="text-[10px] uppercase tracking-[0.25em] text-[#F5D061] font-semibold">
                New Live Order Received · {incomingAlert.region}
              </p>
              <p className="text-sm text-ivory font-medium mt-0.5">
                {incomingAlert.id} — {incomingAlert.customerName} ({incomingAlert.phone}) ·{' '}
                <span className="text-gold">
                  {incomingAlert.currency === 'AED'
                    ? formatAED(incomingAlert.total)
                    : formatLKR(incomingAlert.total)}
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <a
              href={buildAlertWhatsAppUrl(incomingAlert)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#F5D061] to-gold px-4 py-2 text-xs font-semibold text-obsidian hover:brightness-110 transition-all"
            >
              <MessageCircle size={13} /> WhatsApp Alert
            </a>
            <button
              type="button"
              onClick={() => setIncomingAlert(null)}
              aria-label="Dismiss new order alert"
              className="flex h-8 w-8 items-center justify-center rounded-full border border-ivory/20 text-ivory/70 hover:text-white"
            >
              <X size={14} />
            </button>
          </div>
        </div>
      )}

      <div className="grid sm:grid-cols-3 gap-4">
        <div className="rounded-xl bg-charcoal border border-[#D4AF37]/20 p-5">
          <p className="text-[10px] uppercase tracking-wider text-ivory/40">
            Total {region === 'UAE' ? 'AED' : 'LKR'} Revenue
          </p>
          <p className="mt-1 font-serif text-3xl text-gold">{fmt(revenue)}</p>
        </div>
        <div className="rounded-xl bg-charcoal border border-[#D4AF37]/20 p-5">
          <p className="text-[10px] uppercase tracking-wider text-ivory/40">Orders</p>
          <p className="mt-1 font-serif text-3xl text-champagne">{regionOrders.length}</p>
        </div>
        <div className="rounded-xl bg-charcoal border border-[#D4AF37]/20 p-5">
          <p className="text-[10px] uppercase tracking-wider text-ivory/40">Awaiting Dispatch</p>
          <p className="mt-1 font-serif text-3xl text-champagne">
            {regionOrders.filter((o) => o.status === 'Pending' || o.status === 'Packed').length}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {(['All', ...ORDER_STATUSES] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setFilter(s)}
              className={`rounded-full px-3.5 py-1.5 text-xs transition-all ${
                filter === s
                  ? 'bg-gold text-obsidian font-semibold'
                  : 'border border-[#D4AF37]/25 text-ivory/60 hover:text-champagne'
              }`}
            >
              {s}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setSoundEnabled((prev) => !prev)}
          className="inline-flex items-center gap-2 rounded-full border border-[#D4AF37]/25 bg-charcoal px-3.5 py-1.5 text-xs text-ivory/75 hover:text-gold hover:border-gold transition-colors"
        >
          {soundEnabled ? <Volume2 size={14} className="text-gold" /> : <VolumeX size={14} />}
          <span>{soundEnabled ? 'Sound Alert: On' : 'Sound Alert: Muted'}</span>
        </button>
      </div>

      {loading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="animate-spin text-gold" size={28} />
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16 text-ivory/40 text-sm">
          <Package size={32} className="mx-auto mb-3" strokeWidth={1.3} />
          No {region === 'UAE' ? 'UAE' : 'Sri Lanka'} orders here yet.
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((o) => {
            const badge = getPaymentBadge(o.paymentMethod, o.paymentStatus);
            const cod = isCodOrder(o.paymentMethod);
            const paid = isPaidStatus(o.paymentStatus);
            const canDispatch = cod || paid;
            const currentPaySelect: PaymentState = paid
              ? 'Paid'
              : o.paymentStatus === 'PaymentLinkPending'
                ? 'PaymentLinkPending'
                : 'Unpaid';

            return (
              <div
                key={o.id}
                className="rounded-xl bg-charcoal border border-[#D4AF37]/15 p-5 space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-serif text-lg text-champagne">{o.id}</p>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-wider ${badge.methodCls}`}
                      >
                        {badge.methodLabel}
                      </span>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-wider ${badge.statusCls}`}
                      >
                        {badge.statusLabel}
                      </span>
                      {o.courierStatus && (
                        <span className="rounded-full border border-[#D4AF37]/30 bg-obsidian/50 px-2.5 py-0.5 text-[10px] uppercase tracking-wider text-champagne">
                          ExparGO: {o.courierStatus}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-ivory/50">
                      {o.customerName} • {o.phone} • {o.emirateOrDistrict}
                    </p>
                    <p className="text-xs text-ivory/40">{o.addressLine}</p>
                    <p className="text-xs text-ivory/40">
                      {formatOrderDate(o.createdAt)} • {o.paymentMethod}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-serif text-xl text-gold">{fmt(o.total)}</p>
                    <button
                      type="button"
                      disabled={deletingId === o.id}
                      onClick={() => remove(o)}
                      className="mt-1 inline-flex items-center gap-1 text-[11px] text-ivory/40 hover:text-red-400 transition-colors disabled:opacity-40"
                    >
                      {deletingId === o.id ? (
                        <Loader2 size={12} className="animate-spin" />
                      ) : (
                        <Trash2 size={12} />
                      )}
                      Delete
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 text-xs">
                  {o.items.map((i, idx) => (
                    <span
                      key={idx}
                      className="rounded-full border border-[#D4AF37]/20 px-3 py-1 text-ivory/70"
                    >
                      {i.name} ({i.size === 'discovery' ? 'Set' : i.size}) × {i.qty}
                    </span>
                  ))}
                  {o.giftBox && (
                    <span className="rounded-full border border-gold/40 px-3 py-1 text-gold">
                      Gift box{o.engravingNote ? `: "${o.engravingNote}"` : ''}
                    </span>
                  )}
                </div>

                <StatusTimeline status={o.status} />

                <div className="flex flex-wrap items-center gap-3">
                  <select
                    value={o.status}
                    onChange={(e) => setStatus(o, e.target.value as OrderStatus)}
                    className="rounded-lg border border-[#D4AF37]/25 bg-obsidian/60 px-3 py-2 text-xs text-ivory focus:border-gold"
                  >
                    {ORDER_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>

                  <select
                    value={currentPaySelect}
                    onChange={(e) => setPaymentState(o, e.target.value as PaymentState)}
                    className="rounded-lg border border-[#D4AF37]/25 bg-obsidian/60 px-3 py-2 text-xs text-ivory focus:border-gold"
                  >
                    <option value="Unpaid">Payment: Unpaid</option>
                    <option value="PaymentLinkPending">Payment: Link Pending</option>
                    <option value="Paid">Payment: Paid</option>
                  </select>

                  <input
                    value={trackingDraft[o.id] ?? o.courierTracking ?? ''}
                    onChange={(e) => setTrackingDraft((d) => ({ ...d, [o.id]: e.target.value }))}
                    placeholder="Courier tracking / waybill…"
                    className="flex-1 min-w-40 rounded-lg border border-[#D4AF37]/25 bg-obsidian/60 px-3 py-2 text-xs text-ivory placeholder:text-ivory/30 focus:border-gold"
                  />
                  <button
                    type="button"
                    onClick={() => saveTracking(o)}
                    className="rounded-lg border border-gold/40 px-3 py-2 text-xs text-champagne hover:bg-gold/10 transition-colors"
                  >
                    Save Tracking
                  </button>

                  {o.region === 'UAE' && (
                    <>
                      <input
                        type="number"
                        step="0.1"
                        min="0.1"
                        value={weightDraft[o.id] ?? '0.5'}
                        onChange={(e) => setWeightDraft((d) => ({ ...d, [o.id]: e.target.value }))}
                        aria-label="Parcel weight in kg"
                        className="w-20 rounded-lg border border-[#D4AF37]/25 bg-obsidian/60 px-2.5 py-2 text-xs text-ivory focus:border-gold"
                      />
                      <button
                        type="button"
                        disabled={dispatchingId === o.id || !canDispatch}
                        title={
                          canDispatch
                            ? 'Dispatch with ExparGO'
                            : 'Prepaid order must be Paid before dispatching'
                        }
                        onClick={() => dispatchExparGO(o)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#F5D061] to-gold px-3.5 py-2 text-xs font-semibold text-obsidian hover:brightness-110 transition-all disabled:opacity-45 disabled:cursor-not-allowed"
                      >
                        {dispatchingId === o.id ? (
                          <Loader2 size={13} className="animate-spin" />
                        ) : (
                          <Truck size={13} />
                        )}
                        {canDispatch ? 'Auto Dispatch ExparGO' : 'Await Payment (Paid)'}
                      </button>
                    </>
                  )}

                  {o.region === 'UAE' && (o.courierLabelUrl || o.courierTracking || o.shipoxOrderId) && (
                    o.courierLabelUrl ? (
                      <a
                        href={o.courierLabelUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/40 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200 hover:bg-emerald-500/20 transition-colors"
                      >
                        <FileText size={13} /> AWB PDF
                      </a>
                    ) : (
                      <a
                        href="https://expargodelivery.my.shipox.com/"
                        target="_blank"
                        rel="noreferrer"
                        title={`Tracking: ${o.courierTracking || o.shipoxOrderId}`}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-200 hover:bg-amber-500/20 transition-colors"
                      >
                        <FileText size={13} /> ExparGO Label
                      </a>
                    )
                  )}

                  {o.region === 'UAE' && (o.courierTracking || o.shipoxOrderId) && (
                    <a
                      href={buildCustomerAwbWhatsAppUrl(o)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-3 py-2 text-xs text-champagne hover:bg-[#D4AF37]/20 transition-colors"
                    >
                      <MessageCircle size={13} /> Send AWB WA
                    </a>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}


