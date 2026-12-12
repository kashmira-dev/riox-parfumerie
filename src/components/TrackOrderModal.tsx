import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { PackageSearch, Loader2 } from 'lucide-react';
import StatusTimeline from '@/components/StatusTimeline';
import { trackOrder } from '@/services/dataService';
import { useStore } from '@/context/StoreContext';
import type { Order } from '@/types';

export default function TrackOrderModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { format } = useStore();
  const [orderId, setOrderId] = useState('');
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<Order | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);

  if (!open) return null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setResult(null);
    try {
      const order = await trackOrder(orderId, phone);
      if (!order) setError('No order found for that ID and phone number.');
      else setResult(order);
    } catch {
      setError('Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/80 backdrop-blur-sm animate-fade-in" onClick={onClose} />
      <div className="relative bg-midnight border border-[#C5A46D]/25 rounded-2xl w-full max-w-lg max-h-[88vh] overflow-y-auto animate-fade-in-up shadow-2xl shadow-black/60">
        <div className="sticky top-0 flex items-center justify-between px-6 py-4 bg-midnight/95 backdrop-blur-md border-b border-[#C5A46D]/20 z-10">
          <h3 className="font-serif text-xl text-brandgold">Track Your Order</h3>
          <button
            onClick={onClose}
            className="p-2 rounded-full text-softwhite/60 hover:text-brandgold hover:bg-[#C5A46D]/10 transition-colors"
            aria-label="Close"
          >
            ✕
          </button>
        </div>
        <div className="px-6 py-5">
          <form onSubmit={submit} className="space-y-4">
            <div>
              <label className="block text-[10px] uppercase tracking-[0.2em] text-softwhite/60 mb-1.5">Order ID</label>
              <input
                value={orderId}
                onChange={(e) => setOrderId(e.target.value)}
                placeholder="RIOX-1234"
                required
                className="w-full rounded-lg border border-[#C5A46D]/30 bg-black/50 px-4 py-2.5 text-sm text-white placeholder:text-softwhite/30 focus:border-brandgold transition-colors outline-none"
              />
            </div>
            <div>
              <label className="block text-[10px] uppercase tracking-[0.2em] text-softwhite/60 mb-1.5">Phone Number</label>
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="07XXXXXXXX / 05XXXXXXXX"
                required
                className="w-full rounded-lg border border-[#C5A46D]/30 bg-black/50 px-4 py-2.5 text-sm text-white placeholder:text-softwhite/30 focus:border-brandgold transition-colors outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 rounded-lg bg-brandgold px-5 py-3 text-xs font-semibold uppercase tracking-[0.2em] text-midnight hover:bg-goldmuted transition-colors disabled:opacity-50"
            >
              {loading ? <Loader2 size={15} className="animate-spin" /> : <PackageSearch size={15} />}
              Track Order
            </button>
            {error && <p className="text-sm text-red-400">{error}</p>}
          </form>

          {result && (
            <div className="mt-6 rounded-xl border border-[#C5A46D]/25 bg-black/40 p-5 space-y-4 animate-fade-in">
              <div className="flex items-center justify-between">
                <span className="font-serif text-lg text-brandgold">{result.id}</span>
                <span className="text-[10px] uppercase tracking-[0.2em] text-softwhite/50">
                  {result.region === 'UAE' ? 'Dubai Warehouse' : 'Colombo Warehouse'}
                </span>
              </div>
              <StatusTimeline status={result.status} />
              <div className="border-t border-[#C5A46D]/15 pt-3 space-y-1.5 text-sm">
                {result.items.map((i, idx) => (
                  <div key={idx} className="flex justify-between text-softwhite/85">
                    <span>
                      {i.name} <span className="text-softwhite/45">({i.size === 'discovery' ? 'Discovery Set' : i.size}) × {i.qty}</span>
                    </span>
                    <span>{format(i.unitPrice * i.qty, i.unitPrice * i.qty)}</span>
                  </div>
                ))}
                <div className="flex justify-between pt-2 border-t border-[#C5A46D]/15 text-brandgold font-semibold">
                  <span>Total ({result.currency})</span>
                  <span>{format(result.total, result.total)}</span>
                </div>
              </div>
              {result.courierTracking && (
                <p className="text-xs text-softwhite/55">
                  Courier tracking: <span className="text-brandgold">{result.courierTracking}</span>
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
